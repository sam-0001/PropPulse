/**
 * Meta Click-to-WhatsApp / Instagram ad referral attribution sanitizer.
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/contacts/referral-source.ts.
 */

const TEXT_FIELD_LIMITS = {
  source_type: 32,
  source_id: 128,
  headline: 500,
  body: 2000,
  media_type: 32,
  ctwa_clid: 512,
};

const URL_FIELDS = ['source_url', 'image_url', 'video_url', 'thumbnail_url'];
const MAX_URL_LENGTH = 2048;

export function safeReferralUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function boundedText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return Array.from(trimmed).slice(0, maxLength).join('');
}

export function parseReferral(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const referral = {};

  for (const [field, limit] of Object.entries(TEXT_FIELD_LIMITS)) {
    const text = boundedText(raw[field], limit);
    if (text) referral[field] = text;
  }
  if (referral.source_type) referral.source_type = referral.source_type.toLowerCase();
  if (referral.media_type) referral.media_type = referral.media_type.toLowerCase();

  for (const field of URL_FIELDS) {
    const url = safeReferralUrl(raw[field]);
    if (url) referral[field] = url;
  }

  return Object.keys(referral).length > 0 ? referral : null;
}

export function referralReceivedAt(metaTimestamp, now = new Date()) {
  const seconds = Number(metaTimestamp);
  const received = new Date(seconds * 1000);
  if (!Number.isFinite(seconds) || seconds <= 0 || Number.isNaN(received.getTime())) {
    return now;
  }
  return received;
}
