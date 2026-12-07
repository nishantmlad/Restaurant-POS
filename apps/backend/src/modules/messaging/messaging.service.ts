import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import type {
  DevMessageLog,
  EmailProvider,
  MaskedMessagingSettings,
  MessagingSettingsDto,
  MessagingStatus,
  SmsProvider,
  WhatsAppProvider,
} from '@nodedr-restaurant/types';
import {
  createTestAccount,
  createTransport,
  getTestMessageUrl,
  type Transporter,
} from 'nodemailer';
import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';

export interface StoredMessagingConfig {
  whatsapp: {
    enabled: boolean;
    provider: WhatsAppProvider;
    phoneNumberId: string;
    accessToken: string;
    accountSid: string;
    fromNumber: string;
    apiUrl: string;
  };
  sms: {
    enabled: boolean;
    provider: SmsProvider;
    accountSid: string;
    authToken: string;
    fromNumber: string;
    apiUrl: string;
    templateId: string;
  };
  email: {
    enabled: boolean;
    provider: EmailProvider;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    smtpPass: string;
    fromEmail: string;
  };
  configured?: boolean;
}

const DEFAULT_CONFIG: StoredMessagingConfig = {
  whatsapp: {
    enabled: false,
    provider: 'META_CLOUD',
    phoneNumberId: '',
    accessToken: '',
    accountSid: '',
    fromNumber: '',
    apiUrl: '',
  },
  sms: {
    enabled: false,
    provider: 'TWILIO',
    accountSid: '',
    authToken: '',
    fromNumber: '',
    apiUrl: '',
    templateId: '',
  },
  email: {
    enabled: false,
    provider: 'SMTP',
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    fromEmail: '',
  },
};

function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 4) return '••••••••';
  return `••••••••${value.slice(-4)}`;
}

function isMaskedValue(value: string | null | undefined): boolean {
  return !!value && value.includes('••••');
}

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

@Injectable()
export class MessagingService implements OnModuleInit {
  private readonly logger = new Logger(MessagingService.name);
  private columnEnsured = false;
  private readonly devLogs = new Map<string, DevMessageLog[]>();
  private etherealCache: {
    transporter: Transporter;
    user: string;
  } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly envEmail: EmailService,
  ) {}

  async onModuleInit() {
    await this.ensureColumn();
  }

  private async ensureColumn() {
    if (this.columnEnsured) return;
    try {
      await this.prisma.$executeRawUnsafe(
        'ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "messagingConfig" JSONB',
      );
      this.columnEnsured = true;
    } catch {
      // Ignore if database is not connected during unit tests or lacks DDL privilege
    }
  }

  private mergeWithDefaults(raw: unknown): StoredMessagingConfig {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<StoredMessagingConfig>;
    return {
      configured: Boolean(obj.configured || raw),
      whatsapp: {
        ...DEFAULT_CONFIG.whatsapp,
        ...(obj.whatsapp ?? {}),
      },
      sms: {
        ...DEFAULT_CONFIG.sms,
        ...(obj.sms ?? {}),
      },
      email: {
        ...DEFAULT_CONFIG.email,
        ...(obj.email ?? {}),
      },
    };
  }

  async getBranchRow(branchId: string): Promise<{ name: string; config: StoredMessagingConfig }> {
    await this.ensureColumn();
    const rows = await this.prisma.$queryRaw<
      Array<{ name: string; messagingConfig: unknown }>
    >`SELECT "name", "messagingConfig" FROM "branches" WHERE "id" = ${branchId} LIMIT 1`;
    const row = rows[0];
    if (!row) {
      throw new NotFoundException('Branch not found');
    }
    return {
      name: row.name,
      config: this.mergeWithDefaults(row.messagingConfig),
    };
  }

  async getMaskedConfig(branchId: string): Promise<MaskedMessagingSettings> {
    const { config } = await this.getBranchRow(branchId);
    return {
      whatsapp: {
        enabled: config.whatsapp.enabled,
        provider: config.whatsapp.provider,
        phoneNumberId: config.whatsapp.phoneNumberId,
        hasAccessToken: !!config.whatsapp.accessToken,
        accessTokenMasked: maskSecret(config.whatsapp.accessToken),
        accountSid: config.whatsapp.accountSid,
        fromNumber: config.whatsapp.fromNumber,
        apiUrl: config.whatsapp.apiUrl,
      },
      sms: {
        enabled: config.sms.enabled,
        provider: config.sms.provider,
        accountSid: config.sms.accountSid,
        hasAuthToken: !!config.sms.authToken,
        authTokenMasked: maskSecret(config.sms.authToken),
        fromNumber: config.sms.fromNumber,
        apiUrl: config.sms.apiUrl,
        templateId: config.sms.templateId,
      },
      email: {
        enabled: config.email.enabled,
        provider: config.email.provider,
        smtpHost: config.email.smtpHost,
        smtpPort: config.email.smtpPort,
        smtpSecure: config.email.smtpSecure,
        smtpUser: config.email.smtpUser,
        hasSmtpPass: !!config.email.smtpPass,
        smtpPassMasked: maskSecret(config.email.smtpPass),
        fromEmail: config.email.fromEmail,
      },
    };
  }

  async getStatus(branchId: string): Promise<MessagingStatus> {
    const { config } = await this.getBranchRow(branchId);
    return {
      whatsappEnabled: config.whatsapp.enabled,
      smsEnabled: config.sms.enabled,
      emailEnabled: config.email.enabled || (!config.configured && this.envEmail.isConfigured()),
    };
  }

  async updateConfig(
    branchId: string,
    userId: string,
    dto: MessagingSettingsDto,
  ): Promise<MaskedMessagingSettings> {
    const { config: current } = await this.getBranchRow(branchId);

    const next: StoredMessagingConfig = {
      configured: true,
      whatsapp: dto.whatsapp
        ? {
            enabled: dto.whatsapp.enabled ?? current.whatsapp.enabled,
            provider: dto.whatsapp.provider ?? current.whatsapp.provider,
            phoneNumberId:
              dto.whatsapp.phoneNumberId !== undefined
                ? dto.whatsapp.phoneNumberId ?? ''
                : current.whatsapp.phoneNumberId,
            accessToken:
              dto.whatsapp.accessToken !== undefined &&
              !isMaskedValue(dto.whatsapp.accessToken)
                ? dto.whatsapp.accessToken ?? ''
                : current.whatsapp.accessToken,
            accountSid:
              dto.whatsapp.accountSid !== undefined
                ? dto.whatsapp.accountSid ?? ''
                : current.whatsapp.accountSid,
            fromNumber:
              dto.whatsapp.fromNumber !== undefined
                ? dto.whatsapp.fromNumber ?? ''
                : current.whatsapp.fromNumber,
            apiUrl:
              dto.whatsapp.apiUrl !== undefined
                ? dto.whatsapp.apiUrl ?? ''
                : current.whatsapp.apiUrl,
          }
        : current.whatsapp,
      sms: dto.sms
        ? {
            enabled: dto.sms.enabled ?? current.sms.enabled,
            provider: dto.sms.provider ?? current.sms.provider,
            accountSid:
              dto.sms.accountSid !== undefined
                ? dto.sms.accountSid ?? ''
                : current.sms.accountSid,
            authToken:
              dto.sms.authToken !== undefined &&
              !isMaskedValue(dto.sms.authToken)
                ? dto.sms.authToken ?? ''
                : current.sms.authToken,
            fromNumber:
              dto.sms.fromNumber !== undefined
                ? dto.sms.fromNumber ?? ''
                : current.sms.fromNumber,
            apiUrl:
              dto.sms.apiUrl !== undefined
                ? dto.sms.apiUrl ?? ''
                : current.sms.apiUrl,
            templateId:
              dto.sms.templateId !== undefined
                ? dto.sms.templateId ?? ''
                : current.sms.templateId,
          }
        : current.sms,
      email: dto.email
        ? {
            enabled: dto.email.enabled ?? current.email.enabled,
            provider: dto.email.provider ?? current.email.provider,
            smtpHost:
              dto.email.smtpHost !== undefined
                ? dto.email.smtpHost ?? ''
                : current.email.smtpHost,
            smtpPort: dto.email.smtpPort ?? current.email.smtpPort,
            smtpSecure: dto.email.smtpSecure ?? current.email.smtpSecure,
            smtpUser:
              dto.email.smtpUser !== undefined
                ? dto.email.smtpUser ?? ''
                : current.email.smtpUser,
            smtpPass:
              dto.email.smtpPass !== undefined &&
              !isMaskedValue(dto.email.smtpPass)
                ? dto.email.smtpPass ?? ''
                : current.email.smtpPass,
            fromEmail:
              dto.email.fromEmail !== undefined
                ? dto.email.fromEmail ?? ''
                : current.email.fromEmail,
          }
        : current.email,
    };

    const jsonPayload = JSON.stringify(next);
    await this.prisma.$executeRaw`UPDATE "branches" SET "messagingConfig" = ${jsonPayload}::jsonb WHERE "id" = ${branchId}`;

    await this.audit.record({
      userId,
      action: 'settings.messaging_updated',
      entity: 'Branch',
      entityId: branchId,
      metadata: {
        whatsappEnabled: next.whatsapp.enabled,
        smsEnabled: next.sms.enabled,
        emailEnabled: next.email.enabled,
      },
    });

    return this.getMaskedConfig(branchId);
  }

  async sendWhatsApp(
    branchId: string,
    payload: { to: string; message: string },
  ): Promise<void> {
    const { config } = await this.getBranchRow(branchId);
    const wa = config.whatsapp;
    if (!wa.enabled) {
      throw new BadRequestException(
        'WhatsApp integration is turned off in Settings > Messaging',
      );
    }
    const digits = normalizePhoneDigits(payload.to);
    if (digits.length < 6) {
      throw new BadRequestException('Valid recipient phone number is required');
    }

    if (wa.provider === 'DEV_SANDBOX') {
      this.logger.log(`[DEV_SANDBOX][WHATSAPP] To +${digits}: ${payload.message}`);
      this.recordDevLog(branchId, {
        channel: 'WHATSAPP',
        to: `+${digits}`,
        message: payload.message,
      });
      return;
    }

    if (wa.provider === 'META_CLOUD') {
      if (!wa.phoneNumberId || !wa.accessToken) {
        throw new BadRequestException(
          'WhatsApp Meta Cloud API requires Phone Number ID and Access Token',
        );
      }
      const endpoint =
        wa.apiUrl?.trim() ||
        `https://graph.facebook.com/v20.0/${encodeURIComponent(wa.phoneNumberId)}/messages`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wa.accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'text',
          text: { body: payload.message },
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new BadRequestException(
          `WhatsApp API error (${res.status}): ${errText.slice(0, 200)}`,
        );
      }
      return;
    }

    if (wa.provider === 'TWILIO') {
      if (!wa.accountSid || !wa.accessToken || !wa.fromNumber) {
        throw new BadRequestException(
          'Twilio WhatsApp requires Account SID, Auth Token, and From Number',
        );
      }
      const from = wa.fromNumber.startsWith('whatsapp:')
        ? wa.fromNumber
        : `whatsapp:${wa.fromNumber.startsWith('+') ? wa.fromNumber : `+${wa.fromNumber}`}`;
      const to = payload.to.startsWith('whatsapp:')
        ? payload.to
        : `whatsapp:+${digits}`;
      const endpoint =
        wa.apiUrl?.trim() ||
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(wa.accountSid)}/Messages.json`;
      const auth = Buffer.from(`${wa.accountSid}:${wa.accessToken}`).toString('base64');
      const form = new URLSearchParams({ From: from, To: to, Body: payload.message });
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new BadRequestException(
          `Twilio WhatsApp error (${res.status}): ${errText.slice(0, 200)}`,
        );
      }
      return;
    }

    if (!wa.apiUrl) {
      throw new BadRequestException(
        'Custom WhatsApp Webhook requires an API / Webhook URL',
      );
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (wa.accessToken) {
      headers.Authorization = `Bearer ${wa.accessToken}`;
    }
    const res = await fetch(wa.apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        channel: 'WHATSAPP',
        to: payload.to,
        toDigits: digits,
        from: wa.fromNumber || undefined,
        message: payload.message,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new BadRequestException(
        `WhatsApp webhook error (${res.status}): ${errText.slice(0, 200)}`,
      );
    }
  }

  async sendSms(
    branchId: string,
    payload: { to: string; message: string },
  ): Promise<void> {
    const { config } = await this.getBranchRow(branchId);
    const sms = config.sms;
    if (!sms.enabled) {
      throw new BadRequestException(
        'SMS integration is turned off in Settings > Messaging',
      );
    }
    const digits = normalizePhoneDigits(payload.to);
    if (digits.length < 6) {
      throw new BadRequestException('Valid recipient phone number is required');
    }

    if (sms.provider === 'DEV_SANDBOX') {
      this.logger.log(`[DEV_SANDBOX][SMS] To +${digits}: ${payload.message}`);
      this.recordDevLog(branchId, {
        channel: 'SMS',
        to: `+${digits}`,
        message: payload.message,
      });
      return;
    }

    if (sms.provider === 'TWILIO') {
      if (!sms.accountSid || !sms.authToken || !sms.fromNumber) {
        throw new BadRequestException(
          'Twilio SMS requires Account SID, Auth Token, and From Number',
        );
      }
      const endpoint =
        sms.apiUrl?.trim() ||
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sms.accountSid)}/Messages.json`;
      const auth = Buffer.from(`${sms.accountSid}:${sms.authToken}`).toString('base64');
      const to = payload.to.trim().startsWith('+') ? payload.to.trim() : `+${digits}`;
      const form = new URLSearchParams({
        From: sms.fromNumber,
        To: to,
        Body: payload.message,
      });
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new BadRequestException(
          `Twilio SMS error (${res.status}): ${errText.slice(0, 200)}`,
        );
      }
      return;
    }

    if (sms.provider === 'MSG91') {
      if (!sms.authToken || !sms.fromNumber) {
        throw new BadRequestException(
          'MSG91 SMS requires Auth Key and Sender ID',
        );
      }
      const endpoint =
        sms.apiUrl?.trim() || 'https://api.msg91.com/api/v2/sendsms';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authkey: sms.authToken,
        },
        body: JSON.stringify({
          sender: sms.fromNumber,
          route: '4',
          country: '91',
          DLT_TE_ID: sms.templateId || undefined,
          sms: [
            {
              message: payload.message,
              to: [digits],
            },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new BadRequestException(
          `MSG91 SMS error (${res.status}): ${errText.slice(0, 200)}`,
        );
      }
      return;
    }

    if (!sms.apiUrl) {
      throw new BadRequestException(
        'Custom SMS HTTP API requires an API URL',
      );
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sms.authToken) {
      headers.Authorization = `Bearer ${sms.authToken}`;
    }
    const res = await fetch(sms.apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        channel: 'SMS',
        to: payload.to,
        toDigits: digits,
        from: sms.fromNumber || undefined,
        templateId: sms.templateId || undefined,
        message: payload.message,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new BadRequestException(
        `SMS API error (${res.status}): ${errText.slice(0, 200)}`,
      );
    }
  }

  async sendEmail(
    branchId: string,
    payload: {
      to: string;
      subject: string;
      text: string;
      attachments?: { filename: string; content: Buffer; contentType?: string }[];
    },
  ): Promise<string | null> {
    const { name, config } = await this.getBranchRow(branchId);
    const email = config.email;

    if (!email.enabled) {
      if (!config.configured && this.envEmail.isConfigured()) {
        await this.envEmail.send(payload);
        return null;
      }
      throw new BadRequestException(
        'Email integration is turned off in Settings > Messaging',
      );
    }

    if (email.provider === 'ETHEREAL_DEV') {
      if (!this.etherealCache) {
        const account = await createTestAccount();
        this.etherealCache = {
          user: account.user,
          transporter: createTransport({
            host: account.smtp.host,
            port: account.smtp.port,
            secure: account.smtp.secure,
            auth: { user: account.user, pass: account.pass },
          }),
        };
      }
      const info = await this.etherealCache.transporter.sendMail({
        from: email.fromEmail || `${name} <${this.etherealCache.user}>`,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        attachments: payload.attachments,
      });
      const previewUrl = getTestMessageUrl(info) || null;
      this.logger.log(
        `[ETHEREAL_DEV][EMAIL] To ${payload.to}: ${previewUrl ?? 'sent'}`,
      );
      this.recordDevLog(branchId, {
        channel: 'EMAIL',
        to: payload.to,
        subject: payload.subject,
        message: payload.text,
        previewUrl,
      });
      return previewUrl;
    }

    if (!email.smtpHost || !email.fromEmail) {
      throw new BadRequestException(
        'Email SMTP requires SMTP Host and From Email',
      );
    }

    const transporter = createTransport({
      host: email.smtpHost,
      port: email.smtpPort || 587,
      secure: email.smtpSecure,
      auth:
        email.smtpUser || email.smtpPass
          ? { user: email.smtpUser, pass: email.smtpPass }
          : undefined,
    });

    await transporter.sendMail({
      from: email.fromEmail,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      attachments: payload.attachments,
    });
    return null;
  }

  getDevLogs(branchId: string): DevMessageLog[] {
    return this.devLogs.get(branchId) ?? [];
  }

  private recordDevLog(
    branchId: string,
    entry: Omit<DevMessageLog, 'id' | 'createdAt'>,
  ): DevMessageLog {
    const log: DevMessageLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    const existing = this.devLogs.get(branchId) ?? [];
    this.devLogs.set(branchId, [log, ...existing].slice(0, 30));
    return log;
  }

  async sendEmailBatch(
    branchId: string,
    mails: { to: string; subject: string; text: string }[],
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;
    for (const mail of mails) {
      try {
        await this.sendEmail(branchId, mail);
        sent++;
      } catch (err) {
        failed++;
        this.logger.warn(
          `Email to ${mail.to} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return { sent, failed };
  }

  async testChannel(
    branchId: string,
    channel: 'WHATSAPP' | 'SMS' | 'EMAIL',
    to: string,
  ): Promise<{ success: boolean; message: string; previewUrl?: string | null }> {
    const { name } = await this.getBranchRow(branchId);
    const body = `Test ${channel} message from ${name} POS.`;
    try {
      let previewUrl: string | null = null;
      if (channel === 'WHATSAPP') {
        await this.sendWhatsApp(branchId, { to, message: body });
      } else if (channel === 'SMS') {
        await this.sendSms(branchId, { to, message: body });
      } else {
        previewUrl = await this.sendEmail(branchId, {
          to,
          subject: `${name} POS — Test Email`,
          text: body,
        });
      }
      return {
        success: true,
        message: `Test ${channel} sent to ${to}`,
        previewUrl,
      };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : `Test ${channel} failed`,
      };
    }
  }
}
