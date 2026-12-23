/**
 * AES-256-GCM secret encryption with keyring rotation support.
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/whatsapp/encryption.ts.
 *
 * Ciphertext format: `v<keyId>:<ivHex>:<ciphertextHex>:<authTagHex>`
 * Uses ENCRYPTION_KEYS (`2:<64hex>,1:<64hex>`) and/or ENCRYPTION_KEY (`<64hex>` as key 1).
 */
import crypto from 'node:crypto';

const GCM_IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const LEGACY_KEY_ID = 1;
const KEY_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;
const KEY_ID_PATTERN = /^v?([1-9]\d{0,5})$/;
const VERSION_PREFIX_PATTERN = /^v([1-9]\d{0,5})$/;
const HEX_PATTERN = /^(?:[0-9a-fA-F]{2})*$/;

export class EncryptionConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EncryptionConfigError';
  }
}

export class DecryptionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DecryptionError';
  }
}

let cachedKeyring = null;

function parseKeyHex(hex, label) {
  if (!KEY_HEX_PATTERN.test(hex)) {
    throw new EncryptionConfigError(`${label} must be 64 hex characters (32 bytes)`);
  }
  return Buffer.from(hex, 'hex');
}

function parseKeyList(raw) {
  const keys = new Map();
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const sep = trimmed.indexOf(':');
    if (sep === -1) {
      throw new EncryptionConfigError('Every ENCRYPTION_KEYS entry must look like <id>:<64 hex characters>');
    }
    const idMatch = KEY_ID_PATTERN.exec(trimmed.slice(0, sep).trim());
    if (!idMatch) {
      throw new EncryptionConfigError('ENCRYPTION_KEYS key ids must be positive integers');
    }
    const id = Number(idMatch[1]);
    if (keys.has(id)) {
      throw new EncryptionConfigError(`ENCRYPTION_KEYS lists key ${id} more than once`);
    }
    keys.set(id, parseKeyHex(trimmed.slice(sep + 1).trim(), `ENCRYPTION_KEYS key ${id}`));
  }
  return keys;
}

export function resolveKeyring(keyList = process.env.ENCRYPTION_KEYS?.trim() ?? '', legacyKeyHex = process.env.ENCRYPTION_KEY?.trim() ?? '') {
  const keys = keyList ? parseKeyList(keyList) : new Map();
  if (legacyKeyHex) {
    const legacyKey = parseKeyHex(legacyKeyHex, 'ENCRYPTION_KEY');
    const listed = keys.get(LEGACY_KEY_ID);
    if (listed && !crypto.timingSafeEqual(listed, legacyKey)) {
      throw new EncryptionConfigError('ENCRYPTION_KEY differs from key 1 in ENCRYPTION_KEYS');
    }
    keys.set(LEGACY_KEY_ID, legacyKey);
  }
  if (keys.size === 0) {
    throw new EncryptionConfigError('Set ENCRYPTION_KEY (64 hex chars) or ENCRYPTION_KEYS to encrypt stored tokens');
  }
  return { currentId: Math.max(...keys.keys()), keys };
}

function activeKeyring() {
  const keyList = process.env.ENCRYPTION_KEYS?.trim() ?? '';
  const legacyKeyHex = process.env.ENCRYPTION_KEY?.trim() ?? '';
  const source = `${keyList}\n${legacyKeyHex}`;
  if (!cachedKeyring || cachedKeyring.source !== source) {
    cachedKeyring = { source, keyring: resolveKeyring(keyList, legacyKeyHex) };
  }
  return cachedKeyring.keyring;
}

function hexBytes(hex, label) {
  if (!HEX_PATTERN.test(hex)) {
    throw new DecryptionError(`Encrypted value has a malformed ${label}`);
  }
  return Buffer.from(hex, 'hex');
}

export function hasEncryptionKey() {
  return Boolean(process.env.ENCRYPTION_KEY?.trim() || process.env.ENCRYPTION_KEYS?.trim());
}

export function encryptSecret(plaintext, keyringOverride = null) {
  if (typeof plaintext !== 'string' || !plaintext) {
    throw new EncryptionConfigError('Cannot encrypt an empty secret');
  }
  const keyring = keyringOverride ?? activeKeyring();
  const key = keyring.keys.get(keyring.currentId);
  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v${keyring.currentId}:${iv.toString('hex')}:${ct.toString('hex')}:${tag.toString('hex')}`;
}

export function decryptSecret(payload, keyringOverride = null) {
  if (typeof payload !== 'string' || !payload) {
    throw new DecryptionError('Encrypted value is empty');
  }
  const parts = payload.split(':');
  if (parts.length !== 4) {
    throw new DecryptionError('Encrypted value has an unexpected format');
  }
  const [versionPart, ivHex, ctHex, tagHex] = parts;
  const match = VERSION_PREFIX_PATTERN.exec(versionPart);
  if (!match) {
    throw new DecryptionError('Encrypted value has an invalid key version prefix');
  }
  const keyId = Number(match[1]);
  const keyring = keyringOverride ?? activeKeyring();
  const key = keyring.keys.get(keyId);
  if (!key) {
    throw new DecryptionError(`Encrypted value needs key ${keyId}, which is not configured`);
  }
  const iv = hexBytes(ivHex, 'IV');
  if (iv.length !== GCM_IV_LENGTH) throw new DecryptionError(`Unexpected GCM IV length ${iv.length}`);
  const authTag = hexBytes(tagHex, 'auth tag');
  if (authTag.length !== AUTH_TAG_LENGTH) throw new DecryptionError(`Unexpected GCM auth-tag length ${authTag.length}`);
  const ciphertext = hexBytes(ctHex, 'ciphertext');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new DecryptionError('Encrypted value failed authentication (wrong key or tampered data)');
  }
}

export function maskSecret(value) {
  if (!value || typeof value !== 'string') return '';
  if (value.length <= 8) return '••••••••';
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
