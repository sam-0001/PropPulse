/**
 * Lean Meta WhatsApp Cloud API client using named option objects.
 * Adapted from ArnasDon/wacrm (MIT) — src/lib/whatsapp/meta-api.ts.
 */
import { isBusinessScopedUserId } from './waIdentity.js';

const DEFAULT_API_VERSION = 'v21.0';
const VERSION_PATTERN = /^v\d+\.\d+$/;
const REQUEST_TIMEOUT_MS = 15_000;

export function metaApiBase(version = process.env.META_API_VERSION || DEFAULT_API_VERSION) {
  const safeVersion = VERSION_PATTERN.test(version) ? version : DEFAULT_API_VERSION;
  return `https://graph.facebook.com/${safeVersion}`;
}

export class MetaApiError extends Error {
  constructor(message, fields = {}) {
    super(message);
    this.name = 'MetaApiError';
    this.code = fields.code ?? null;
    this.subcode = fields.subcode ?? null;
    this.type = fields.type ?? null;
    this.fbtraceId = fields.fbtraceId ?? null;
    this.httpStatus = fields.httpStatus ?? 500;
    this.details = fields.details ?? null;
  }
}

async function readMetaError(response, fallback) {
  let message = fallback;
  let envelope;
  try {
    const data = await response.json();
    envelope = data?.error;
    if (envelope?.message) message = envelope.message;
  } catch {
    // Non-JSON response; keep fallback.
  }
  return new MetaApiError(message, {
    code: typeof envelope?.code === 'number' ? envelope.code : null,
    subcode: typeof envelope?.error_subcode === 'number' ? envelope.error_subcode : null,
    type: envelope?.type ?? null,
    fbtraceId: envelope?.fbtrace_id ?? null,
    httpStatus: response.status,
    details: envelope?.error_data?.details ?? null,
  });
}

function recipientFields(to) {
  return isBusinessScopedUserId(to)
    ? { recipient: to }
    : { to };
}

export async function verifyPhoneNumber({ phoneNumberId, accessToken, apiVersion }) {
  const url = `${metaApiBase(apiVersion)}/${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number,verified_name,quality_rating`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw await readMetaError(response, `Meta API error: ${response.status}`);
  }
  return response.json();
}

export async function sendWhatsAppText({ phoneNumberId, accessToken, to, body, apiVersion }) {
  const url = `${metaApiBase(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      ...recipientFields(to),
      type: 'text',
      text: { preview_url: false, body },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw await readMetaError(response, `Meta send failed: ${response.status}`);
  }
  const data = await response.json();
  return { messageId: data?.messages?.[0]?.id || null };
}

export async function sendWhatsAppTemplate({
  phoneNumberId,
  accessToken,
  to,
  templateName,
  languageCode = 'en',
  components = [],
  apiVersion,
}) {
  const url = `${metaApiBase(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`;
  const template = {
    name: templateName,
    language: { code: languageCode },
    ...(components.length > 0 ? { components } : {}),
  };
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      ...recipientFields(to),
      type: 'template',
      template,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw await readMetaError(response, `Meta template send failed: ${response.status}`);
  }
  const data = await response.json();
  return { messageId: data?.messages?.[0]?.id || null };
}
