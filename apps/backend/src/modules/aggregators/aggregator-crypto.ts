import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

export interface AggregatorSecrets {
  clientId?: string;
  clientSecret?: string;
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
  webhookSecret?: string;
}

function resolveEncryptionKey(): Buffer {
  const raw =
    process.env.AGGREGATOR_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'vetron-fallback-dev-key-change-in-prod';
  return scryptSync(raw, 'vetron-aggregator-salt-v1', 32);
}

export function encryptSecrets(secrets: AggregatorSecrets): string {
  const key = resolveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(secrets);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecrets(payload?: string | null): AggregatorSecrets {
  if (!payload) return {};
  const parts = payload.split(':');
  if (parts.length !== 3) return {};
  try {
    const key = resolveEncryptionKey();
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const data = Buffer.from(parts[2], 'hex');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as AggregatorSecrets;
  } catch {
    return {};
  }
}

export function maskSecret(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return '••••';
  return `••••••••${trimmed.slice(-4)}`;
}
