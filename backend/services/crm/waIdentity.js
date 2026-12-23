/**
 * WhatsApp inbound sender identity (phone + Meta Business-Scoped User ID / BSUID).
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/whatsapp/wa-identity.ts.
 */
import { isValidE164, normalizePhone, phonesMatch, sanitizePhoneForMeta } from './phoneUtils.js';

const BSUID_PATTERN = /^[A-Za-z]{2}\.(?:ENT\.)?[A-Za-z0-9]{4,}$/;
const PHONE_CHARACTERS_ONLY = /^[+\d\s().-]+$/;

export function isBusinessScopedUserId(value) {
  return typeof value === 'string' && BSUID_PATTERN.test(value.trim());
}

function cleanUsername(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/^@/, '');
  return trimmed || null;
}

function cleanBsuid(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return isBusinessScopedUserId(trimmed) ? trimmed : null;
}

/**
 * Collapse an inbound WhatsApp message + its paired contacts[] entry into one identity.
 */
export function resolveInboundIdentity(message = {}, contact = undefined) {
  return {
    phone: normalizePhone(message.from ?? contact?.wa_id ?? ''),
    waUserId: cleanBsuid(message.from_user_id) ?? cleanBsuid(contact?.user_id),
    waParentUserId: cleanBsuid(message.from_parent_user_id) ?? cleanBsuid(contact?.parent_user_id),
    waUsername: cleanUsername(contact?.profile?.username),
    name: typeof contact?.profile?.name === 'string' ? contact.profile.name.trim() : '',
  };
}

export function hasUsableIdentity(identity) {
  return Boolean(identity?.phone || identity?.waUserId);
}

export function identityDisplayName(identity) {
  if (identity.name) return identity.name;
  if (identity.waUsername) return identity.waUsername;
  if (identity.phone) return identity.phone;
  return identity.waUserId ?? '';
}

export function isPlaceholderContactName(contact = {}) {
  const name = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (!name) return true;
  if (name === contact.waUsername || name === contact.waUserId) return true;
  const phone = normalizePhone(contact.phone ?? '');
  return Boolean(phone && PHONE_CHARACTERS_ONLY.test(name) && phonesMatch(name, phone));
}

export function contactHandle(contact = {}) {
  if (typeof contact.phone === 'string' && contact.phone.trim()) return contact.phone.trim();
  if (typeof contact.waUsername === 'string' && contact.waUsername.trim()) return `@${contact.waUsername.trim()}`;
  return typeof contact.waUserId === 'string' ? contact.waUserId.trim() : '';
}

export function resolveContactSendTarget(contact) {
  const sanitized = sanitizePhoneForMeta(contact?.phoneNormalized || contact?.phone || '');
  if (isValidE164(sanitized)) return { target: sanitized, isPhone: true };

  const waUserId = typeof contact?.waUserId === 'string' ? contact.waUserId.trim() : '';
  if (isBusinessScopedUserId(waUserId)) {
    return { target: waUserId, isPhone: false };
  }

  return null;
}
