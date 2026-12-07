import { BadRequestException } from '@nestjs/common';
import { MessagingService } from './messaging.service';

describe('MessagingService', () => {
  const makeService = (initialConfig: unknown = null) => {
    let stored = initialConfig;
    const prisma = {
      $executeRawUnsafe: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn().mockImplementation(async () => [
        { name: 'Main Branch', messagingConfig: stored },
      ]),
      $executeRaw: jest.fn().mockImplementation(async (_strings: unknown, json: string) => {
        stored = JSON.parse(json);
        return 1;
      }),
    } as any;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as any;
    const envEmail = {
      isConfigured: jest.fn().mockReturnValue(false),
      send: jest.fn(),
    } as any;
    return {
      service: new MessagingService(prisma, audit, envEmail),
      prisma,
      audit,
    };
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('masks secrets and preserves existing secrets on masked update', async () => {
    const { service } = makeService({
      configured: true,
      whatsapp: {
        enabled: true,
        provider: 'META_CLOUD',
        phoneNumberId: '123456',
        accessToken: 'secret-token-9876',
        accountSid: '',
        fromNumber: '',
        apiUrl: '',
      },
      sms: {
        enabled: true,
        provider: 'TWILIO',
        accountSid: 'AC123',
        authToken: 'twilio-secret-4321',
        fromNumber: '+14155550100',
        apiUrl: '',
        templateId: '',
      },
      email: {
        enabled: true,
        smtpHost: 'smtp.example.com',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: 'user@example.com',
        smtpPass: 'smtp-pass-5555',
        fromEmail: 'POS <user@example.com>',
      },
    });

    const masked = await service.getMaskedConfig('br-1');
    expect(masked.whatsapp.hasAccessToken).toBe(true);
    expect(masked.whatsapp.accessTokenMasked).toBe('••••••••9876');
    expect(masked.sms.authTokenMasked).toBe('••••••••4321');
    expect(masked.email.smtpPassMasked).toBe('••••••••5555');

    // Sending masked values back should keep the real secrets intact
    await service.updateConfig('br-1', 'usr-1', {
      whatsapp: {
        enabled: true,
        provider: 'META_CLOUD',
        phoneNumberId: '654321',
        accessToken: '••••••••9876',
      },
    });
    const row = await service.getBranchRow('br-1');
    expect(row.config.whatsapp.phoneNumberId).toBe('654321');
    expect(row.config.whatsapp.accessToken).toBe('secret-token-9876');
  });

  it('blocks sending when WhatsApp, SMS, or Email toggles are OFF', async () => {
    const { service } = makeService({
      configured: true,
      whatsapp: { enabled: false },
      sms: { enabled: false },
      email: { enabled: false },
    });

    await expect(
      service.sendWhatsApp('br-1', { to: '919876543210', message: 'hi' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.sendSms('br-1', { to: '919876543210', message: 'hi' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.sendEmail('br-1', { to: 'a@b.com', subject: 'hi', text: 'hi' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('sends WhatsApp (META_CLOUD) and SMS (CUSTOM_HTTP) when toggled ON', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: true, text: async () => '{}' } as any);

    const { service } = makeService({
      configured: true,
      whatsapp: {
        enabled: true,
        provider: 'META_CLOUD',
        phoneNumberId: '998877',
        accessToken: 'wa-token',
      },
      sms: {
        enabled: true,
        provider: 'CUSTOM_HTTP',
        apiUrl: 'https://sms.example.com/send',
        authToken: 'sms-bearer',
        fromNumber: 'RESTRO',
      },
    });

    await service.sendWhatsApp('br-1', {
      to: '+91 98765 43210',
      message: 'Order #101 confirmed',
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://graph.facebook.com/v20.0/998877/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer wa-token',
        }),
      }),
    );

    await service.sendSms('br-1', {
      to: '+91 98765 43210',
      message: 'Order #101 out for delivery',
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://sms.example.com/send',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer sms-bearer',
        }),
      }),
    );
  });

  it('logs WhatsApp and SMS in Dev Sandbox mode without calling external APIs', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const { service } = makeService({
      configured: true,
      whatsapp: { enabled: true, provider: 'DEV_SANDBOX' },
      sms: { enabled: true, provider: 'DEV_SANDBOX' },
    });

    await service.sendWhatsApp('br-1', {
      to: '+91 98765 43210',
      message: 'Sandbox WhatsApp test',
    });
    await service.sendSms('br-1', {
      to: '+91 98765 43210',
      message: 'Sandbox SMS test',
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    const logs = service.getDevLogs('br-1');
    expect(logs).toHaveLength(2);
    expect(logs[0].channel).toBe('SMS');
    expect(logs[1].channel).toBe('WHATSAPP');
  });
});
