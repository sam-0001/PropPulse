/**
 * Meta webhook HMAC-SHA256 signature verification & constant-time verify-token check.
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/whatsapp/webhook-signature.ts.
 */
import crypto from 'node:crypto';

export function parseAppSecrets(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function signatureMatches(rawBody, signatureHeader, secret) {
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verify `x-hub-signature-256` against the raw request body.
 * Fail-closed when META_APP_SECRET is absent. Supports comma-separated multi-app secrets.
 */
export function verifyMetaWebhookSignature(rawBody, signatureHeader, secretEnv = process.env.META_APP_SECRET) {
  const secrets = [...new Set(parseAppSecrets(secretEnv))];
  if (secrets.length === 0) return null;
  if (typeof rawBody !== 'string' || typeof signatureHeader !== 'string') return null;
  if (!signatureHeader.startsWith('sha256=')) return null;

  let signingSecret = null;
  for (const secret of secrets) {
    if (signatureMatches(rawBody, signatureHeader, secret)) signingSecret = secret;
  }
  if (signingSecret === null) return null;
  return { secret: signingSecret, hasOtherApps: secrets.length > 1 };
}

/**
 * Constant-time equality check for verify tokens and generic webhook shared secrets.
 */
export function verifyTokenMatches(stored, presented) {
  if (typeof stored !== 'string' || typeof presented !== 'string') return false;
  if (!stored || !presented) return false;
  const a = crypto.createHash('sha256').update(stored).digest();
  const b = crypto.createHash('sha256').update(presented).digest();
  return crypto.timingSafeEqual(a, b);
}
