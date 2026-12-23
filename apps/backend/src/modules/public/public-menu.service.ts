import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  formatTokenLabel,
  kitchenProgress,
  resolveDeliveryTrackingStage,
  type CartItemDto,
  type KotStatusDto,
} from '@nodedr-restaurant/types';
import { NotificationsService } from '../../notifications/notifications.service';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { OrdersService } from '../orders/orders.service';
import { InventoryService } from '../inventory/inventory.service';

@Injectable()
export class PublicMenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
    private readonly inventory?: InventoryService,
    private readonly messaging?: MessagingService,
  ) { }

  private async resolveTable(qrToken: string) {
    const table = await this.prisma.table.findUnique({
      where: { qrToken },
      include: { floor: { include: { branch: true } } },
    });
    if (!table) throw new NotFoundException('This QR code is not recognized');
    return table;
  }

  async getMenuByQrToken(qrToken: string) {
    const table = await this.resolveTable(qrToken);
    const branch = table.floor.branch;
    const categories = await this.menuCategoriesForBranch(branch.id);
    const activeOrders = await this.prisma.order.findMany({
      where: { tableId: table.id, status: { in: ['OPEN', 'BILLED'] } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        orderNumber: true,
        guestName: true,
        status: true,
        createdAt: true,
      },
    });
    const latestOrder = activeOrders[activeOrders.length - 1] ?? null;
    return {
      branchName: branch.name,
      tableName: table.name ?? `Table ${table.number}`,
      tableStatus: table.status,
      qrGeofenceEnabled: Boolean(branch.qrGeofenceEnabled),
      categories,
      activeSession: latestOrder
        ? {
          orderId: latestOrder.id,
          orderNumber: latestOrder.orderNumber,
          guestName: latestOrder.guestName,
          status: latestOrder.status,
        }
        : null,
      activeSessions: activeOrders.map((o) => ({
        orderId: o.id,
        orderNumber: o.orderNumber,
        guestName: o.guestName,
        status: o.status,
      })),
    };
  }

  /** Customer-visible menu tree, shared by the table-QR page and the kiosk. */
  async menuCategoriesForBranch(branchId: string) {
    const categories = await this.prisma.menuCategory.findMany({
      where: { branchId, isActive: true, showOnWebsite: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            name: true,
            description: true,
            imageUrl: true,
            price: true,
            taxRatePercent: true,
            isVeg: true,
            isVegan: true,
            spiceLevel: true,
            allergens: true,
            modifierGroups: {
              orderBy: { sortOrder: 'asc' },
              select: {
                modifierGroup: {
                  select: {
                    id: true,
                    name: true,
                    minSelect: true,
                    maxSelect: true,
                    isRequired: true,
                    modifiers: {
                      orderBy: { sortOrder: 'asc' },
                      select: {
                        id: true,
                        name: true,
                        priceAdjustment: true,
                        isDefault: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (this.inventory) {
      const allItemIds = categories.flatMap((c) => c.items.map((i) => i.id));
      const availability = await this.inventory.getStockAvailability(
        branchId,
        allItemIds,
      );
      return categories.map((cat) => ({
        ...cat,
        items: cat.items.map((item) => {
          const status = availability.get(item.id);
          return {
            ...item,
            isOutOfStock: status?.isOutOfStock ?? false,
          };
        }),
      }));
    }

    return categories;
  }

  async createOrder(
    qrToken: string,
    items: CartItemDto[],
    guestName: string,
    options?: {
      targetOrderId?: string;
      newTab?: boolean;
      latitude?: number;
      longitude?: number;
    },
  ) {
    const table = await this.resolveTable(qrToken);
    const branchId = table.floor.branchId;
    const branch = table.floor.branch;

    if (branch.qrGeofenceEnabled && branch.latitude != null && branch.longitude != null) {
      if (options?.latitude == null || options?.longitude == null) {
        throw new BadRequestException(
          'Location permission is required to place a QR order at this restaurant.',
        );
      }
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const R = 6371000;
      const dLat = toRad(Number(branch.latitude) - options.latitude);
      const dLon = toRad(Number(branch.longitude) - options.longitude);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(options.latitude)) *
        Math.cos(toRad(Number(branch.latitude))) *
        Math.sin(dLon / 2) ** 2;
      const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const maxRadius = branch.qrRadiusMeters || 100;
      if (dist > maxRadius) {
        throw new BadRequestException(
          `You appear to be ${Math.round(dist)}m away. QR orders can only be placed within ${maxRadius}m of the restaurant.`,
        );
      }
    }

    // Unless customer explicitly requested a brand-new separate tab on this table,
    // append to the target open order or existing open tab.
    if (!options?.newTab) {
      const openOrder = options?.targetOrderId
        ? await this.prisma.order.findFirst({
          where: { id: options.targetOrderId, branchId, tableId: table.id, status: 'OPEN' },
        })
        : await this.prisma.order.findFirst({
          where: { branchId, tableId: table.id, status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
        });

      if (openOrder) {
        if (!openOrder.guestName && guestName) {
          await this.prisma.order.update({
            where: { id: openOrder.id },
            data: { guestName },
          });
        }
        return this.ordersService.addItems(branchId, openOrder.id, items, {
          enforceModifierLimits: true,
          websiteOnly: true,
        });
      }
    }

    // A guest scanning a QR code has no staff account, but Order.createdById
    // is a required FK — attribute the order to whoever is on the floor for
    // this table (assigned waiter), falling back to any staff member linked
    // to the branch (every branch has at least its owner) so this never
    // fails for lack of a "system user" that doesn't otherwise exist.
    const createdById =
      table.assignedWaiterId ??
      (
        await this.prisma.userBranch.findFirst({
          where: { branchId },
          orderBy: { userId: 'asc' },
        })
      )?.userId;
    if (!createdById) {
      throw new NotFoundException(
        'This branch has no staff to receive the order',
      );
    }

    return this.ordersService.createOrder(
      branchId,
      createdById,
      {
        type: 'DINE_IN',
        tableId: table.id,
        guestName,
        items,
      },
      { channel: 'ONLINE' },
    );
  }

  /** Live status of the table's current tab, for the guest's QR page. */
  async getStatus(qrToken: string, orderId?: string) {
    const table = await this.resolveTable(qrToken);
    const activeOrders = await this.prisma.order.findMany({
      where: { tableId: table.id, status: { in: ['OPEN', 'BILLED'] } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        acceptance: true,
        totalAmount: true,
        guestName: true,
        items: {
          select: {
            id: true,
            nameSnapshot: true,
            quantity: true,
            status: true,
          },
        },
      },
    });

    const order = orderId
      ? activeOrders.find((o) => o.id === orderId) ?? null
      : activeOrders[activeOrders.length - 1] ?? null;

    const requests = await this.prisma.tableRequest.findMany({
      where: { tableId: table.id, resolvedAt: null },
      select: { type: true },
    });
    return {
      tableStatus: table.status,
      order,
      activeOrders: activeOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        guestName: o.guestName,
        status: o.status,
        totalAmount: o.totalAmount,
      })),
      openRequests: requests.map((r) => r.type),
    };
  }

  async removeOrderItem(qrToken: string, orderId: string, itemId: string) {
    const table = await this.resolveTable(qrToken);
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        tableId: table.id,
        status: { not: 'CANCELLED' },
      },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    const target = order.items.find((i) => i.id === itemId);
    if (!target) {
      throw new NotFoundException('Order item not found');
    }
    if (target.status !== 'NEW') {
      throw new BadRequestException(
        'Item is already accepted or being prepared and cannot be removed',
      );
    }

    await this.prisma.orderItem.delete({ where: { id: itemId } });

    const remaining = order.items.filter((i) => i.id !== itemId);
    if (remaining.length === 0) {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', subtotal: 0, taxAmount: 0, totalAmount: 0 },
      });
      return { removed: true, orderCancelled: true };
    }

    const oldSubtotal = Number(order.subtotal);
    const oldTax = Number(order.taxAmount);
    const newSubtotal = remaining.reduce(
      (sum, i) => sum + Number(i.unitPriceSnapshot) * i.quantity,
      0,
    );
    const taxRatio = oldSubtotal > 0 ? oldTax / oldSubtotal : 0;
    const newTax = Math.round(newSubtotal * taxRatio * 100) / 100;
    const newTotal = Math.round((newSubtotal + newTax) * 100) / 100;

    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        subtotal: newSubtotal,
        taxAmount: newTax,
        totalAmount: newTotal,
      },
    });
    return { removed: true, orderCancelled: false };
  }

  async sendContactInquiry(dto: {
    name?: string;
    email?: string;
    phone?: string;
    message?: string;
  }) {
    const name = dto.name?.trim() ?? '';
    const email = dto.email?.trim() ?? '';
    const phone = dto.phone?.trim() ?? '';
    const message = dto.message?.trim() ?? '';
    if (!name || !email || !message) {
      throw new BadRequestException('Name, email, and message are required');
    }
    const branches = await this.prisma.branch.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, messagingConfig: true },
    });
    const branch =
      branches.find((b) => (b.messagingConfig as any)?.email?.enabled === true) ??
      branches[0];
    if (!branch || !this.messaging) {
      throw new BadRequestException('Email service is not configured');
    }
    const subject = `Vetron POS Inquiry from ${name}`;
    const text = [
      'New Contact / Demo Inquiry — Vetron POS',
      '----------------------------------------',
      `Name   : ${name}`,
      `Email  : ${email}`,
      `Phone  : ${phone || 'Not provided'}`,
      '',
      'Message:',
      message,
      '----------------------------------------',
      `Submitted: ${new Date().toISOString()}`,
    ].join('\n');

    await this.messaging.sendEmail(branch.id, {
      to: 'nishant,vetronind@gmail.com',
      subject,
      text,
    });
    return { sent: true };
  }

  /** "Call waiter" / "Bring the bill". One open request per type per table. */
  async createRequest(qrToken: string, type: 'WAITER' | 'BILL', guestName?: string) {
    const table = await this.resolveTable(qrToken);
    const branchId = table.floor.branchId;
    const existing = await this.prisma.tableRequest.findFirst({
      where: { tableId: table.id, type, resolvedAt: null },
    });
    if (existing) return { ok: true, alreadyRequested: true };

    const request = await this.prisma.tableRequest.create({
      data: { branchId, tableId: table.id, type },
    });
    this.realtime.emitToBranch(branchId, 'table.request', { id: request.id });
    const tableName = table.name ?? `Table ${table.number}`;
    const who = guestName ? `${tableName} (${guestName})` : tableName;
    try {
      await this.notifications.notifyByPermission(branchId, 'tables.manage', {
        type: type === 'BILL' ? 'table.bill' : 'table.waiter',
        title:
          type === 'BILL'
            ? `${who} wants the bill`
            : `${who} needs a waiter`,
        body: 'Requested from the table QR code',
        entity: 'Table',
        entityId: table.id,
      });
    } catch {
      // Best-effort: the request row and live event already exist.
    }
    return { ok: true, alreadyRequested: false };
  }

  async getPublicBranches() {
    return this.prisma.branch.findMany({
      select: {
        id: true,
        name: true,
        restaurant: {
          select: {
            name: true,
            logoUrl: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getOrderStatusDisplay(branchOrToken: string) {
    let branch = await this.prisma.branch.findUnique({
      where: { id: branchOrToken },
      include: { restaurant: true },
    });

    if (!branch && branchOrToken.length === 32) {
      branch = await this.prisma.branch.findFirst({
        where: { kioskToken: branchOrToken },
        include: { restaurant: true },
      });
      if (!branch) {
        const table = await this.prisma.table.findUnique({
          where: { qrToken: branchOrToken },
          include: { floor: { include: { branch: { include: { restaurant: true } } } } },
        });
        if (table) branch = table.floor.branch;
      }
    }

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    const branchId = branch.id;
    // Active orders within the last 48 hours (covers overnight shifts & active kitchen tickets)
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60_000);

    // Active KOTs (matches KDS: active cooking tickets not yet SERVED, CANCELLED, or REJECTED)
    const kots = await this.prisma.kot.findMany({
      where: {
        order: {
          branchId,
          status: { notIn: ['CANCELLED'] },
        },
        createdAt: { gte: fortyEightHoursAgo },
        status: { in: ['NEW', 'ACCEPTED', 'PREPARING', 'READY'] },
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            dailyToken: true,
            type: true,
            table: { select: { number: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Orders without KOTs (e.g. quick takeaway / counter checkout)
    const nonKotOrders = await this.prisma.order.findMany({
      where: {
        branchId,
        createdAt: { gte: fortyEightHoursAgo },
        kots: { none: {} },
        status: { notIn: ['CANCELLED'] },
        OR: [
          { status: 'OPEN', type: { not: 'KIOSK' } },
          { status: 'PAID', createdAt: { gte: new Date(Date.now() - 45 * 60_000) } },
        ],
      },
      select: {
        id: true,
        orderNumber: true,
        dailyToken: true,
        type: true,
        status: true,
        createdAt: true,
        table: { select: { number: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const readyMap = new Map<string, { token: string; orderNumber: string; type: string; table: string | null }>();
    const preparingMap = new Map<string, { token: string; orderNumber: string; type: string; table: string | null }>();

    for (const kot of kots) {
      const order = kot.order;
      const token =
        formatTokenLabel(order.dailyToken, order.orderNumber) ?? '#01';

      const item = {
        token,
        orderNumber: order.orderNumber,
        type: order.type,
        table: order.table ? (order.table.name || `#${order.table.number}`) : null,
      };

      if (kot.status === 'READY') {
        readyMap.set(order.id, item);
        preparingMap.delete(order.id);
      } else if (!readyMap.has(order.id)) {
        preparingMap.set(order.id, item);
      }
    }

    for (const order of nonKotOrders) {
      const token =
        formatTokenLabel(order.dailyToken, order.orderNumber) ?? '#01';

      const item = {
        token,
        orderNumber: order.orderNumber,
        type: order.type,
        table: order.table ? (order.table.name || `#${order.table.number}`) : null,
      };

      if (order.status === 'PAID') {
        readyMap.set(order.id, item);
        preparingMap.delete(order.id);
      } else if (!readyMap.has(order.id)) {
        preparingMap.set(order.id, item);
      }
    }

    return {
      restaurantName: branch.restaurant.name,
      branchName: branch.name,
      logoUrl: branch.restaurant.logoUrl,
      preparing: Array.from(preparingMap.values()),
      ready: Array.from(readyMap.values()),
    };
  }

  private formatDeliveryTracking(order: {
    id: string;
    branchId: string;
    orderNumber: string;
    dailyToken: number | null;
    type: string;
    status: string;
    acceptance: string;
    deliveryStatus: string | null;
    deliveryEtaAt: Date | null;
    deliveredAt: Date | null;
    scheduledFor: Date | null;
    createdAt: Date;
    guestName: string | null;
    cancelReason: string | null;
    customer: { name: string | null } | null;
    driver: { name: string; phone?: string | null } | null;
    deliveryZone: { name: string } | null;
    branch: {
      name: string;
      phone?: string | null;
      restaurant: { name: string; logoUrl: string | null };
    };
    kots: { status: string; acceptedAt: Date | null; readyAt: Date | null; servedAt: Date | null }[];
    items: {
      nameSnapshot: string;
      quantity: number;
      modifiers: { nameSnapshot: string }[];
    }[];
  }) {
    const kotStatuses = order.kots.map((k) => k.status as KotStatusDto);
    const stage = resolveDeliveryTrackingStage({
      status: order.status,
      acceptance: order.acceptance,
      deliveryStatus: order.deliveryStatus,
      kotStatuses,
    });
    const kitchenStatus = kitchenProgress(kotStatuses);
    const rawName = order.guestName || order.customer?.name || null;
    const customerFirstName = rawName ? rawName.trim().split(/\s+/)[0] : null;
    const acceptedTimes = order.kots
      .map((k) => k.acceptedAt)
      .filter((d): d is Date => Boolean(d));
    const readyTimes = order.kots
      .map((k) => k.readyAt)
      .filter((d): d is Date => Boolean(d));

    const isActiveDelivery =
      stage !== 'DELIVERED' &&
      stage !== 'CANCELLED' &&
      (order.deliveryStatus === 'ASSIGNED' ||
        order.deliveryStatus === 'PICKED_UP');

    return {
      orderId: order.id,
      branchId: order.branchId,
      orderNumber: order.orderNumber,
      dailyToken: order.dailyToken,
      restaurantName: order.branch.restaurant.name,
      branchName: order.branch.name,
      branchPhone: order.branch.phone ?? null,
      logoUrl: order.branch.restaurant.logoUrl,
      stage,
      acceptance: order.acceptance,
      status: order.status,
      kitchenStatus,
      deliveryStatus: order.deliveryStatus,
      driverName: order.driver?.name ?? null,
      driverPhone: isActiveDelivery ? (order.driver?.phone ?? null) : null,
      zoneName: order.deliveryZone?.name ?? null,
      customerFirstName,
      cancelReason: order.cancelReason,
      createdAt: order.createdAt,
      scheduledFor: order.scheduledFor,
      etaAt: order.deliveryEtaAt,
      acceptedAt: acceptedTimes.length > 0 ? acceptedTimes[0] : null,
      readyAt:
        readyTimes.length > 0 && readyTimes.length === order.kots.length
          ? readyTimes[readyTimes.length - 1]
          : null,
      deliveredAt: order.deliveredAt,
      items: order.items.map((item) => ({
        name: item.nameSnapshot,
        quantity: item.quantity,
        modifiers: item.modifiers.map((m) => m.nameSnapshot),
      })),
    };
  }

  private readonly trackingInclude = {
    customer: { select: { name: true, phone: true } },
    driver: { select: { name: true, phone: true } },
    deliveryZone: { select: { name: true } },
    branch: {
      select: {
        name: true,
        phone: true,
        restaurant: { select: { name: true, logoUrl: true } },
      },
    },
    kots: {
      where: { status: { not: 'CANCELLED' as const } },
      select: { status: true, acceptedAt: true, readyAt: true, servedAt: true },
      orderBy: { createdAt: 'asc' as const },
    },
    items: {
      select: {
        nameSnapshot: true,
        quantity: true,
        modifiers: { select: { nameSnapshot: true } },
      },
    },
  };

  async getDeliveryTracking(orderId: string) {
    if (!orderId || orderId.length < 10) {
      throw new NotFoundException('Delivery order not found');
    }
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, type: 'DELIVERY' },
      include: this.trackingInclude,
    });
    if (!order) {
      throw new NotFoundException('Delivery order not found');
    }
    return this.formatDeliveryTracking(order);
  }

  async lookupDeliveryTracking(orderNumber: string, phone: string) {
    const cleanNum = (orderNumber ?? '').trim().replace(/^#/, '').toUpperCase();
    const cleanPhone = (phone ?? '').replace(/\D/g, '');
    if (!cleanNum || cleanPhone.length < 6) {
      throw new BadRequestException(
        'Enter a valid order number and phone number (at least 6 digits)',
      );
    }

    const candidates = await this.prisma.order.findMany({
      where: {
        type: 'DELIVERY',
        OR: [
          { orderNumber: { equals: cleanNum, mode: 'insensitive' } },
          { orderNumber: { endsWith: `-${cleanNum}`, mode: 'insensitive' } },
        ],
      },
      include: this.trackingInclude,
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const match = candidates.find((o) => {
      const delPhone = (o.deliveryPhone ?? '').replace(/\D/g, '');
      const custPhone = (o.customer?.phone ?? '').replace(/\D/g, '');
      const lastDigits = cleanPhone.slice(-8);
      return (
        (delPhone &&
          (delPhone === cleanPhone || delPhone.endsWith(lastDigits))) ||
        (custPhone &&
          (custPhone === cleanPhone || custPhone.endsWith(lastDigits)))
      );
    });

    if (!match) {
      throw new NotFoundException(
        'No matching delivery order found for that order number and phone',
      );
    }
    return this.formatDeliveryTracking(match);
  }
}
