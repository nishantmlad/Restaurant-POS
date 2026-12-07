/* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-member-access */
import { BadRequestException } from '@nestjs/common';
import { DeliveryService } from './delivery.service';

function setup(order: Record<string, unknown> | null, zoneClash = false) {
  const prisma = {
    order: {
      findFirst: jest.fn().mockResolvedValue(order),
      update: jest
        .fn()
        .mockImplementation(({ data }) => ({ ...order, ...data })),
    },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 'd1' }) },
    deliveryZone: {
      findFirst: jest
        .fn()
        .mockResolvedValue(zoneClash ? { name: 'Central' } : null),
      create: jest.fn().mockResolvedValue({ id: 'z1' }),
    },
  };
  const realtime = { emitToBranch: jest.fn() };
  const webhooks = { emitForBranch: jest.fn() };
  const svc = new DeliveryService(
    prisma as never,
    realtime as never,
    webhooks as never,
  );
  return { svc, prisma, realtime };
}

describe('DeliveryService', () => {
  it('assigning a driver moves UNASSIGNED to ASSIGNED', async () => {
    const { svc, prisma, realtime } = setup({
      id: 'o1',
      deliveryStatus: 'UNASSIGNED',
    });
    await svc.assignDriver('b1', 'o1', 'd1');
    expect(prisma.order.update.mock.calls[0][0].data).toEqual({
      driverId: 'd1',
      deliveryStatus: 'ASSIGNED',
    });
    expect(realtime.emitToBranch).toHaveBeenCalledWith('b1', 'order.updated', {
      id: 'o1',
    });
  });

  it('refuses to reassign once picked up', async () => {
    const { svc } = setup({ id: 'o1', deliveryStatus: 'PICKED_UP' });
    await expect(svc.assignDriver('b1', 'o1', 'd1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('cannot pick up without a driver', async () => {
    const { svc } = setup({
      id: 'o1',
      deliveryStatus: 'ASSIGNED',
      driverId: null,
    });
    await expect(svc.setStatus('b1', 'o1', 'PICKED_UP')).rejects.toThrow(
      'Assign a driver first',
    );
  });

  it('cannot skip straight from UNASSIGNED to DELIVERED', async () => {
    const { svc } = setup({ id: 'o1', deliveryStatus: 'UNASSIGNED' });
    await expect(svc.setStatus('b1', 'o1', 'DELIVERED')).rejects.toThrow(
      /Cannot move/,
    );
  });

  it('stamps deliveredAt when delivered', async () => {
    const { svc, prisma } = setup({
      id: 'o1',
      deliveryStatus: 'PICKED_UP',
      driverId: 'd1',
    });
    await svc.setStatus('b1', 'o1', 'DELIVERED');
    expect(
      prisma.order.update.mock.calls[0][0].data.deliveredAt,
    ).toBeInstanceOf(Date);
  });

  it('rejects a pincode already covered by another active zone', async () => {
    const { svc } = setup(null, true);
    await expect(
      svc.createZone('b1', {
        name: 'N',
        fee: 10,
        minOrderAmount: 0,
        etaMinutes: 30,
        pincodes: ['700001'],
        isActive: true,
      }),
    ).rejects.toThrow(/already covered/);
  });

  it('prevents another DELIVERY_STAFF from picking up or reassigning an order assigned to a different driver', async () => {
    const { svc } = setup({
      id: 'o1',
      deliveryStatus: 'ASSIGNED',
      driverId: 'ketan',
    });
    await expect(
      svc.setStatus('b1', 'o1', 'PICKED_UP', {
        id: 'ashish',
        roleName: 'DELIVERY_STAFF',
      }),
    ).rejects.toThrow(/Only the assigned driver/);
    await expect(
      svc.assignDriver('b1', 'o1', 'ashish', {
        id: 'ashish',
        roleName: 'DELIVERY_STAFF',
      }),
    ).rejects.toThrow(/Only the assigned driver/);
  });

  it('collects cash and marks order PAID when collectCash=true on DELIVERED', async () => {
    const { svc, prisma } = setup({
      id: 'o1',
      status: 'OPEN',
      totalAmount: 420,
      deliveryStatus: 'PICKED_UP',
      driverId: 'ketan',
    });
    const txPaymentCreate = jest.fn().mockResolvedValue({ id: 'pay-1' });
    const txOrderUpdate = jest.fn().mockResolvedValue({
      id: 'o1',
      orderNumber: 'ORD-1',
      type: 'DELIVERY',
      status: 'PAID',
      deliveryStatus: 'DELIVERED',
      driver: { id: 'ketan', name: 'Ketan' },
      deliveryAddress: '101 Ring Road',
      deliveryPhone: '9876543210',
    });
    prisma.$transaction = jest.fn(async (cb: any) =>
      cb({
        payment: {
          findMany: jest.fn().mockResolvedValue([]),
          create: txPaymentCreate,
        },
        order: { update: txOrderUpdate },
      }),
    );

    await svc.setStatus(
      'b1',
      'o1',
      'DELIVERED',
      { id: 'ketan', roleName: 'DELIVERY_STAFF' },
      true,
    );
    expect(txPaymentCreate).toHaveBeenCalledWith({
      data: {
        orderId: 'o1',
        method: 'CASH',
        amount: 420,
        createdById: 'ketan',
      },
    });
    expect(txOrderUpdate.mock.calls[0][0].data.status).toBe('PAID');
    expect(txOrderUpdate.mock.calls[0][0].data.deliveryStatus).toBe('DELIVERED');
  });
});
