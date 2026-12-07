import { NotFoundException } from '@nestjs/common';
import { resolveDeliveryTrackingStage } from '@nodedr-restaurant/types';
import { PublicMenuService } from './public-menu.service';

describe('Delivery order tracking stages & public lookup', () => {
  it('resolves all delivery lifecycle stages in order', () => {
    expect(
      resolveDeliveryTrackingStage({
        status: 'OPEN',
        acceptance: 'PENDING',
        deliveryStatus: 'UNASSIGNED',
        kotStatuses: [],
      }),
    ).toBe('PLACED');

    expect(
      resolveDeliveryTrackingStage({
        status: 'OPEN',
        acceptance: 'ACCEPTED',
        deliveryStatus: 'UNASSIGNED',
        kotStatuses: ['NEW'],
      }),
    ).toBe('ACCEPTED');

    expect(
      resolveDeliveryTrackingStage({
        status: 'OPEN',
        acceptance: 'NOT_REQUIRED',
        deliveryStatus: 'ASSIGNED',
        kotStatuses: ['PREPARING'],
      }),
    ).toBe('PREPARING');

    expect(
      resolveDeliveryTrackingStage({
        status: 'OPEN',
        acceptance: 'NOT_REQUIRED',
        deliveryStatus: 'ASSIGNED',
        kotStatuses: ['READY'],
      }),
    ).toBe('READY');

    expect(
      resolveDeliveryTrackingStage({
        status: 'PAID',
        acceptance: 'NOT_REQUIRED',
        deliveryStatus: 'PICKED_UP',
        kotStatuses: ['SERVED'],
      }),
    ).toBe('PICKED_UP');

    expect(
      resolveDeliveryTrackingStage({
        status: 'PAID',
        acceptance: 'NOT_REQUIRED',
        deliveryStatus: 'DELIVERED',
        kotStatuses: ['SERVED'],
      }),
    ).toBe('DELIVERED');
  });

  it('lookupDeliveryTracking matches orderNumber suffix + phone and strips sensitive fields', async () => {
    const prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ord_cuid_1234567890',
            branchId: 'branch-1',
            orderNumber: 'ORD-20261202-0001',
            dailyToken: 1,
            type: 'DELIVERY',
            status: 'OPEN',
            acceptance: 'ACCEPTED',
            deliveryStatus: 'ASSIGNED',
            deliveryPhone: '+91 9876543210',
            deliveryAddress: 'Secret Street 42',
            deliveryEtaAt: new Date('2026-12-02T13:00:00Z'),
            deliveredAt: null,
            scheduledFor: null,
            createdAt: new Date('2026-12-02T12:15:00Z'),
            guestName: 'Riya Patel',
            cancelReason: null,
            customer: { name: 'Riya Patel', phone: '9876543210' },
            driver: { name: 'Amit' },
            deliveryZone: { name: 'Vesu' },
            branch: {
              name: 'Vesu Branch',
              restaurant: { name: 'G nine', logoUrl: null },
            },
            kots: [
              {
                status: 'PREPARING',
                acceptedAt: new Date('2026-12-02T12:16:00Z'),
                readyAt: null,
                servedAt: null,
              },
            ],
            items: [
              {
                nameSnapshot: 'Subz Hyderabadi Biryani',
                quantity: 1,
                modifiers: [{ nameSnapshot: 'Full' }],
              },
            ],
          },
        ]),
      },
    };

    const svc = new PublicMenuService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const tracked = await svc.lookupDeliveryTracking('0001', '9876543210');
    expect(tracked.stage).toBe('PREPARING');
    expect(tracked.driverName).toBe('Amit');
    expect(tracked.customerFirstName).toBe('Riya');
    expect(JSON.stringify(tracked)).not.toContain('Secret Street 42');
    expect(JSON.stringify(tracked)).not.toContain('9876543210');

    await expect(
      svc.lookupDeliveryTracking('0001', '0000000000'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
