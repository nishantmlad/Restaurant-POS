import { BadRequestException } from '@nestjs/common';
import { OrdersService } from './orders.service';

describe('OrdersService delivery billing validation', () => {
  const makeService = (orderOverride: Record<string, unknown> = {}) => {
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          branchId: 'branch-1',
          type: 'DELIVERY',
          status: 'OPEN',
          acceptance: 'ACCEPTED',
          customerId: null,
          customer: null,
          guestName: null,
          deliveryPhone: null,
          items: [],
          payments: [],
          ...orderOverride,
        }),
      },
      branch: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'branch-1',
          restaurant: { loyaltyPointValue: 1, loyaltyEarnPerCurrency: 10 },
        }),
      },
      customer: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const service = new OrdersService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    return { service, prisma };
  };

  it('rejects checkout for DELIVERY orders missing both name and phone', async () => {
    const { service } = makeService();
    await expect(
      service.checkout('branch-1', 'order-1', 'user-1', {
        payments: [{ method: 'CASH', amount: 100 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects checkout for DELIVERY orders with name only and no phone', async () => {
    const { service } = makeService({ guestName: 'Riya' });
    await expect(
      service.checkout('branch-1', 'order-1', 'user-1', {
        payments: [{ method: 'CASH', amount: 100 }],
      }),
    ).rejects.toThrow(
      'Customer name and phone number are required for delivery orders at billing time',
    );
  });

  it('rejects checkout for DELIVERY orders with short invalid phone', async () => {
    const { service } = makeService();
    await expect(
      service.checkout('branch-1', 'order-1', 'user-1', {
        guestName: 'Riya',
        deliveryPhone: '123',
        payments: [{ method: 'CASH', amount: 100 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
