/**
 * Inbound Meta WhatsApp Cloud API webhook payload parser.
 * Adapted from ArnasDon/wacrm (MIT) — src/app/api/whatsapp/webhook/route.ts.
 */
import { resolveInboundIdentity, hasUsableIdentity, identityDisplayName } from './waIdentity.js';
import { parseReferral, referralReceivedAt } from './referralSource.js';

const STATUS_RANK = {
  queued: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 4,
};

export function shouldAdvanceMessageStatus(currentStatus, nextStatus) {
  if (!(nextStatus in STATUS_RANK)) return false;
  if (!(currentStatus in STATUS_RANK)) return true;
  if (nextStatus === 'failed') return currentStatus !== 'read';
  return STATUS_RANK[nextStatus] > STATUS_RANK[currentStatus];
}

function extractMessageContent(message) {
  const type = typeof message?.type === 'string' ? message.type : 'unknown';
  switch (type) {
    case 'text':
      return { type: 'text', body: String(message.text?.body ?? '').trim() || '[Empty message]' };
    case 'button':
      return { type: 'interactive', body: String(message.button?.text || message.button?.payload || '[Button reply]') };
    case 'interactive': {
      const reply = message.interactive?.button_reply || message.interactive?.list_reply;
      return { type: 'interactive', body: String(reply?.title || reply?.id || '[Interactive reply]') };
    }
    case 'image':
      return { type: 'image', body: String(message.image?.caption || '[Photo attachment]') };
    case 'document':
      return { type: 'document', body: String(message.document?.caption || message.document?.filename || '[Document attachment]') };
    case 'audio':
      return { type: 'audio', body: '[Voice message]' };
    case 'video':
      return { type: 'video', body: String(message.video?.caption || '[Video attachment]') };
    case 'location': {
      const label = message.location?.name || message.location?.address;
      const coords = message.location?.latitude != null && message.location?.longitude != null
        ? `${message.location.latitude}, ${message.location.longitude}`
        : '';
      return { type: 'location', body: label ? `[Location] ${label}` : `[Location] ${coords}`.trim() };
    }
    case 'reaction':
      return { type: 'reaction', body: String(message.reaction?.emoji || '[Reaction]') };
    default:
      return { type: 'other', body: `[${type} message]` };
  }
}

function findMatchingContact(contacts, message) {
  if (!Array.isArray(contacts)) return undefined;
  return contacts.find((c) =>
    (message.from_user_id && c?.user_id === message.from_user_id) ||
    (message.from && c?.wa_id === message.from),
  ) ?? contacts[0];
}

/**
 * Parse a Meta WhatsApp webhook body into normalized inbound messages and delivery statuses.
 */
export function parseWhatsAppWebhook(payload) {
  const inboundMessages = [];
  const statuses = [];

  if (!payload || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) {
    return { inboundMessages, statuses };
  }

  for (const entry of payload.entry) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      if (change?.field !== 'messages') continue;
      const value = change?.value || {};
      const phoneNumberId = typeof value?.metadata?.phone_number_id === 'string'
        ? value.metadata.phone_number_id
        : null;

      if (Array.isArray(value.messages)) {
        for (const message of value.messages) {
          const contactPayload = findMatchingContact(value.contacts, message);
          const identity = resolveInboundIdentity(message, contactPayload);
          if (!hasUsableIdentity(identity)) continue;

          const { type, body } = extractMessageContent(message);
          const timestampDate = referralReceivedAt(message.timestamp);
          const referral = parseReferral(message.referral);

          inboundMessages.push({
            wamid: typeof message.id === 'string' ? message.id : null,
            phoneNumberId,
            identity,
            displayName: identityDisplayName(identity),
            type,
            body: body.slice(0, 4000),
            timestamp: timestampDate,
            referral,
          });
        }
      }

      if (Array.isArray(value.statuses)) {
        for (const status of value.statuses) {
          if (typeof status?.id !== 'string' || typeof status?.status !== 'string') continue;
          const errorDetail = status?.errors?.[0]?.title || status?.errors?.[0]?.message || '';
          statuses.push({
            wamid: status.id,
            status: status.status,
            errorMessage: errorDetail ? String(errorDetail).slice(0, 500) : '',
            timestamp: referralReceivedAt(status.timestamp),
          });
        }
      }
    }
  }

  return { inboundMessages, statuses };
}
