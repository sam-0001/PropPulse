/**
 * Phone number normalization, matching, and E.164 helpers.
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/whatsapp/phone-utils.ts.
 */

const MIN_TRUNK_MATCH_DIGITS = 8;

/**
 * Strip all non-digit characters for Meta WhatsApp API (`to` expects digits only).
 * e.g. "+91 73504 84629" -> "917350484629"
 */
export function sanitizePhoneForMeta(phone) {
  if (!phone || typeof phone !== 'string') return '';
  return phone.replace(/\D/g, '');
}

/**
 * Normalize a phone number to digits only for deduplication and matching.
 */
export function normalizePhone(phone) {
  return sanitizePhoneForMeta(phone);
}

function isTrunkZeroVariant(n1, n2) {
  if (Math.abs(n1.length - n2.length) !== 1) return false;
  const [shorter, longer] = n1.length < n2.length ? [n1, n2] : [n2, n1];
  if (shorter.length < MIN_TRUNK_MATCH_DIGITS) return false;
  return [1, 2, 3].some((ccLen) => {
    const nationalPart = shorter.slice(ccLen);
    if (nationalPart.startsWith('0')) return false;
    return shorter.slice(0, ccLen) + '0' + nationalPart === longer;
  });
}

/**
 * Compare two phone numbers accounting for optional trunk `0` prefix differences.
 */
export function phonesMatch(phone1, phone2) {
  const n1 = normalizePhone(phone1);
  const n2 = normalizePhone(phone2);
  if (!n1 || !n2) return false;
  if (n1 === n2) return true;
  return isTrunkZeroVariant(n1, n2);
}

/**
 * Validate a stored/inbound phone number is E.164-like (8-15 digits, non-zero start).
 */
export function isValidE164(phone) {
  const digits = normalizePhone(phone);
  return /^[1-9]\d{7,14}$/.test(digits);
}

/**
 * Parse a user-entered phone string, defaulting 10-digit Indian mobile numbers to +91.
 */
export function normalizeLeadPhone(phone, defaultCountryCode = '91') {
  const digits = normalizePhone(phone);
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits) && defaultCountryCode) {
    return `${defaultCountryCode}${digits}`;
  }
  return digits;
}

/**
 * Pretty-print an Indian or international E.164 digit string for the UI.
 */
export function formatPhoneDisplay(phone) {
  const digits = normalizePhone(phone);
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}
