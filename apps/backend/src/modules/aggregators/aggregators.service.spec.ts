import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { decryptSecrets, encryptSecrets, maskSecret } from './aggregator-crypto';
import { SwiggyAdapter } from './adapters/swiggy.adapter';
import { UrbanPiperAdapter } from './adapters/urbanpiper.adapter';
import { ZomatoAdapter } from './adapters/zomato.adapter';
import { AggregatorsService } from './aggregators.service';

describe('Aggregator Crypto & Adapters', () => {
  it('encrypts, decrypts, and masks secrets', () => {
    const encrypted = encryptSecrets({ apiKey: 'sk_test_12345678', webhookSecret: 'whsec_abcdef' });
    expect(encrypted).not.toContain('sk_test_12345678');
    const decrypted = decryptSecrets(encrypted);
    expect(decrypted.apiKey).toBe('sk_test_12345678');
    expect(maskSecret(decrypted.apiKey)).toBe('••••••••5678');
  });

  it('returns awaitingPartnerApproval when credentials are missing', async () => {
    const swiggy = new SwiggyAdapter();
    const res = await swiggy.testConnection({
      connectionId: 'c1',
      platformCode: 'SWIGGY',
      providerCode: 'SWIGGY_DIRECT',
      environment: 'SANDBOX',
      secrets: {},
    });
    expect(res.ok).toBe(false);
    expect(res.awaitingPartnerApproval).toBe(true);
  });

  it('normalizes Swiggy, Zomato, and UrbanPiper order payloads', () => {
    const swiggy = new SwiggyAdapter().receiveOrder({
      orderId: 'SWG-101',
      items: [{ name: 'Paneer Tikka', quantity: 2, unitPrice: 250 }],
      totalAmount: 500,
    });
    expect(swiggy.externalOrderId).toBe('SWG-101');
    expect(swiggy.items[0].totalPrice).toBe(500);

    const zomato = new ZomatoAdapter().receiveOrder({
      orderId: 'ZOM-202',
      items: [{ name: 'Dal Makhani', quantity: 1, unitPrice: 260 }],
    });
    expect(zomato.externalOrderId).toBe('ZOM-202');
    expect(zomato.totalAmount).toBe(260);

    const up = new UrbanPiperAdapter().receiveOrder({
      order: {
        details: { id: 'UP-303', order_total: 320 },
        items: [{ title: 'Naan', quantity: 4, price: 80 }],
      },
    });
    expect(up.externalOrderId).toBe('UP-303');
    expect(up.totalAmount).toBe(320);
  });
});

describe('AggregatorsService', () => {
  const makeService = (overrides: Record<string, any> = {}) => {
    const prisma: any = {
      aggregatorPlatform: { upsert: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
      aggregatorProvider: { upsert: jest.fn(), findUnique: jest.fn() },
      aggregatorConnection: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({
          id: 'conn-1',
          restaurantId: 'rest-1',
          isEnabled: true,
          status: 'CONFIGURED',
          platform: { code: 'SWIGGY', name: 'Swiggy' },
          provider: { code: 'SWIGGY_DIRECT', name: 'Swiggy Direct API' },
          credentials: { encryptedPayload: encryptSecrets({ webhookSecret: 'sec_123' }) },
          outletMappings: [],
        }),
      },
      aggregatorAuditLog: { create: jest.fn() },
      aggregatorIdempotencyKey: { findUnique: jest.fn().mockResolvedValue(null) },
      ...overrides,
    };
    const realtime: any = { emitToBranch: jest.fn() };
    return { service: new AggregatorsService(prisma, realtime), prisma, realtime };
  };

  it('enforces tenant isolation when accessing a connection', async () => {
    const { service } = makeService();
    await expect(service.setEnabled('other-rest', 'u1', 'conn-1', true)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects webhooks with invalid or missing signatures', async () => {
    const { service } = makeService({
      aggregatorConnection: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'conn-1',
          restaurantId: 'rest-1',
          isEnabled: true,
          platform: { code: 'SWIGGY', name: 'Swiggy' },
          provider: { code: 'SWIGGY_DIRECT', name: 'Swiggy Direct API' },
          credentials: { encryptedPayload: encryptSecrets({ webhookSecret: 'sec_123' }) },
          outletMappings: [{ id: 'om-1', branchId: 'b1', externalOutletId: 'ext-1' }],
        }),
      },
    });
    await expect(
      service.handleWebhook('swiggy', 'tok-1', { orderId: 'SWG-1' }, undefined),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.handleWebhook('swiggy', 'tok-1', { orderId: 'SWG-1' }, 'bad-sig'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('deduplicates duplicate webhook orders via idempotency key', async () => {
    const payload = { orderId: 'SWG-999', items: [] };
    const sig = createHmac('sha256', 'sec_123').update(JSON.stringify(payload)).digest('hex');
    const { service } = makeService({
      aggregatorConnection: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'conn-1',
          restaurantId: 'rest-1',
          isEnabled: true,
          platform: { code: 'SWIGGY', name: 'Swiggy' },
          provider: { code: 'SWIGGY_DIRECT', name: 'Swiggy Direct API' },
          credentials: { encryptedPayload: encryptSecrets({ webhookSecret: 'sec_123' }) },
          outletMappings: [{ id: 'om-1', branchId: 'b1', externalOutletId: 'ext-1' }],
        }),
      },
      aggregatorIdempotencyKey: { findUnique: jest.fn().mockResolvedValue({ id: 'k1' }) },
    });
    const res = await service.handleWebhook('swiggy', 'tok-1', payload, sig);
    expect(res).toEqual({ received: true, duplicate: true, externalOrderId: 'SWG-999' });
  });
});
