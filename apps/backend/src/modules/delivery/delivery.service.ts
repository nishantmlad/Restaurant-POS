import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  DeliveryStatusDto,
  DeliveryZoneDto,
  DeliveryZoneUpdateDto,
  SessionUser,
} from '@nodedr-restaurant/types';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { MessagingService } from '../messaging/messaging.service';
import { buildDeliveryTrackingUrl } from '../orders/escpos-receipt';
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
  ) {}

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
    return this.save(branchId, orderId, {
      driverId,
      deliveryStatus: 'ASSIGNED',
    });
  }

  async setStatus(
    branchId: string,
    orderId: string,
    status: DeliveryStatusDto,
    actor?: Pick<SessionUser, 'id' | 'roleName'>,
    collectCash?: boolean,
  ) {
    const order = await this.getDelivery(branchId, orderId);
    this.assertDriverOwnership(order, actor);
    const current: DeliveryStatusDto = order.deliveryStatus ?? 'UNASSIGNED';
    if (!NEXT[current].includes(status))
      throw new BadRequestException(`Cannot move from ${current} to ${status}`);
    if (status === 'PICKED_UP' && !order.driverId)
      throw new BadRequestException('Assign a driver first');

    let updated: any;
    if (status === 'DELIVERED' && collectCash && order.status !== 'PAID') {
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
                method: 'CASH',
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
