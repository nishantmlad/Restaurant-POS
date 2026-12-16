import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import {
  decryptSecrets,
  encryptSecrets,
  maskSecret,
  type AggregatorSecrets,
} from './aggregator-crypto';
import type { AggregatorAdapter } from './adapters/aggregator-adapter.interface';
import { SwiggyAdapter } from './adapters/swiggy.adapter';
import { UrbanPiperAdapter } from './adapters/urbanpiper.adapter';
import { ZomatoAdapter } from './adapters/zomato.adapter';

export interface SaveConnectionDto {
  platformCode: 'SWIGGY' | 'ZOMATO';
  integrationName?: string;
  method?: 'DIRECT_API' | 'MIDDLEWARE';
  providerCode?: 'SWIGGY_DIRECT' | 'ZOMATO_DIRECT' | 'URBANPIPER';
  environment?: 'SANDBOX' | 'PRODUCTION';
  apiBaseUrl?: string | null;
  externalRestaurantId?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
  apiKey?: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  webhookSecret?: string | null;
  outletMappings?: Array<{ branchId: string; externalOutletId: string }>;
}

@Injectable()
export class AggregatorsService implements OnModuleInit {
  private readonly adapters: Record<string, AggregatorAdapter> = {
    SWIGGY_DIRECT: new SwiggyAdapter(),
    ZOMATO_DIRECT: new ZomatoAdapter(),
    URBANPIPER: new UrbanPiperAdapter(),
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async onModuleInit() {
    await this.ensureCatalog();
  }

  private async ensureCatalog() {
    const platforms = [
      { code: 'SWIGGY', name: 'Swiggy' },
      { code: 'ZOMATO', name: 'Zomato' },
    ];
    for (const p of platforms) {
      await this.prisma.aggregatorPlatform.upsert({
        where: { code: p.code },
        update: { name: p.name },
        create: { code: p.code, name: p.name },
      });
    }
    const providers = [
      { code: 'SWIGGY_DIRECT', name: 'Swiggy Direct API', method: 'DIRECT_API' as const },
      { code: 'ZOMATO_DIRECT', name: 'Zomato Direct API', method: 'DIRECT_API' as const },
      { code: 'URBANPIPER', name: 'UrbanPiper Middleware', method: 'MIDDLEWARE' as const },
    ];
    for (const pr of providers) {
      await this.prisma.aggregatorProvider.upsert({
        where: { code: pr.code },
        update: { name: pr.name, method: pr.method },
        create: { code: pr.code, name: pr.name, method: pr.method },
      });
    }
  }

  private getAdapter(providerCode: string): AggregatorAdapter {
    const adapter = this.adapters[providerCode];
    if (!adapter) {
      throw new BadRequestException(`Unsupported aggregator provider: ${providerCode}`);
    }
    return adapter;
  }

  private serializeConnection(conn: any) {
    const secrets = decryptSecrets(conn.credentials?.encryptedPayload);
    return {
      id: conn.id,
      restaurantId: conn.restaurantId,
      platformCode: conn.platform.code,
      platformName: conn.platform.name,
      providerCode: conn.provider.code,
      providerName: conn.provider.name,
      integrationName: conn.integrationName,
      method: conn.method,
      environment: conn.environment,
      isEnabled: conn.isEnabled,
      status: conn.status,
      apiBaseUrl: conn.apiBaseUrl,
      webhookUrl: `/api/v1/aggregators/webhooks/${conn.platform.code.toLowerCase()}/${conn.webhookToken}`,
      externalRestaurantId: conn.credentials?.externalRestaurantId ?? null,
      maskedSecrets: {
        clientId: maskSecret(secrets.clientId),
        clientSecret: maskSecret(secrets.clientSecret),
        apiKey: maskSecret(secrets.apiKey),
        accessToken: maskSecret(secrets.accessToken),
        refreshToken: maskSecret(secrets.refreshToken),
        webhookSecret: maskSecret(secrets.webhookSecret),
      },
      outletMappings: conn.outletMappings ?? [],
      lastTestAt: conn.lastTestAt,
      lastTestMessage: conn.lastTestMessage,
      lastSyncAt: conn.lastSyncAt,
      updatedAt: conn.updatedAt,
    };
  }

  async getOverview(restaurantId: string) {
    await this.ensureCatalog();
    const [platforms, connections, orders] = await Promise.all([
      this.prisma.aggregatorPlatform.findMany({ orderBy: { code: 'asc' } }),
      this.prisma.aggregatorConnection.findMany({
        where: { restaurantId },
        include: { platform: true, provider: true, credentials: true, outletMappings: true },
      }),
      this.prisma.aggregatorOrder.findMany({
        where: {
          restaurantId,
          placedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
        include: { platform: true },
      }),
    ]);

    const swiggyOrdersToday = orders.filter((o) => o.platform.code === 'SWIGGY').length;
    const zomatoOrdersToday = orders.filter((o) => o.platform.code === 'ZOMATO').length;
    const totalSalesToday = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

    return {
      platforms,
      connections: connections.map((c) => this.serializeConnection(c)),
      stats: {
        swiggyOrdersToday,
        zomatoOrdersToday,
        totalOnlineOrdersToday: orders.length,
        pendingOrders: orders.filter((o) => o.status === 'PENDING_ACCEPTANCE' || o.status === 'RECEIVED').length,
        acceptedOrders: orders.filter((o) => o.status === 'ACCEPTED' || o.status === 'PREPARING' || o.status === 'READY').length,
        cancelledOrders: orders.filter((o) => o.status === 'CANCELLED' || o.status === 'REJECTED').length,
        failedOrders: orders.filter((o) => o.status === 'FAILED').length,
        totalSalesToday,
      },
    };
  }

  async listConnections(restaurantId: string) {
    const rows = await this.prisma.aggregatorConnection.findMany({
      where: { restaurantId },
      include: { platform: true, provider: true, credentials: true, outletMappings: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((c) => this.serializeConnection(c));
  }

  async upsertConnection(restaurantId: string, userId: string, dto: SaveConnectionDto) {
    await this.ensureCatalog();
    const platform = await this.prisma.aggregatorPlatform.findUnique({
      where: { code: dto.platformCode },
    });
    if (!platform) throw new BadRequestException('Invalid platformCode');

    const method = dto.method ?? 'DIRECT_API';
    const providerCode =
      dto.providerCode ??
      (method === 'MIDDLEWARE'
        ? 'URBANPIPER'
        : dto.platformCode === 'SWIGGY'
          ? 'SWIGGY_DIRECT'
          : 'ZOMATO_DIRECT');
    const provider = await this.prisma.aggregatorProvider.findUnique({
      where: { code: providerCode },
    });
    if (!provider) throw new BadRequestException('Invalid providerCode');

    const existing = await this.prisma.aggregatorConnection.findUnique({
      where: { restaurantId_platformId: { restaurantId, platformId: platform.id } },
      include: { credentials: true },
    });

    const prevSecrets = decryptSecrets(existing?.credentials?.encryptedPayload);
    const mergeSecret = (incoming?: string | null, prev?: string) => {
      if (incoming === undefined) return prev;
      if (incoming === null || incoming === '') return undefined;
      if (incoming.includes('••••')) return prev;
      return incoming.trim();
    };

    const nextSecrets: AggregatorSecrets = {
      clientId: mergeSecret(dto.clientId, prevSecrets.clientId),
      clientSecret: mergeSecret(dto.clientSecret, prevSecrets.clientSecret),
      apiKey: mergeSecret(dto.apiKey, prevSecrets.apiKey),
      accessToken: mergeSecret(dto.accessToken, prevSecrets.accessToken),
      refreshToken: mergeSecret(dto.refreshToken, prevSecrets.refreshToken),
      webhookSecret: mergeSecret(dto.webhookSecret, prevSecrets.webhookSecret),
    };

    const encryptedPayload = encryptSecrets(nextSecrets);
    const hasAnySecret = Object.values(nextSecrets).some(Boolean);
    const nextStatus = existing?.isEnabled
      ? existing.status === 'CONNECTED'
        ? 'CONNECTED'
        : 'CONFIGURED'
      : hasAnySecret
        ? 'CONFIGURED'
        : 'DISABLED';

    const conn = await this.prisma.$transaction(async (tx) => {
      const saved = existing
        ? await tx.aggregatorConnection.update({
            where: { id: existing.id },
            data: {
              providerId: provider.id,
              integrationName: dto.integrationName?.trim() || platform.name,
              method,
              environment: dto.environment ?? existing.environment,
              apiBaseUrl: dto.apiBaseUrl !== undefined ? dto.apiBaseUrl : existing.apiBaseUrl,
              status: nextStatus,
            },
          })
        : await tx.aggregatorConnection.create({
            data: {
              restaurantId,
              platformId: platform.id,
              providerId: provider.id,
              integrationName: dto.integrationName?.trim() || platform.name,
              method,
              environment: dto.environment ?? 'SANDBOX',
              isEnabled: false,
              status: hasAnySecret ? 'CONFIGURED' : 'DISABLED',
              apiBaseUrl: dto.apiBaseUrl ?? null,
            },
          });

      await tx.aggregatorCredential.upsert({
        where: { connectionId: saved.id },
        update: {
          encryptedPayload,
          externalRestaurantId: dto.externalRestaurantId ?? undefined,
        },
        create: {
          connectionId: saved.id,
          encryptedPayload,
          externalRestaurantId: dto.externalRestaurantId ?? null,
        },
      });

      if (dto.outletMappings) {
        await tx.aggregatorOutletMapping.deleteMany({ where: { connectionId: saved.id } });
        for (const m of dto.outletMappings) {
          if (m.branchId && m.externalOutletId.trim()) {
            await tx.aggregatorOutletMapping.create({
              data: {
                restaurantId,
                connectionId: saved.id,
                branchId: m.branchId,
                externalOutletId: m.externalOutletId.trim(),
              },
            });
          }
        }
      }

      await tx.aggregatorAuditLog.create({
        data: {
          restaurantId,
          connectionId: saved.id,
          userId,
          action: 'connection.saved',
          details: { platformCode: dto.platformCode, method, providerCode },
        },
      });

      return tx.aggregatorConnection.findUniqueOrThrow({
        where: { id: saved.id },
        include: { platform: true, provider: true, credentials: true, outletMappings: true },
      });
    });

    return this.serializeConnection(conn);
  }

  private async findOwnedConnection(restaurantId: string, id: string) {
    const conn = await this.prisma.aggregatorConnection.findFirst({
      where: { id, restaurantId },
      include: { platform: true, provider: true, credentials: true, outletMappings: true },
    });
    if (!conn) throw new NotFoundException('Aggregator connection not found');
    return conn;
  }

  async testConnection(restaurantId: string, userId: string, id: string) {
    const conn = await this.findOwnedConnection(restaurantId, id);
    const secrets = decryptSecrets(conn.credentials?.encryptedPayload);
    const adapter = this.getAdapter(conn.provider.code);
    const started = Date.now();
    const result = await adapter.testConnection({
      connectionId: conn.id,
      platformCode: conn.platform.code,
      providerCode: conn.provider.code,
      environment: conn.environment,
      apiBaseUrl: conn.apiBaseUrl,
      externalRestaurantId: conn.credentials?.externalRestaurantId,
      secrets,
    });

    const nextStatus = result.connected ? 'CONNECTED' : conn.isEnabled ? 'ERROR' : 'CONFIGURED';
    await this.prisma.$transaction([
      this.prisma.aggregatorConnection.update({
        where: { id: conn.id },
        data: {
          status: nextStatus,
          lastTestAt: new Date(),
          lastTestMessage: result.message,
        },
      }),
      this.prisma.aggregatorApiLog.create({
        data: {
          restaurantId,
          connectionId: conn.id,
          direction: 'OUTBOUND',
          endpoint: conn.apiBaseUrl ?? 'testConnection',
          method: 'GET',
          statusCode: result.ok ? 200 : 400,
          durationMs: Date.now() - started,
          errorMessage: result.ok ? null : result.message,
        },
      }),
      this.prisma.aggregatorAuditLog.create({
        data: {
          restaurantId,
          connectionId: conn.id,
          userId,
          action: 'connection.tested',
          details: { ok: result.ok, message: result.message },
        },
      }),
    ]);

    return result;
  }

  async setEnabled(restaurantId: string, userId: string, id: string, enabled: boolean) {
    const conn = await this.findOwnedConnection(restaurantId, id);
    const hasSecrets = Boolean(conn.credentials?.encryptedPayload);
    const nextStatus = !enabled
      ? 'DISABLED'
      : conn.status === 'CONNECTED'
        ? 'CONNECTED'
        : hasSecrets
          ? 'CONFIGURED'
          : 'ERROR';

    const updated = await this.prisma.aggregatorConnection.update({
      where: { id: conn.id },
      data: { isEnabled: enabled, status: nextStatus },
      include: { platform: true, provider: true, credentials: true, outletMappings: true },
    });
    await this.prisma.aggregatorAuditLog.create({
      data: {
        restaurantId,
        connectionId: conn.id,
        userId,
        action: enabled ? 'connection.enabled' : 'connection.disabled',
      },
    });
    return this.serializeConnection(updated);
  }

  async disconnect(restaurantId: string, userId: string, id: string) {
    const conn = await this.findOwnedConnection(restaurantId, id);
    await this.prisma.$transaction([
      this.prisma.aggregatorCredential.deleteMany({ where: { connectionId: conn.id } }),
      this.prisma.aggregatorConnection.update({
        where: { id: conn.id },
        data: { isEnabled: false, status: 'DISABLED', lastTestMessage: 'Disconnected by administrator' },
      }),
      this.prisma.aggregatorAuditLog.create({
        data: {
          restaurantId,
          connectionId: conn.id,
          userId,
          action: 'connection.disconnected',
        },
      }),
    ]);
    return { disconnected: true };
  }

  async syncMenu(restaurantId: string, userId: string, connectionId: string) {
    const conn = await this.findOwnedConnection(restaurantId, connectionId);
    if (!conn.isEnabled) {
      throw new BadRequestException('Enable the integration before syncing menu.');
    }
    const secrets = decryptSecrets(conn.credentials?.encryptedPayload);
    const adapter = this.getAdapter(conn.provider.code);
    const res = await adapter.publishMenu(
      {
        connectionId: conn.id,
        platformCode: conn.platform.code,
        providerCode: conn.provider.code,
        environment: conn.environment,
        apiBaseUrl: conn.apiBaseUrl,
        secrets,
      },
      {},
    );
    const job = await this.prisma.aggregatorSyncJob.create({
      data: {
        restaurantId,
        connectionId: conn.id,
        jobType: 'MENU_SYNC',
        status: res.ok ? 'SYNC_SUCCESSFUL' : 'SYNC_FAILED',
        summary: res.message,
        errorMessage: res.ok ? null : res.message,
        finishedAt: new Date(),
      },
    });
    if (res.ok) {
      await this.prisma.aggregatorConnection.update({
        where: { id: conn.id },
        data: { lastSyncAt: new Date() },
      });
    }
    await this.prisma.aggregatorAuditLog.create({
      data: {
        restaurantId,
        connectionId: conn.id,
        userId,
        action: 'menu.sync',
        details: { ok: res.ok, message: res.message },
      },
    });
    return { ok: res.ok, message: res.message, job };
  }

  async listSyncLogs(restaurantId: string) {
    return this.prisma.aggregatorSyncJob.findMany({
      where: { restaurantId },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
  }

  async getMenuPricing(restaurantId: string, branchId: string) {
    const [menuItems, outletMappings] = await Promise.all([
      this.prisma.menuItem.findMany({
        where: { category: { branchId } },
        include: { category: { select: { name: true } } },
        orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
      }),
      this.prisma.aggregatorOutletMapping.findMany({
        where: { restaurantId, branchId },
        include: {
          connection: { include: { platform: true } },
          itemMappings: {
            include: { prices: true, availability: true },
          },
        },
      }),
    ]);

    const findPlatformItem = (code: string, menuItemId: string) => {
      const om = outletMappings.find((m) => m.connection.platform.code === code);
      const im = om?.itemMappings.find((i) => i.menuItemId === menuItemId);
      const priceRow = im?.prices?.[0];
      const availRow = im?.availability?.[0];
      return {
        price: priceRow ? Number(priceRow.price) : null,
        halfPrice: priceRow?.halfPrice != null ? Number(priceRow.halfPrice) : null,
        isAvailable: availRow ? availRow.isAvailable : true,
      };
    };

    return {
      items: menuItems.map((m) => ({
        menuItemId: m.id,
        name: m.name,
        categoryName: m.category.name,
        posPrice: Number(m.price),
        posHalfPrice: m.halfPrice != null ? Number(m.halfPrice) : null,
        swiggy: findPlatformItem('SWIGGY', m.id),
        zomato: findPlatformItem('ZOMATO', m.id),
      })),
    };
  }

  async saveMenuPricing(
    restaurantId: string,
    userId: string,
    dto: {
      branchId: string;
      platformCode: 'SWIGGY' | 'ZOMATO';
      items: Array<{
        menuItemId: string;
        price: number;
        halfPrice?: number | null;
        isAvailable: boolean;
      }>;
    },
  ) {
    const outlet = await this.prisma.aggregatorOutletMapping.findFirst({
      where: {
        restaurantId,
        branchId: dto.branchId,
        connection: { platform: { code: dto.platformCode } },
      },
      include: { connection: true },
    });
    if (!outlet) {
      throw new BadRequestException(
        `Please save ${dto.platformCode} configuration with an Outlet ID for this branch first.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const mapping = await tx.aggregatorItemMapping.upsert({
          where: {
            outletMappingId_menuItemId: {
              outletMappingId: outlet.id,
              menuItemId: item.menuItemId,
            },
          },
          update: { syncStatus: 'MAPPED' },
          create: {
            restaurantId,
            outletMappingId: outlet.id,
            menuItemId: item.menuItemId,
            syncStatus: 'MAPPED',
          },
        });

        await tx.aggregatorItemPrice.upsert({
          where: { itemMappingId: mapping.id },
          update: {
            price: item.price,
            halfPrice: item.halfPrice ?? null,
          },
          create: {
            itemMappingId: mapping.id,
            price: item.price,
            halfPrice: item.halfPrice ?? null,
          },
        });

        await tx.aggregatorItemAvailability.upsert({
          where: { itemMappingId: mapping.id },
          update: { isAvailable: item.isAvailable },
          create: { itemMappingId: mapping.id, isAvailable: item.isAvailable },
        });
      }

      await tx.aggregatorAuditLog.create({
        data: {
          restaurantId,
          connectionId: outlet.connectionId,
          userId,
          action: 'menu.pricing_updated',
          details: { platformCode: dto.platformCode, count: dto.items.length },
        },
      });
    });

    return { saved: true, count: dto.items.length };
  }

  async listOrders(restaurantId: string) {
    return this.prisma.aggregatorOrder.findMany({
      where: { restaurantId },
      include: { platform: true, items: true },
      orderBy: { placedAt: 'desc' },
      take: 100,
    });
  }

  async getOrder(restaurantId: string, id: string) {
    const order = await this.prisma.aggregatorOrder.findFirst({
      where: { id, restaurantId },
      include: { platform: true, items: true, events: { orderBy: { createdAt: 'asc' } }, reconciliation: true },
    });
    if (!order) throw new NotFoundException('Aggregator order not found');
    return order;
  }

  async acceptOrder(restaurantId: string, userId: string, id: string) {
    const order = await this.getOrder(restaurantId, id);
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.aggregatorOrder.update({
        where: { id: order.id },
        data: { status: 'ACCEPTED' },
      });
      await tx.aggregatorOrderEvent.create({
        data: {
          aggregatorOrderId: order.id,
          fromStatus: order.status,
          toStatus: 'ACCEPTED',
          source: 'POS',
          note: `Accepted by user ${userId}`,
        },
      });
      if (order.posOrderId) {
        await tx.order.update({
          where: { id: order.posOrderId },
          data: { acceptance: 'ACCEPTED' },
        });
      }
      return next;
    });
    this.realtime.emitToBranch(order.branchId, 'order.updated', { id: order.posOrderId ?? order.id });
    return updated;
  }

  async rejectOrder(restaurantId: string, userId: string, id: string, reason?: string) {
    const order = await this.getOrder(restaurantId, id);
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.aggregatorOrder.update({
        where: { id: order.id },
        data: { status: 'REJECTED' },
      });
      await tx.aggregatorOrderEvent.create({
        data: {
          aggregatorOrderId: order.id,
          fromStatus: order.status,
          toStatus: 'REJECTED',
          source: 'POS',
          note: reason ?? `Rejected by user ${userId}`,
        },
      });
      if (order.posOrderId) {
        await tx.order.update({
          where: { id: order.posOrderId },
          data: { acceptance: 'REJECTED', status: 'CANCELLED', cancelReason: reason ?? 'Rejected by restaurant' },
        });
      }
      return next;
    });
    this.realtime.emitToBranch(order.branchId, 'order.updated', { id: order.posOrderId ?? order.id });
    return updated;
  }

  async getReconciliation(restaurantId: string) {
    return this.prisma.aggregatorReconciliationRecord.findMany({
      where: { restaurantId },
      include: { aggregatorOrder: { include: { platform: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getLogs(restaurantId: string) {
    const [apiLogs, auditLogs] = await Promise.all([
      this.prisma.aggregatorApiLog.findMany({
        where: { restaurantId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.aggregatorAuditLog.findMany({
        where: { restaurantId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return { apiLogs, auditLogs };
  }

  async handleWebhook(
    providerSlug: string,
    webhookToken: string,
    rawPayload: Record<string, unknown>,
    signature?: string,
  ) {
    const conn = await this.prisma.aggregatorConnection.findUnique({
      where: { webhookToken },
      include: { platform: true, provider: true, credentials: true, outletMappings: true },
    });
    if (!conn || !conn.isEnabled) {
      throw new UnauthorizedException('Aggregator webhook is disabled or unknown');
    }

    const secrets = decryptSecrets(conn.credentials?.encryptedPayload);
    if (!secrets.webhookSecret) {
      throw new UnauthorizedException('Webhook secret is not configured');
    }
    if (!signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }
    const expected = createHmac('sha256', secrets.webhookSecret)
      .update(JSON.stringify(rawPayload))
      .digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const adapter = this.getAdapter(conn.provider.code);
    const normalized = adapter.receiveOrder(rawPayload);
    if (!normalized.externalOrderId) {
      throw new BadRequestException('Missing externalOrderId in webhook payload');
    }

    const idempScope = `WEBHOOK:${conn.platform.code}`;
    const existingKey = await this.prisma.aggregatorIdempotencyKey.findUnique({
      where: { scope_key: { scope: idempScope, key: normalized.externalOrderId } },
    });
    if (existingKey) {
      return { received: true, duplicate: true, externalOrderId: normalized.externalOrderId };
    }

    const outlet =
      conn.outletMappings.find((m) => m.externalOutletId === normalized.externalOutletId) ??
      conn.outletMappings[0];
    if (!outlet) {
      throw new BadRequestException('No outlet mapping configured for this aggregator connection');
    }

    const channel =
      conn.provider.code === 'URBANPIPER'
        ? 'URBANPIPER'
        : conn.platform.code === 'SWIGGY'
          ? 'SWIGGY'
          : 'ZOMATO';

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.aggregatorIdempotencyKey.create({
        data: { scope: idempScope, key: normalized.externalOrderId },
      });

      const systemUser = await tx.user.findFirst({
        where: { restaurantId: conn.restaurantId, isActive: true },
        select: { id: true },
      });
      if (!systemUser) {
        throw new BadRequestException('No active user found for this restaurant');
      }

      const branchMenuItems = await tx.menuItem.findMany({
        where: { category: { branchId: outlet.branchId } },
        select: { id: true, name: true },
      });
      const fallbackMenuItem = branchMenuItems[0];

      const orderNumber = `AGG-${conn.platform.code.slice(0, 3)}-${Date.now().toString().slice(-6)}`;
      const posOrder = await tx.order.create({
        data: {
          branchId: outlet.branchId,
          createdById: systemUser.id,
          orderNumber,
          type: 'DELIVERY',
          channel,
          acceptance: 'PENDING',
          status: 'OPEN',
          guestName: normalized.customerName ?? `${conn.platform.name} Customer`,
          deliveryAddress: normalized.customerAddress ?? null,
          subtotal: normalized.subtotal,
          discountAmount: normalized.discountAmount,
          taxAmount: normalized.taxAmount,
          totalAmount: normalized.totalAmount,
          notes: normalized.specialNotes ?? `External #${normalized.externalOrderId}`,
          ...(fallbackMenuItem && normalized.items.length > 0
            ? {
                items: {
                  create: normalized.items.map((it) => {
                    const matched =
                      branchMenuItems.find(
                        (m) => m.name.trim().toLowerCase() === it.name.trim().toLowerCase(),
                      ) ?? fallbackMenuItem;
                    return {
                      menuItemId: matched.id,
                      nameSnapshot: it.variantName ? `${it.name} (${it.variantName})` : it.name,
                      unitPriceSnapshot: it.unitPrice,
                      taxRateSnapshot: 0,
                      quantity: it.quantity,
                      lineTotal: it.totalPrice,
                      kitchenNote: it.specialNotes ?? null,
                      status: 'NEW',
                    };
                  }),
                },
              }
            : {}),
        },
      });

      const aggOrder = await tx.aggregatorOrder.create({
        data: {
          restaurantId: conn.restaurantId,
          branchId: outlet.branchId,
          platformId: conn.platformId,
          outletMappingId: outlet.id,
          posOrderId: posOrder.id,
          externalOrderId: normalized.externalOrderId,
          status: 'PENDING_ACCEPTANCE',
          subtotal: normalized.subtotal,
          discountAmount: normalized.discountAmount,
          taxAmount: normalized.taxAmount,
          packagingCharge: normalized.packagingCharge,
          deliveryCharge: normalized.deliveryCharge,
          commissionAmount: normalized.commissionAmount,
          totalAmount: normalized.totalAmount,
          paymentMethod: normalized.paymentMethod,
          paymentStatus: normalized.paymentStatus,
          customerName: normalized.customerName,
          customerPhone: normalized.customerPhone,
          specialNotes: normalized.specialNotes,
          rawPayload: rawPayload as any,
          items: {
            create: normalized.items.map((it) => ({
              externalItemId: it.externalItemId,
              name: it.name,
              variantName: it.variantName,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              totalPrice: it.totalPrice,
              specialNotes: it.specialNotes,
            })),
          },
        },
      });

      await tx.aggregatorReconciliationRecord.create({
        data: {
          restaurantId: conn.restaurantId,
          aggregatorOrderId: aggOrder.id,
          grossAmount: normalized.totalAmount,
          commissionAmount: normalized.commissionAmount,
          discountAmount: normalized.discountAmount,
          expectedSettlement:
            normalized.totalAmount - normalized.commissionAmount - normalized.discountAmount,
        },
      });

      await tx.aggregatorWebhookEvent.create({
        data: {
          connectionId: conn.id,
          eventType: `ORDER_${providerSlug.toUpperCase()}`,
          externalId: normalized.externalOrderId,
          signatureOk: true,
          processed: true,
          payload: rawPayload as any,
        },
      });

      return { posOrder, aggOrder };
    });

    this.realtime.emitToBranch(outlet.branchId, 'order.created', { id: created.posOrder.id });
    return {
      received: true,
      aggregatorOrderId: created.aggOrder.id,
      posOrderId: created.posOrder.id,
    };
  }
}
