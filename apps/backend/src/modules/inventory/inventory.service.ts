import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import type {
  IngredientDto,
  SupplierDto,
  RecipeLineDto,
  MenuItemTrackingDto,
} from '@nodedr-restaurant/types';
import { PrismaService } from '../../prisma/prisma.service';
import { round2 } from '../../common/money';
import { NotificationsService } from '../../notifications/notifications.service';
import { MessagingService } from '../messaging/messaging.service';
import { StockService } from './stock.service';
import { planStockUsage, type PlanItem, type StockPlan } from './stock-plan';

type Tx = Prisma.TransactionClient;

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly messaging?: MessagingService,
  ) {}

  // --- Ingredients ----------------------------------------------------------

  listIngredients(branchId: string) {
    return this.prisma.ingredient.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  async getIngredient(branchId: string, id: string) {
    const ingredient = await this.prisma.ingredient.findFirst({
      where: { id, branchId },
    });
    if (!ingredient) throw new NotFoundException('Ingredient not found');
    return ingredient;
  }

  createIngredient(branchId: string, dto: IngredientDto) {
    return this.prisma.ingredient.create({ data: { ...dto, branchId } });
  }

  async updateIngredient(
    branchId: string,
    id: string,
    dto: Partial<IngredientDto>,
  ) {
    await this.getIngredient(branchId, id);
    return this.prisma.ingredient.update({ where: { id }, data: dto });
  }

  async deleteIngredient(branchId: string, id: string) {
    await this.getIngredient(branchId, id);
    const usedInRecipe = await this.prisma.recipeIngredient.count({
      where: { ingredientId: id },
    });
    if (usedInRecipe > 0) {
      throw new BadRequestException(
        'Ingredient is used in a menu item recipe — remove it from every recipe first',
      );
    }
    await this.prisma.ingredient.delete({ where: { id } });
    return { ok: true };
  }

  async lowStockIngredients(branchId: string) {
    const ingredients = await this.listIngredients(branchId);
    return ingredients.filter(
      (i) => Number(i.currentStock) <= Number(i.reorderLevel),
    );
  }

  // --- Suppliers --------------------------------------------------------------

  listSuppliers(branchId: string) {
    return this.prisma.supplier.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  async getSupplier(branchId: string, id: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, branchId },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return supplier;
  }

  createSupplier(branchId: string, dto: SupplierDto) {
    return this.prisma.supplier.create({ data: { ...dto, branchId } });
  }

  async updateSupplier(
    branchId: string,
    id: string,
    dto: Partial<SupplierDto>,
  ) {
    await this.getSupplier(branchId, id);
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  async deleteSupplier(branchId: string, id: string) {
    await this.getSupplier(branchId, id);
    const usedInPo = await this.prisma.purchaseOrder.count({
      where: { supplierId: id },
    });
    if (usedInPo > 0) {
      throw new BadRequestException(
        'Supplier has purchase orders on record — deactivate instead of deleting',
      );
    }
    await this.prisma.supplier.delete({ where: { id } });
    return { ok: true };
  }

  // --- Recipe costing -----------------------------------------------------------
  //
  // costPerUnit on Ingredient is a weighted-average, kept current by
  // GoodsReceiptsService on every GRN — so recipe cost here is always a
  // live, accurate read, not a stale snapshot recomputed on a timer.

  async getRecipe(branchId: string, menuItemId: string) {
    await this.assertMenuItemInBranch(branchId, menuItemId);
    const lines = await this.prisma.recipeIngredient.findMany({
      where: { menuItemId },
      include: { ingredient: true },
      orderBy: { createdAt: 'asc' },
    });
    const costed = lines.map((line) => ({
      id: line.id,
      ingredientId: line.ingredientId,
      ingredientName: line.ingredient.name,
      baseUnit: line.ingredient.unit,
      unit: line.unit ?? line.ingredient.unit,
      quantity: Number(line.quantity),
      displayQuantity:
        line.displayQuantity != null ? Number(line.displayQuantity) : undefined,
      costPerUnit: Number(line.ingredient.costPerUnit),
      lineCost: round2(
        Number(line.quantity) * Number(line.ingredient.costPerUnit),
      ),
    }));
    const totalCost = round2(costed.reduce((sum, l) => sum + l.lineCost, 0));
    return { lines: costed, totalCost };
  }

  async setRecipe(
    branchId: string,
    menuItemId: string,
    lines: RecipeLineDto[],
  ) {
    await this.assertMenuItemInBranch(branchId, menuItemId);

    const ingredientIds = lines.map((l) => l.ingredientId);
    if (new Set(ingredientIds).size !== ingredientIds.length) {
      throw new BadRequestException('Duplicate ingredient in recipe');
    }
    if (ingredientIds.length > 0) {
      const count = await this.prisma.ingredient.count({
        where: { id: { in: ingredientIds }, branchId },
      });
      if (count !== ingredientIds.length) {
        throw new BadRequestException(
          'One or more ingredients not found in this branch',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.recipeIngredient.deleteMany({ where: { menuItemId } });
      if (lines.length > 0) {
        await tx.recipeIngredient.createMany({
          data: lines.map((l) => ({
            menuItemId,
            ingredientId: l.ingredientId,
            quantity: l.quantity,
            unit: l.unit ?? null,
            displayQuantity:
              l.displayQuantity != null ? l.displayQuantity : null,
          })),
        });
      }
    });

    const recipe = await this.getRecipe(branchId, menuItemId);
    await this.prisma.menuItem.update({
      where: { id: menuItemId },
      data: { costPrice: recipe.totalCost },
    });
    // Saving recipe lines on an untracked item means "deduct these when sold".
    if (lines.length > 0) {
      await this.prisma.menuItem.updateMany({
        where: { id: menuItemId, inventoryTracking: 'NONE' },
        data: { inventoryTracking: 'RECIPE' },
      });
    }
    return recipe;
  }

  async getTracking(branchId: string, menuItemId: string) {
    const item = await this.prisma.menuItem.findFirst({
      where: { id: menuItemId, branchId },
      select: {
        id: true,
        inventoryTracking: true,
        stockIngredientId: true,
        stockQuantityPerSale: true,
        stockDisplayQuantity: true,
        stockDisplayUnit: true,
        isCombo: true,
      },
    });
    if (!item) throw new NotFoundException('Menu item not found');
    return {
      ...item,
      stockQuantityPerSale: Number(item.stockQuantityPerSale),
      stockDisplayQuantity:
        item.stockDisplayQuantity != null
          ? Number(item.stockDisplayQuantity)
          : undefined,
      stockDisplayUnit: item.stockDisplayUnit ?? undefined,
    };
  }

  async setTracking(
    branchId: string,
    menuItemId: string,
    dto: MenuItemTrackingDto,
  ) {
    await this.assertMenuItemInBranch(branchId, menuItemId);
    if (dto.inventoryTracking === 'DIRECT') {
      const ingredient = await this.prisma.ingredient.findFirst({
        where: { id: dto.stockIngredientId ?? '', branchId },
        select: { id: true },
      });
      if (!ingredient) {
        throw new BadRequestException('Stock item not found in this branch');
      }
    }
    await this.prisma.menuItem.update({
      where: { id: menuItemId },
      data: {
        inventoryTracking: dto.inventoryTracking,
        stockIngredientId:
          dto.inventoryTracking === 'DIRECT' ? dto.stockIngredientId : null,
        stockQuantityPerSale:
          dto.inventoryTracking === 'DIRECT'
            ? (dto.stockQuantityPerSale ?? 1)
            : 1,
        stockDisplayQuantity:
          dto.inventoryTracking === 'DIRECT'
            ? (dto.stockDisplayQuantity ?? null)
            : null,
        stockDisplayUnit:
          dto.inventoryTracking === 'DIRECT'
            ? (dto.stockDisplayUnit ?? null)
            : null,
      },
    });
    return this.getTracking(branchId, menuItemId);
  }

  private async assertMenuItemInBranch(branchId: string, menuItemId: string) {
    const item = await this.prisma.menuItem.findFirst({
      where: { id: menuItemId, branchId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Menu item not found');
  }

  // --- Automatic deduction on order checkout ------------------------------
  //
  // Called from OrdersService.checkout() inside its own transaction (`tx`
  // passed through, not opened here), so the movements, the ingredient
  // balances and the OPEN->PAID order update commit or roll back together.
  // What moves is decided by planStockUsage(): RECIPE items deduct their
  // recipe lines, DIRECT items deduct one stock item, NONE items nothing,
  // combos expand into their components. Stock may go negative on purpose
  // (allowNegative): a shortage must never block a paid sale, it shows up as
  // a negative balance for the next stocktake. Tracked items that cannot be
  // mapped to stock are returned in `skipped` and reported by the caller -
  // never silently ignored.
  //
  // Idempotent per order: checkout's guarded status update already makes
  // double-payment impossible; the CONSUMPTION lookup is a second line of
  // defence against any retry path re-running this for the same order.
  async deductForOrder(
    tx: Tx,
    branchId: string,
    userId: string,
    orderId: string,
    lines: { menuItemId: string; quantity: number }[],
  ): Promise<{ skipped: StockPlan['skipped']; affectedIngredients: string[] }> {
    if (lines.length === 0) return { skipped: [], affectedIngredients: [] };
    const already = await tx.stockMovement.count({
      where: { orderId, type: 'CONSUMPTION' },
    });
    if (already > 0) return { skipped: [], affectedIngredients: [] };

    const plan = await this.planFor(tx, lines);
    const affectedIngredients: string[] = [];
    for (const [ingredientId, quantity] of plan.needs) {
      if (quantity <= 0) continue;
      await this.stockService.consumeStock(
        tx,
        branchId,
        ingredientId,
        quantity,
        {
          type: 'CONSUMPTION',
          note: 'Order checkout',
          userId,
          allowNegative: true,
          orderId,
        },
      );
      affectedIngredients.push(ingredientId);
    }
    return { skipped: plan.skipped, affectedIngredients };
  }

  // Scans the given ingredients (or all active ingredients in the branch) and
  // pushes real-time notifications to staff with `inventory.manage` permission
  // when an ingredient is at or below its reorder threshold or completely out of stock.
  // Deduplicates within a 2-hour window so repeated sales don't flood the bell.
  async checkAndNotifyLowStock(
    branchId: string,
    ingredientIds?: string[],
  ): Promise<void> {
    const where: Prisma.IngredientWhereInput = {
      branchId,
      isActive: true,
      ...(ingredientIds && ingredientIds.length > 0
        ? { id: { in: Array.from(new Set(ingredientIds)) } }
        : {}),
    };

    const ingredients = await this.prisma.ingredient.findMany({ where });
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    for (const ing of ingredients) {
      const current = Number(ing.currentStock);
      const reorder = Number(ing.reorderLevel);

      if (current <= reorder) {
        const isOutOfStock = current <= 0;
        const type = isOutOfStock
          ? 'INVENTORY_OUT_OF_STOCK'
          : 'INVENTORY_LOW_STOCK';
        const title = isOutOfStock
          ? `Out of stock: ${ing.name}`
          : `Low stock alert: ${ing.name}`;
        const body = isOutOfStock
          ? `${ing.name} is completely out of stock (${current} ${ing.unit} remaining). Reorder threshold is ${reorder} ${ing.unit}.`
          : `${ing.name} has reached low stock: ${current} ${ing.unit} remaining (minimum threshold: ${reorder} ${ing.unit}).`;

        const existing = await this.prisma.notification.findFirst({
          where: {
            branchId,
            entity: 'Ingredient',
            entityId: ing.id,
            type,
            createdAt: { gte: twoHoursAgo },
            readAt: null,
          },
        });

        if (!existing) {
          await this.notifications.notifyByPermission(
            branchId,
            'inventory.manage',
            {
              type,
              title,
              body,
              entity: 'Ingredient',
              entityId: ing.id,
            },
          );
          void this.dispatchBranchAlertMessages(branchId, title, body);
        }
      }
    }
  }

  private async dispatchBranchAlertMessages(
    branchId: string,
    subject: string,
    message: string,
  ): Promise<{ emailsSent: number; whatsappSent: number }> {
    if (!this.messaging) return { emailsSent: 0, whatsappSent: 0 };
    try {
      const status = await this.messaging.getStatus(branchId);
      if (!status.emailEnabled && !status.whatsappEnabled) {
        return { emailsSent: 0, whatsappSent: 0 };
      }

      const recipients = await this.prisma.user.findMany({
        where: {
          isActive: true,
          branches: { some: { branchId } },
          role: {
            permissions: {
              some: { permission: { key: 'inventory.manage' } },
            },
          },
        },
        select: { email: true, phone: true },
      });

      let emailsSent = 0;
      let whatsappSent = 0;

      if (status.emailEnabled) {
        const emails = [
          ...new Set(
            recipients
              .map((r) => r.email?.trim())
              .filter((e): e is string => Boolean(e && e.includes('@'))),
          ),
        ];
        if (emails.length > 0) {
          const out = await this.messaging.sendEmailBatch(
            branchId,
            emails.map((to) => ({ to, subject, text: message })),
          );
          emailsSent = out.sent;
        }
      }

      if (status.whatsappEnabled) {
        const phones = [
          ...new Set(
            recipients
              .map((r) => r.phone?.trim())
              .filter((p): p is string => Boolean(p && p.replace(/\D/g, '').length >= 6)),
          ),
        ];
        for (const to of phones) {
          try {
            await this.messaging.sendWhatsApp(branchId, { to, message });
            whatsappSent += 1;
          } catch (err) {
            this.logger.warn(
              `Failed WhatsApp inventory alert to ${to}: ${String(err)}`,
            );
          }
        }
      }

      return { emailsSent, whatsappSent };
    } catch (err) {
      this.logger.warn(
        `dispatchBranchAlertMessages(${branchId}) failed: ${String(err)}`,
      );
      return { emailsSent: 0, whatsappSent: 0 };
    }
  }

  async listExpiringBatches(branchId: string, daysAhead = 3) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + Math.max(0, daysAhead));
    return this.prisma.stockBatch.findMany({
      where: {
        branchId,
        quantityRemaining: { gt: 0 },
        expiryDate: { not: null, lte: cutoff },
      },
      include: {
        ingredient: { select: { id: true, name: true, unit: true } },
      },
      orderBy: { expiryDate: 'asc' },
    });
  }

  async sendBranchStockAndExpiryAlerts(
    branchId: string,
    daysAhead = 3,
  ) {
    const [branch, lowStock, expiring] = await Promise.all([
      this.prisma.branch.findUnique({
        where: { id: branchId },
        select: { name: true, restaurant: { select: { name: true } } },
      }),
      this.lowStockIngredients(branchId),
      this.listExpiringBatches(branchId, daysAhead),
    ]);

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60_000);
    for (const batch of expiring) {
      const expStr = batch.expiryDate
        ? batch.expiryDate.toISOString().slice(0, 10)
        : '';
      const isExpired =
        batch.expiryDate !== null && batch.expiryDate.getTime() <= Date.now();
      const title = isExpired
        ? `Expired batch: ${batch.ingredient.name} (${batch.batchNumber})`
        : `Expiring soon: ${batch.ingredient.name} (${batch.batchNumber})`;
      const body = `${Number(batch.quantityRemaining)} ${batch.ingredient.unit} ${isExpired ? 'expired on' : 'expires on'} ${expStr}.`;

      const existing = await this.prisma.notification.findFirst({
        where: {
          branchId,
          entity: 'Ingredient',
          entityId: batch.ingredientId,
          type: 'INVENTORY_EXPIRY_ALERT',
          createdAt: { gte: oneDayAgo },
          readAt: null,
        },
      });
      if (!existing) {
        await this.notifications.notifyByPermission(branchId, 'inventory.manage', {
          type: 'INVENTORY_EXPIRY_ALERT',
          title,
          body,
          entity: 'Ingredient',
          entityId: batch.ingredientId,
        });
      }
    }

    if (lowStock.length === 0 && expiring.length === 0) {
      return {
        lowStockCount: 0,
        expiringCount: 0,
        emailsSent: 0,
        whatsappSent: 0,
      };
    }

    const lines: string[] = [
      `${branch?.restaurant?.name ?? 'Restaurant'} (${branch?.name ?? 'Branch'}) — Inventory Alerts`,
    ];
    if (lowStock.length > 0) {
      lines.push('', `LOW STOCK (${lowStock.length}):`);
      for (const i of lowStock) {
        lines.push(
          `• ${i.name}: ${Number(i.currentStock)} ${i.unit} left (min ${Number(i.reorderLevel)} ${i.unit})`,
        );
      }
    }
    if (expiring.length > 0) {
      lines.push('', `EXPIRING / EXPIRED BATCHES (${expiring.length}):`);
      for (const b of expiring) {
        const expStr = b.expiryDate ? b.expiryDate.toISOString().slice(0, 10) : '';
        const expired = b.expiryDate && b.expiryDate.getTime() <= Date.now();
        lines.push(
          `• ${b.ingredient.name} [${b.batchNumber}]: ${Number(b.quantityRemaining)} ${b.ingredient.unit} (${expired ? 'EXPIRED' : 'expires'} ${expStr})`,
        );
      }
    }

    const subject = `Inventory Alert (${branch?.name ?? 'Branch'}): ${lowStock.length} low stock, ${expiring.length} expiring`;
    const dispatched = await this.dispatchBranchAlertMessages(
      branchId,
      subject,
      lines.join('\n'),
    );

    return {
      lowStockCount: lowStock.length,
      expiringCount: expiring.length,
      ...dispatched,
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async runDailyExpiryAndLowStockAlerts() {
    const branches = await this.prisma.branch.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    for (const b of branches) {
      await this.sendBranchStockAndExpiryAlerts(b.id, 3).catch((err) => {
        this.logger.warn(
          `Daily inventory alert failed for branch ${b.id}: ${String(err)}`,
        );
      });
    }
  }

  // Puts physically returned units back in stock (compensating REVERSAL
  // movements). Only called when a refund explicitly names the returned
  // items; a money-only refund never reaches here.
  async restoreForReturn(
    tx: Tx,
    branchId: string,
    userId: string,
    orderId: string,
    lines: { menuItemId: string; quantity: number }[],
  ): Promise<{ restored: number }> {
    const plan = await this.planFor(tx, lines);
    let restored = 0;
    for (const [ingredientId, quantity] of plan.needs) {
      restored += await this.stockService.restoreStock(
        tx,
        branchId,
        ingredientId,
        quantity,
        { userId, orderId, note: 'Returned with refund' },
      );
    }
    return { restored };
  }

  private async planFor(
    tx: Tx,
    lines: { menuItemId: string; quantity: number }[],
  ): Promise<StockPlan> {
    const ids = [...new Set(lines.map((l) => l.menuItemId))];
    const combos = await tx.comboComponent.findMany({
      where: { comboItemId: { in: ids } },
    });
    const allIds = [
      ...new Set([...ids, ...combos.map((c) => c.componentItemId)]),
    ];
    const rows = await tx.menuItem.findMany({
      where: { id: { in: allIds } },
      include: { recipeLines: true },
    });
    const items = new Map<string, PlanItem>(
      rows.map((m) => [
        m.id,
        {
          id: m.id,
          name: m.name,
          isCombo: m.isCombo,
          tracking: m.inventoryTracking,
          stockIngredientId: m.stockIngredientId,
          stockQuantityPerSale: Number(m.stockQuantityPerSale),
          recipe: m.recipeLines.map((l) => ({
            ingredientId: l.ingredientId,
            quantity: Number(l.quantity),
          })),
        },
      ]),
    );
    return planStockUsage(lines, items, combos);
  }

  // Setup status: sellable items whose inventory tracking is switched on but
  // not mapped to any stock, so selling them would deduct nothing.
  async trackingSetupStatus(branchId: string) {
    const items = await this.prisma.menuItem.findMany({
      where: {
        branchId,
        isActive: true,
        isCombo: false,
        inventoryTracking: { not: 'NONE' },
      },
      select: {
        id: true,
        name: true,
        inventoryTracking: true,
        stockIngredientId: true,
        stockQuantityPerSale: true,
        _count: { select: { recipeLines: true } },
      },
      orderBy: { name: 'asc' },
    });
    const problems = items.flatMap<StockPlan['skipped'][number]>((i) => {
      if (i.inventoryTracking === 'RECIPE' && i._count.recipeLines === 0) {
        return [
          { menuItemId: i.id, name: i.name, reason: 'NO_RECIPE' as const },
        ];
      }
      if (
        i.inventoryTracking === 'DIRECT' &&
        (!i.stockIngredientId || Number(i.stockQuantityPerSale) <= 0)
      ) {
        return [
          { menuItemId: i.id, name: i.name, reason: 'NO_STOCK_ITEM' as const },
        ];
      }
      return [];
    });
    const [untracked, tracked] = await Promise.all([
      this.prisma.menuItem.count({
        where: {
          branchId,
          isActive: true,
          isCombo: false,
          inventoryTracking: 'NONE',
        },
      }),
      this.prisma.menuItem.count({
        where: {
          branchId,
          isActive: true,
          isCombo: false,
          inventoryTracking: { not: 'NONE' },
        },
      }),
    ]);
    return { tracked, untracked, problems };
  }

  /**
   * Evaluates real-time recipe and direct stock availability for menu items in a branch.
   * Returns a map of menuItemId -> { isOutOfStock: boolean; reason?: string; portionsAvailable?: number }
   */
  async getStockAvailability(
    branchId: string,
    menuItemIds?: string[],
  ): Promise<Map<string, { isOutOfStock: boolean; reason?: string; portionsAvailable?: number }>> {
    const results = new Map<string, { isOutOfStock: boolean; reason?: string; portionsAvailable?: number }>();

    // 1. Fetch all ingredients for the branch
    const ingredients = await this.prisma.ingredient.findMany({
      where: { branchId },
      select: { id: true, name: true, currentStock: true, unit: true, isActive: true },
    });
    const ingMap = new Map(
      ingredients.map((i) => [
        i.id,
        {
          id: i.id,
          name: i.name,
          stock: Number(i.currentStock),
          unit: i.unit,
          isActive: i.isActive,
        },
      ]),
    );

    // 2. Fetch menu items
    const items = await this.prisma.menuItem.findMany({
      where: { branchId, ...(menuItemIds?.length ? { id: { in: menuItemIds } } : {}) },
      select: {
        id: true,
        name: true,
        isActive: true,
        isCombo: true,
        inventoryTracking: true,
        stockIngredientId: true,
        stockQuantityPerSale: true,
        recipeLines: {
          select: {
            ingredientId: true,
            quantity: true,
          },
        },
        comboComponents: {
          select: {
            componentItemId: true,
            quantity: true,
          },
        },
      },
    });

    // Handle combo child items if needed
    const childComponentIds = items.flatMap((i) => i.comboComponents.map((c) => c.componentItemId));
    const missingChildIds = childComponentIds.filter((cid) => !items.some((it) => it.id === cid));
    if (missingChildIds.length > 0) {
      const extraItems = await this.prisma.menuItem.findMany({
        where: { id: { in: missingChildIds }, branchId },
        select: {
          id: true,
          name: true,
          isActive: true,
          isCombo: true,
          inventoryTracking: true,
          stockIngredientId: true,
          stockQuantityPerSale: true,
          recipeLines: {
            select: {
              ingredientId: true,
              quantity: true,
            },
          },
          comboComponents: {
            select: {
              componentItemId: true,
              quantity: true,
            },
          },
        },
      });
      items.push(...extraItems);
    }

    const itemsById = new Map(items.map((i) => [i.id, i]));

    // Evaluate regular (non-combo) items first
    for (const item of items) {
      if (item.isCombo) continue;

      if (!item.isActive) {
        results.set(item.id, { isOutOfStock: true, reason: 'Item is inactive', portionsAvailable: 0 });
        continue;
      }

      if (item.inventoryTracking === 'NONE') {
        results.set(item.id, { isOutOfStock: false, portionsAvailable: Infinity });
        continue;
      }

      if (item.inventoryTracking === 'DIRECT') {
        if (!item.stockIngredientId) {
          results.set(item.id, { isOutOfStock: false, portionsAvailable: Infinity });
          continue;
        }
        const ing = ingMap.get(item.stockIngredientId);
        if (!ing || !ing.isActive) {
          results.set(item.id, {
            isOutOfStock: true,
            reason: `${ing?.name ?? 'Stock item'} is unavailable`,
            portionsAvailable: 0,
          });
          continue;
        }
        const needed = Number(item.stockQuantityPerSale || 1);
        if (ing.stock < needed || ing.stock <= 0) {
          results.set(item.id, {
            isOutOfStock: true,
            reason: `${ing.name} is out of stock (${ing.stock} ${ing.unit})`,
            portionsAvailable: 0,
          });
        } else {
          const portions = Math.floor(ing.stock / needed);
          results.set(item.id, { isOutOfStock: portions <= 0, portionsAvailable: portions });
        }
        continue;
      }

      if (item.inventoryTracking === 'RECIPE') {
        if (item.recipeLines.length === 0) {
          results.set(item.id, { isOutOfStock: false, portionsAvailable: Infinity });
          continue;
        }

        let minPortions = Infinity;
        let depletedReason: string | undefined;

        for (const line of item.recipeLines) {
          const ing = ingMap.get(line.ingredientId);
          if (!ing || !ing.isActive) {
            minPortions = 0;
            depletedReason = `${ing?.name ?? 'Ingredient'} is unavailable`;
            break;
          }
          const req = Number(line.quantity);
          if (req <= 0) continue;

          if (ing.stock < req || ing.stock <= 0) {
            minPortions = 0;
            depletedReason = `${ing.name} is out of stock (${ing.stock} ${ing.unit})`;
            break;
          }
          const portions = Math.floor(ing.stock / req);
          if (portions < minPortions) {
            minPortions = portions;
          }
        }

        if (minPortions <= 0) {
          results.set(item.id, {
            isOutOfStock: true,
            reason: depletedReason,
            portionsAvailable: 0,
          });
        } else {
          results.set(item.id, {
            isOutOfStock: false,
            portionsAvailable: minPortions,
          });
        }
      }
    }

    // Now evaluate combos based on their components
    for (const item of items) {
      if (!item.isCombo) continue;

      if (!item.isActive) {
        results.set(item.id, { isOutOfStock: true, reason: 'Item is inactive', portionsAvailable: 0 });
        continue;
      }

      let comboOutOfStock = false;
      let comboReason: string | undefined;
      let minComboPortions = Infinity;

      for (const comp of item.comboComponents) {
        const compStatus = results.get(comp.componentItemId);
        const compItem = itemsById.get(comp.componentItemId);
        if (!compStatus || compStatus.isOutOfStock) {
          comboOutOfStock = true;
          comboReason = `${compItem?.name ?? 'Component'} is out of stock`;
          minComboPortions = 0;
          break;
        }
        const needed = comp.quantity;
        const available = compStatus.portionsAvailable ?? Infinity;
        const possible = Math.floor(available / needed);
        if (possible < minComboPortions) minComboPortions = possible;
        if (possible <= 0) {
          comboOutOfStock = true;
          comboReason = `${compItem?.name ?? 'Component'} has insufficient stock`;
          break;
        }
      }

      results.set(item.id, {
        isOutOfStock: comboOutOfStock,
        reason: comboReason,
        portionsAvailable: comboOutOfStock ? 0 : minComboPortions,
      });
    }

    return results;
  }

  /**
   * Asserts that the requested items and quantities in an order can be fulfilled
   * by the current stock of all direct ingredients and recipes.
   * Throws ConflictException with code 'ITEM_UNAVAILABLE' if any ingredient is short.
   */
  async assertStockAvailable(
    branchId: string,
    lines: { menuItemId: string; quantity: number }[],
  ): Promise<void> {
    if (lines.length === 0) return;

    const plan = await this.planFor(this.prisma, lines);
    if (plan.needs.size === 0) return;

    const ingredientIds = [...plan.needs.keys()];
    const ingredients = await this.prisma.ingredient.findMany({
      where: { id: { in: ingredientIds }, branchId },
      select: { id: true, name: true, currentStock: true, unit: true, isActive: true },
    });
    const ingMap = new Map(ingredients.map((i) => [i.id, i]));

    const shortages: {
      ingredientId: string;
      name: string;
      needed: number;
      available: number;
      unit: string;
    }[] = [];

    for (const [ingredientId, needed] of plan.needs) {
      if (needed <= 0) continue;
      const ing = ingMap.get(ingredientId);
      const available = ing ? Number(ing.currentStock) : 0;
      if (!ing || !ing.isActive || available < needed || available <= 0) {
        shortages.push({
          ingredientId,
          name: ing?.name ?? 'Ingredient',
          needed,
          available,
          unit: ing?.unit ?? '',
        });
      }
    }

    if (shortages.length > 0) {
      // Find which requested menu item lines consume these depleted ingredients
      const itemRows = await this.prisma.menuItem.findMany({
        where: { id: { in: lines.map((l) => l.menuItemId) } },
        include: { recipeLines: true },
      });
      const shortIngredientIds = new Set(shortages.map((s) => s.ingredientId));
      const affectedItemIds: string[] = [];
      const affectedNames: string[] = [];

      for (const item of itemRows) {
        let isAffected = false;
        if (item.stockIngredientId && shortIngredientIds.has(item.stockIngredientId)) {
          isAffected = true;
        } else if (item.recipeLines.some((r) => shortIngredientIds.has(r.ingredientId))) {
          isAffected = true;
        }
        if (isAffected) {
          affectedItemIds.push(item.id);
          affectedNames.push(item.name);
        }
      }

      const shortageDescriptions = shortages
        .map((s) => `${s.name} (${s.available} ${s.unit} in stock, requires ${s.needed} ${s.unit})`)
        .join(', ');

      const message =
        affectedNames.length > 0
          ? `${affectedNames.join(', ')} cannot be ordered because ingredients are depleted: ${shortageDescriptions}`
          : `Insufficient stock for order: ${shortageDescriptions}`;

      throw new ConflictException({
        statusCode: 409,
        code: 'ITEM_UNAVAILABLE',
        message,
        unavailableItemIds: [...new Set(affectedItemIds)],
      });
    }
  }
}
