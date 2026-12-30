import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  DeliveryStatusDto,
  DeliveryZoneDto,
  DeliveryZoneUpdateDto,
  SessionUser,
} from '@vetron-pos/types';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { MessagingService } from '../messaging/messaging.service';
import { buildDeliveryTrackingUrl } from '../orders/escpos-receipt';
import { PaymentGatewayService } from '../payments/payment-gateway.service';
import { WebhooksService } from '../webhooks/webhooks.service';

// Forward-only lifecycle; FAILED is reachable from any open state.
const NEXT: Record<DeliveryStatusDto, DeliveryStatusDto[]> = {
  UNASSIGNED: ['ASSIGNED', 'FAILED'],
  ASSIGNED: ['PICKED_UP', 'UNASSIGNED', 'FAILED'],
  PICKED_UP: ['DELIVERED', 'FAILED'],
  DELIVERED: [],
  FAILED: ['UNASSIGNED'],
};

const ORDER_INCLUDE = {
  driver: { select: { id: true, name: true } },
  deliveryZone: { select: { id: true, name: true } },
  payments: { select: { id: true, method: true, amount: true } },
  kots: {
    select: {
      id: true,
      status: true,
      acceptedAt: true,
      readyAt: true,
      servedAt: true,
      station: { select: { name: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
} as const;

@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly webhooks: WebhooksService,
    private readonly messaging: MessagingService,
    @Optional() private readonly gateway?: PaymentGatewayService,
    @Optional() private readonly notifications?: NotificationsService,
  ) { }

  // --- Zones ---------------------------------------------------------------

  listZones(branchId: string) {
    return this.prisma.deliveryZone.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  async createZone(branchId: string, dto: DeliveryZoneDto) {
    await this.assertPincodesFree(branchId, dto.pincodes);
    return this.prisma.deliveryZone.create({ data: { ...dto, branchId } });
  }

  async updateZone(branchId: string, id: string, dto: DeliveryZoneUpdateDto) {
    await this.getZone(branchId, id);
    if (dto.pincodes) await this.assertPincodesFree(branchId, dto.pincodes, id);
    return this.prisma.deliveryZone.update({ where: { id }, data: dto });
  }

  async deleteZone(branchId: string, id: string) {
    await this.getZone(branchId, id);
    // Orders keep their snapshotted fee; the zone link is set null.
    await this.prisma.deliveryZone.delete({ where: { id } });
    return { ok: true };
  }

  private async getZone(branchId: string, id: string) {
    const zone = await this.prisma.deliveryZone.findFirst({
      where: { id, branchId },
    });
    if (!zone) throw new NotFoundException('Delivery zone not found');
    return zone;
  }

  /** A pincode may belong to only one active zone, or quotes would be ambiguous. */
  private async assertPincodesFree(
    branchId: string,
    pincodes: string[],
    exceptId?: string,
  ) {
    const clash = await this.prisma.deliveryZone.findFirst({
      where: {
        branchId,
        isActive: true,
        pincodes: { hasSome: pincodes },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { name: true },
    });
    if (clash)
      throw new BadRequestException(
        `A pincode is already covered by the zone "${clash.name}"`,
      );
  }

  /** Public-safe quote: fee/ETA for a pincode, no zone internals. */
  async quote(branchId: string, pincode: string) {
    const zone = await this.prisma.deliveryZone.findFirst({
      where: { branchId, isActive: true, pincodes: { has: pincode } },
    });
    if (!zone) return { deliverable: false as const };
    return {
      deliverable: true as const,
      zoneName: zone.name,
      fee: Number(zone.fee),
      minOrderAmount: Number(zone.minOrderAmount),
      etaMinutes: zone.etaMinutes,
    };
  }

  // --- Deliveries ----------------------------------------------------------

  private dateKey(d = new Date()): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private dateRange(dateStr?: string): { date: string; start: Date; end: Date } {
    const clean =
      dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
        ? dateStr
        : this.dateKey();
    const [y, m, d] = clean.split('-').map(Number);
    const start = new Date(y, m - 1, d, 0, 0, 0, 0);
    const end = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
    return { date: clean, start, end };
  }

  /** Driver-focused summary: assigned active orders, today's completed deliveries, Cash vs UPI breakdown, and COD handover status. */
  async getDriverSummary(branchId: string, driverId: string) {
    const { date, start, end } = this.dateRange();

    const [branch, driver, activeOrders, completedToday, settlement] =
      await Promise.all([
        this.prisma.branch.findUnique({
          where: { id: branchId },
          select: {
            name: true,
            phone: true,
            googleMapsEnabled: true,
            googleMapsRegion: true,
            upiVpa: true,
            upiPayeeName: true,
            upiPaymentEnabled: true,
            restaurant: { select: { name: true, currency: true } },
          },
        }),
        this.prisma.user.findUnique({
          where: { id: driverId },
          select: { id: true, name: true, phone: true, email: true },
        }),
        this.prisma.order.findMany({
          where: {
            branchId,
            type: 'DELIVERY',
            driverId,
            status: { not: 'CANCELLED' },
            deliveryStatus: { in: ['ASSIGNED', 'PICKED_UP'] },
          },
          include: ORDER_INCLUDE,
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.order.findMany({
          where: {
            branchId,
            type: 'DELIVERY',
            driverId,
            status: { not: 'CANCELLED' },
            deliveryStatus: 'DELIVERED',
            deliveredAt: { gte: start, lt: end },
          },
          include: ORDER_INCLUDE,
          orderBy: { deliveredAt: 'desc' },
        }),
        this.prisma.driverCashSettlement.findUnique({
          where: { branchId_driverId_date: { branchId, driverId, date } },
          include: { collectedBy: { select: { id: true, name: true } } },
        }),
      ]);

    const pendingCodToCollect = activeOrders.reduce((sum, o) => {
      const paid = (o.payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
      return sum + Math.max(0, Number(o.totalAmount) - paid);
    }, 0);

    const cashCollectedToday = completedToday.reduce((sum, o) => {
      const cash = (o.payments ?? [])
        .filter((p) => p.method === 'CASH')
        .reduce((s, p) => s + Number(p.amount), 0);
      return sum + cash;
    }, 0);

    const upiCollectedToday = completedToday.reduce((sum, o) => {
      const upi = (o.payments ?? [])
        .filter((p) => p.method === 'UPI')
        .reduce((s, p) => s + Number(p.amount), 0);
      return sum + upi;
    }, 0);

    const cashRounded = Math.round(cashCollectedToday * 100) / 100;
    const upiRounded = Math.round(upiCollectedToday * 100) / 100;
    const totalRounded = Math.round((cashRounded + upiRounded) * 100) / 100;

    return {
      date,
      branchName: branch?.name ?? '',
      restaurantName: branch?.restaurant?.name ?? '',
      currency: branch?.restaurant?.currency ?? 'INR',
      driverName: driver?.name ?? 'Delivery Driver',
      driverPhone: driver?.phone ?? null,
      driverEmail: driver?.email ?? null,
      activeOrders,
      completedToday,
      deliveredCountToday: completedToday.length,
      pendingCodToCollect: Math.round(pendingCodToCollect * 100) / 100,
      cashCollectedToday: cashRounded,
      upiCollectedToday: upiRounded,
      totalCollectedToday: totalRounded,
      totalCodCashToHandOver: settlement ? 0 : cashRounded,
      cashSettledToday: settlement
        ? {
          id: settlement.id,
          cashAmount: Number(settlement.cashAmount),
          upiAmount: Number(settlement.upiAmount),
          settledAt: settlement.settledAt,
          collectedByName: settlement.collectedBy.name,
          notes: settlement.notes,
        }
        : null,
      googleMapsEnabled: branch?.googleMapsEnabled ?? true,
      googleMapsRegion: branch?.googleMapsRegion ?? null,
      upiEnabled: branch?.upiPaymentEnabled ?? true,
      upiVpa: branch?.upiVpa ?? null,
      upiPayeeName: branch?.upiPayeeName ?? branch?.restaurant?.name ?? null,
    };
  }

  async createDeliveryUpiQr(
    branchId: string,
    orderId: string,
    actor?: Pick<SessionUser, 'id' | 'roleName'>,
  ) {
    const order = await this.getDelivery(branchId, orderId);
    this.assertDriverOwnership(order, actor);
    if (order.status === 'PAID') {
      throw new BadRequestException('Order is already paid');
    }

    const [branch, existingPayments] = await Promise.all([
      this.prisma.branch.findUnique({
        where: { id: branchId },
        select: {
          upiVpa: true,
          upiPayeeName: true,
          upiPaymentEnabled: true,
          restaurant: { select: { name: true, currency: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: { orderId },
        select: { amount: true },
      }),
    ]);
    if (!branch?.upiPaymentEnabled) {
      throw new BadRequestException('UPI payment is disabled in Settings');
    }

    const paidSum = existingPayments.reduce(
      (s, p) => s + Number(p.amount),
      0,
    );
    const remaining = Math.max(
      0,
      Math.round((Number(order.totalAmount) - paidSum) * 100) / 100,
    );
    const payeeName = branch.upiPayeeName || branch.restaurant.name;

    if (this.gateway) {
      return this.gateway.createDeliveryUpiOrder({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: remaining,
        currency: branch.restaurant.currency,
        upiVpa: branch.upiVpa,
        payeeName,
      });
    }

    const vpa = branch.upiVpa || 'merchant@razorpay';
    const upiUri = `upi://pay?pa=${vpa}&pn=${encodeURIComponent(payeeName)}&am=${remaining.toFixed(2)}&cu=${branch.restaurant.currency || 'INR'}&tn=${encodeURIComponent(`Order #${order.orderNumber}`)}&tr=${order.id}`;
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      amount: remaining,
      upiUri,
      upiVpa: branch.upiVpa,
      payeeName,
      razorpayEnabled: false,
      isTestMode: false,
    };
  }

  async emailDriverSummary(
    branchId: string,
    driverId: string,
    toEmail: string,
  ) {
    const cleanEmail = (toEmail ?? '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new BadRequestException('Enter a valid recipient email address');
    }

    const [driver, summary] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: driverId },
        select: { name: true },
      }),
      this.getDriverSummary(branchId, driverId),
    ]);

    const driverName = driver?.name ?? 'Delivery Driver';
    const subject = `End of Duty Report (${summary.date}) — ${driverName} · ${summary.branchName}`;
    const lines = summary.completedToday.map((o) => {
      const cash = (o.payments ?? [])
        .filter((p) => p.method === 'CASH')
        .reduce((s, p) => s + Number(p.amount), 0);
      const upi = (o.payments ?? [])
        .filter((p) => p.method === 'UPI')
        .reduce((s, p) => s + Number(p.amount), 0);
      const mode = cash > 0 && upi > 0 ? 'CASH + UPI' : upi > 0 ? 'UPI' : cash > 0 ? 'CASH' : 'PREPAID';
      return `#${o.orderNumber} | ${o.guestName ?? 'Guest'} | ${mode} | ${summary.currency} ${Number(o.totalAmount).toFixed(2)}`;
    });

    const text = [
      `${summary.restaurantName} (${summary.branchName})`,
      `End of Duty Delivery Collection Report — ${summary.date}`,
      `Driver: ${driverName}`,
      ``,
      `Delivered Orders: ${summary.deliveredCountToday}`,
      `Cash Collected: ${summary.currency} ${summary.cashCollectedToday.toFixed(2)}`,
      `UPI Collected: ${summary.currency} ${summary.upiCollectedToday.toFixed(2)}`,
      `Total Collection: ${summary.currency} ${summary.totalCollectedToday.toFixed(2)}`,
      summary.cashSettledToday
        ? `Cash Status: Settled (${summary.cashSettledToday.collectedByName})`
        : `Cash to Hand Over: ${summary.currency} ${summary.cashCollectedToday.toFixed(2)}`,
      ``,
      `Orders:`,
      ...(lines.length > 0 ? lines : ['No deliveries completed today.']),
    ].join('\n');

    await this.messaging.sendEmail(branchId, {
      to: cleanEmail,
      subject,
      text,
    });
    return { ok: true };
  }

  async getBranchDriverCollections(branchId: string, dateStr?: string) {
    const { date, start, end } = this.dateRange(dateStr);

    const [drivers, deliveredOrders, settlements] = await Promise.all([
      this.listDrivers(branchId),
      this.prisma.order.findMany({
        where: {
          branchId,
          type: 'DELIVERY',
          status: { not: 'CANCELLED' },
          deliveryStatus: 'DELIVERED',
          deliveredAt: { gte: start, lt: end },
          driverId: { not: null },
        },
        include: ORDER_INCLUDE,
        orderBy: { deliveredAt: 'desc' },
      }),
      this.prisma.driverCashSettlement.findMany({
        where: { branchId, date },
        include: {
          driver: { select: { id: true, name: true } },
          collectedBy: { select: { id: true, name: true } },
        },
      }),
    ]);

    const settlementByDriver = new Map(
      settlements.map((s) => [s.driverId, s]),
    );
    const driverMap = new Map<
      string,
      { id: string; name: string; orders: typeof deliveredOrders }
    >();

    for (const d of drivers) {
      driverMap.set(d.id, { id: d.id, name: d.name, orders: [] });
    }
    for (const o of deliveredOrders) {
      if (!o.driverId) continue;
      if (!driverMap.has(o.driverId)) {
        driverMap.set(o.driverId, {
          id: o.driverId,
          name: o.driver?.name ?? 'Driver',
          orders: [],
        });
      }
      driverMap.get(o.driverId)!.orders.push(o);
    }

    const rows = Array.from(driverMap.values()).map((entry) => {
      const cashCollected = entry.orders.reduce((sum, o) => {
        const cash = (o.payments ?? [])
          .filter((p) => p.method === 'CASH')
          .reduce((s, p) => s + Number(p.amount), 0);
        return sum + cash;
      }, 0);
      const upiCollected = entry.orders.reduce((sum, o) => {
        const upi = (o.payments ?? [])
          .filter((p) => p.method === 'UPI')
          .reduce((s, p) => s + Number(p.amount), 0);
        return sum + upi;
      }, 0);
      const cashRounded = Math.round(cashCollected * 100) / 100;
      const upiRounded = Math.round(upiCollected * 100) / 100;
      const settlement = settlementByDriver.get(entry.id);

      return {
        driverId: entry.id,
        driverName: entry.name,
        deliveredCount: entry.orders.length,
        cashCollected: cashRounded,
        upiCollected: upiRounded,
        totalCollected: Math.round((cashRounded + upiRounded) * 100) / 100,
        orders: entry.orders,
        settlement: settlement
          ? {
            id: settlement.id,
            cashAmount: Number(settlement.cashAmount),
            upiAmount: Number(settlement.upiAmount),
            settledAt: settlement.settledAt,
            collectedByName: settlement.collectedBy.name,
            notes: settlement.notes,
          }
          : null,
      };
    });

    return { date, drivers: rows };
  }

  async settleDriverCash(
    branchId: string,
    driverId: string,
    dateStr: string | undefined,
    collectedById: string,
    notes?: string,
  ) {
    const { date } = this.dateRange(dateStr);
    const existing = await this.prisma.driverCashSettlement.findUnique({
      where: { branchId_driverId_date: { branchId, driverId, date } },
    });
    if (existing) {
      throw new BadRequestException(
        'Cash for this driver on this date is already settled',
      );
    }

    const collections = await this.getBranchDriverCollections(branchId, date);
    const row = collections.drivers.find((d) => d.driverId === driverId);
    if (!row) {
      throw new NotFoundException('Driver not found for this branch');
    }

    return this.prisma.driverCashSettlement.create({
      data: {
        branchId,
        driverId,
        collectedById,
        date,
        cashAmount: row.cashCollected,
        upiAmount: row.upiCollected,
        notes: notes?.trim() || null,
      },
      include: {
        collectedBy: { select: { id: true, name: true } },
      },
    });
  }

  /** Active deliveries, or history (DELIVERED/FAILED) when history=true. */
  list(branchId: string, history = false) {
    return this.prisma.order.findMany({
      where: {
        branchId,
        type: 'DELIVERY',
        status: { not: 'CANCELLED' },
        deliveryStatus: history
          ? { in: ['DELIVERED', 'FAILED'] }
          : { in: ['UNASSIGNED', 'ASSIGNED', 'PICKED_UP'] },
      },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: history ? 'desc' : 'asc' },
      take: 200,
    });
  }

  /** Staff who can be assigned: active users with access to this branch. */
  listDrivers(branchId: string) {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        branches: { some: { branchId } },
        role: { name: 'DELIVERY_STAFF' },
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  private assertDriverOwnership(
    order: { driverId: string | null },
    actor?: Pick<SessionUser, 'id' | 'roleName'>,
  ) {
    if (
      actor?.roleName === 'DELIVERY_STAFF' &&
      order.driverId &&
      order.driverId !== actor.id
    ) {
      throw new ForbiddenException(
        'Only the assigned driver can update this delivery',
      );
    }
  }

  async assignDriver(
    branchId: string,
    orderId: string,
    driverId: string,
    actor?: Pick<SessionUser, 'id' | 'roleName'>,
  ) {
    const order = await this.getDelivery(branchId, orderId);
    this.assertDriverOwnership(order, actor);
    if (!['UNASSIGNED', 'ASSIGNED'].includes(order.deliveryStatus ?? ''))
      throw new BadRequestException(
        'This delivery can no longer be reassigned',
      );
    const driver = await this.prisma.user.findFirst({
      where: { id: driverId, isActive: true, branches: { some: { branchId } } },
      select: { id: true },
    });
    if (!driver)
      throw new BadRequestException('Driver not found for this branch');
    const updated = await this.save(branchId, orderId, {
      driverId,
      deliveryStatus: 'ASSIGNED',
    });

    void this.notifications
      ?.notifyUser(driverId, branchId, {
        type: 'delivery.assigned',
        title: `New delivery assigned: #${updated.orderNumber}`,
        body: `${updated.guestName ?? 'Customer'}${updated.deliveryAddress ? ` · ${updated.deliveryAddress}` : ''}`,
        entity: 'Order',
        entityId: orderId,
      })
      .catch((err) => {
        this.logger.warn(`Failed to notify driver ${driverId}: ${String(err)}`);
      });

    return updated;
  }

  async setStatus(
    branchId: string,
    orderId: string,
    status: DeliveryStatusDto,
    actor?: Pick<SessionUser, 'id' | 'roleName'>,
    collectOption?: boolean | 'CASH' | 'UPI',
  ) {
    const order = await this.getDelivery(branchId, orderId);
    this.assertDriverOwnership(order, actor);
    const current: DeliveryStatusDto = order.deliveryStatus ?? 'UNASSIGNED';
    if (!NEXT[current].includes(status))
      throw new BadRequestException(`Cannot move from ${current} to ${status}`);
    if (status === 'PICKED_UP' && !order.driverId)
      throw new BadRequestException('Assign a driver first');

    const collectMethod: 'CASH' | 'UPI' | undefined =
      collectOption === 'UPI'
        ? 'UPI'
        : collectOption === 'CASH' || collectOption === true
          ? 'CASH'
          : undefined;

    let updated: any;
    if (status === 'DELIVERED' && collectMethod && order.status !== 'PAID') {
      if (typeof this.prisma.$transaction === 'function') {
        updated = await this.prisma.$transaction(async (tx) => {
          const existingPayments = await tx.payment.findMany({
            where: { orderId },
            select: { amount: true },
          });
          const paidSum = existingPayments.reduce(
            (s, p) => s + Number(p.amount),
            0,
          );
          const remaining = Math.max(
            0,
            Math.round((Number(order.totalAmount) - paidSum) * 100) / 100,
          );
          if (remaining > 0) {
            await tx.payment.create({
              data: {
                orderId,
                method: collectMethod,
                amount: remaining,
                createdById: actor?.id ?? null,
              },
            });
          }
          return tx.order.update({
            where: { id: orderId },
            data: {
              deliveryStatus: 'DELIVERED',
              deliveredAt: new Date(),
              status: 'PAID',
            },
            include: ORDER_INCLUDE,
          });
        });
        this.realtime.emitToBranch(branchId, 'order.updated', { id: orderId });
        void this.webhooks.emitForBranch(branchId, 'delivery.updated', {
          orderId,
          orderNumber: updated.orderNumber,
          status: updated.deliveryStatus,
          driver: updated.driver?.name ?? null,
          address: updated.deliveryAddress,
        });
      } else {
        updated = await this.save(branchId, orderId, {
          deliveryStatus: 'DELIVERED',
          deliveredAt: new Date(),
          status: 'PAID',
        });
      }
    } else {
      updated = await this.save(branchId, orderId, {
        deliveryStatus: status,
        ...(status === 'UNASSIGNED' ? { driverId: null } : {}),
        ...(status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
      });
    }

    if (status === 'PICKED_UP' || status === 'DELIVERED') {
      void this.notifyDeliveryProgress(branchId, updated, status);
    }

    return updated;
  }

  private async notifyDeliveryProgress(
    branchId: string,
    order: {
      id: string;
      orderNumber: string;
      type: string;
      guestName?: string | null;
      deliveryPhone?: string | null;
      driver?: { name: string } | null;
    },
    status: DeliveryStatusDto,
  ) {
    const phone = order.deliveryPhone;
    if (!phone) return;
    try {
      const msgStatus = await this.messaging.getStatus(branchId);
      if (!msgStatus.whatsappEnabled && !msgStatus.smsEnabled) return;
      const trackUrl = buildDeliveryTrackingUrl(order.id, order.type);
      const statusText =
        status === 'PICKED_UP'
          ? `Your order #${order.orderNumber} is out for delivery${order.driver?.name ? ` with ${order.driver.name}` : ''}.`
          : `Your order #${order.orderNumber} has been delivered. Enjoy your meal!`;
      const message = [
        order.guestName ? `Hi ${order.guestName},` : 'Hello,',
        statusText,
        trackUrl ? `Track here: ${trackUrl}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      if (msgStatus.whatsappEnabled) {
        await this.messaging.sendWhatsApp(branchId, { to: phone, message }).catch((err) =>
          this.logger.warn(`Delivery WhatsApp notify failed: ${err instanceof Error ? err.message : String(err)}`),
        );
      }
      if (msgStatus.smsEnabled) {
        await this.messaging.sendSms(branchId, { to: phone, message }).catch((err) =>
          this.logger.warn(`Delivery SMS notify failed: ${err instanceof Error ? err.message : String(err)}`),
        );
      }
    } catch (err) {
      this.logger.warn(
        `Delivery notification skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async getDelivery(branchId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId, type: 'DELIVERY' },
    });
    if (!order) throw new NotFoundException('Delivery order not found');
    return order;
  }

  private async save(
    branchId: string,
    orderId: string,
    data: Record<string, unknown>,
  ) {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data,
      include: ORDER_INCLUDE,
    });
    this.realtime.emitToBranch(branchId, 'order.updated', { id: orderId });
    void this.webhooks.emitForBranch(branchId, 'delivery.updated', {
      orderId,
      orderNumber: updated.orderNumber,
      status: updated.deliveryStatus,
      driver: updated.driver?.name ?? null,
      address: updated.deliveryAddress,
    });
    return updated;
  }
}
