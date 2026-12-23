import crypto from 'node:crypto';
import CrmContact from '../models/crmContactModel.js';
import CrmMessage from '../models/crmMessageModel.js';
import CrmDeal from '../models/crmDealModel.js';
import CrmConfig from '../models/crmConfigModel.js';
import { formatPhoneDisplay, normalizeLeadPhone } from '../services/crm/phoneUtils.js';
import { isPlaceholderContactName } from '../services/crm/waIdentity.js';
import { verifyMetaWebhookSignature, verifyTokenMatches } from '../services/crm/webhookSignature.js';
import { parseWhatsAppWebhook, shouldAdvanceMessageStatus } from '../services/crm/webhookParser.js';
import { parseReferral } from '../services/crm/referralSource.js';
import logger from '../utils/logger.js';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function upsertContactFromIdentity(identity, source, referral, timestamp) {
  let contact = null;
  if (identity.waUserId) {
    contact = await CrmContact.findOne({ waUserId: identity.waUserId });
  }
  if (!contact && identity.phone) {
    contact = await CrmContact.findOne({ phoneNormalized: identity.phone });
  }

  const formattedPhone = identity.phone ? formatPhoneDisplay(identity.phone) : '';
  const initialSource = referral ? 'instagram' : source;

  if (!contact) {
    contact = await CrmContact.create({
      name: identity.name || identity.waUsername || formattedPhone || identity.waUserId || 'WhatsApp Lead',
      phone: formattedPhone,
      phoneNormalized: identity.phone || '',
      waUserId: identity.waUserId || null,
      waParentUserId: identity.waParentUserId || null,
      waUsername: identity.waUsername || null,
      source: initialSource,
      tags: referral ? ['ad-referral'] : [],
      referralSource: referral || null,
      referralReceivedAt: referral ? timestamp : null,
      lastMessageAt: timestamp,
      lastInboundAt: timestamp,
      unreadCount: 0,
    });
    return { contact, created: true };
  }

  const updates = {};
  if (identity.waUserId && !contact.waUserId) updates.waUserId = identity.waUserId;
  if (identity.waParentUserId && !contact.waParentUserId) updates.waParentUserId = identity.waParentUserId;
  if (identity.waUsername && !contact.waUsername) updates.waUsername = identity.waUsername;
  if (identity.phone && !contact.phoneNormalized) {
    updates.phoneNormalized = identity.phone;
    updates.phone = formattedPhone;
  }
  if (identity.name && isPlaceholderContactName(contact)) {
    updates.name = identity.name;
  }
  // Preserve first-touch attribution — only capture referral if none recorded yet.
  if (referral && !contact.referralSource) {
    updates.referralSource = referral;
    updates.referralReceivedAt = timestamp;
    if (contact.source === 'manual') updates.source = 'instagram';
  }

  if (Object.keys(updates).length > 0) {
    Object.assign(contact, updates);
    await contact.save();
  }
  return { contact, created: false };
}

async function ensureOpenDealForInbound(contact, preview, autoCreateDeals) {
  if (!autoCreateDeals) return null;
  const existing = await CrmDeal.findOne({ contactId: contact._id, status: 'open' }).lean();
  if (existing) return null;

  const isAd = Boolean(contact.referralSource?.source_type === 'ad');
  const title = isAd && contact.referralSource?.headline
    ? contact.referralSource.headline.slice(0, 120)
    : `${contact.name} — Property Inquiry`;

  return CrmDeal.create({
    title,
    contactId: contact._id,
    stage: 'new',
    status: 'open',
    source: isAd ? 'instagram' : contact.source,
    notes: preview ? `First message: ${preview}` : '',
    lastMovedAt: new Date(),
  });
}

/**
 * GET /api/webhooks/whatsapp — Meta webhook verification handshake.
 */
export async function verifyWhatsAppWebhook(req, res) {
  const mode = req.query['hub.mode'];
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = req.query['hub.challenge'];

  if (mode !== 'subscribe' || !token || typeof challenge !== 'string') {
    return res.status(403).send('Forbidden');
  }

  const envToken = process.env.WHATSAPP_VERIFY_TOKEN || '';
  if (envToken && verifyTokenMatches(envToken, token)) {
    return res.status(200).type('text/plain').send(challenge);
  }

  const config = await CrmConfig.findOne({ key: 'default' }).lean();
  if (config?.verifyTokenHash && verifyTokenMatches(config.verifyTokenHash, hashToken(token))) {
    return res.status(200).type('text/plain').send(challenge);
  }

  return res.status(403).send('Forbidden');
}

/**
 * POST /api/webhooks/whatsapp — Signed inbound WhatsApp messages and delivery receipts.
 */
export async function handleWhatsAppWebhook(req, res) {
  const rawBody = typeof req.rawBody === 'string' ? req.rawBody : '';
  const signature = req.get('x-hub-signature-256') || null;
  const signer = verifyMetaWebhookSignature(rawBody, signature);

  if (!signer) {
    logger.warn('Rejected WhatsApp webhook due to invalid or missing signature');
    return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
  }

  const { inboundMessages, statuses } = parseWhatsAppWebhook(req.body);
  const config = await CrmConfig.findOne({ key: 'default' }).lean();
  const autoCreateDeals = config ? config.autoCreateDeals !== false : true;

  let processedMessages = 0;
  let processedStatuses = 0;

  for (const msg of inboundMessages) {
    if (msg.wamid) {
      const duplicate = await CrmMessage.exists({ wamid: msg.wamid });
      if (duplicate) continue;
    }

    const { contact } = await upsertContactFromIdentity(
      msg.identity,
      'whatsapp',
      msg.referral,
      msg.timestamp,
    );

    try {
      await CrmMessage.create({
        contactId: contact._id,
        direction: 'inbound',
        channel: 'whatsapp',
        type: msg.type,
        body: msg.body,
        wamid: msg.wamid,
        status: 'delivered',
        rawTimestamp: msg.timestamp,
      });
    } catch (err) {
      if (err?.code === 11000) continue; // Idempotent concurrent replay
      throw err;
    }

    const preview = msg.body.slice(0, 200);
    await CrmContact.updateOne(
      { _id: contact._id },
      {
        $set: {
          lastMessagePreview: preview,
          lastMessageAt: msg.timestamp,
          lastInboundAt: msg.timestamp,
        },
        $inc: { unreadCount: 1 },
      },
    );

    await ensureOpenDealForInbound(contact, preview, autoCreateDeals);
    processedMessages += 1;
  }

  for (const st of statuses) {
    const existing = await CrmMessage.findOne({ wamid: st.wamid });
    if (!existing) continue;
    if (!shouldAdvanceMessageStatus(existing.status, st.status)) continue;
    existing.status = st.status;
    if (st.errorMessage) existing.errorMessage = st.errorMessage;
    await existing.save();
    processedStatuses += 1;
  }

  await CrmConfig.updateOne(
    { key: 'default' },
    { $set: { lastWebhookAt: new Date() } },
    { upsert: true },
  );

  return res.status(200).json({
    success: true,
    processedMessages,
    processedStatuses,
  });
}

/**
 * POST /api/webhooks/leads — Generic secret-authenticated lead webhook for
 * Instagram Lead Ads, Facebook Lead Forms, Pabbly, Make, or Zapier forwarding.
 */
export async function handleGenericLeadWebhook(req, res) {
  const secret = process.env.CRM_LEAD_WEBHOOK_SECRET || '';
  const presented = req.get('x-crm-secret') || '';
  if (!secret || !verifyTokenMatches(secret, presented)) {
    return res.status(401).json({ success: false, message: 'Invalid or unconfigured CRM webhook secret' });
  }

  const name = String(req.body?.name || '').trim().slice(0, 160);
  const rawPhone = String(req.body?.phone || '').trim();
  const phoneNormalized = normalizeLeadPhone(rawPhone);
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 160);
  const message = String(req.body?.message || '').trim().slice(0, 4000);
  const sourceInput = String(req.body?.source || 'instagram').toLowerCase();
  const source = ['whatsapp', 'instagram', 'website', 'manual'].includes(sourceInput)
    ? sourceInput
    : 'instagram';
  const referral = parseReferral(req.body?.referral || (req.body?.adHeadline ? {
    source_type: 'ad',
    headline: req.body.adHeadline,
    source_url: req.body.adUrl,
  } : null));

  if (!name && !phoneNormalized && !email) {
    return res.status(400).json({ success: false, message: 'Provide at least name, phone, or email' });
  }

  const query = phoneNormalized
    ? { phoneNormalized }
    : email
      ? { email }
      : null;

  let contact = query ? await CrmContact.findOne(query) : null;
  const now = new Date();
  if (!contact) {
    contact = await CrmContact.create({
      name: name || formatPhoneDisplay(phoneNormalized) || email || 'New Lead',
      phone: phoneNormalized ? formatPhoneDisplay(phoneNormalized) : '',
      phoneNormalized,
      email,
      source,
      tags: Array.isArray(req.body?.tags)
        ? req.body.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 10)
        : [source],
      notes: message ? `Webhook note: ${message.slice(0, 500)}` : '',
      referralSource: referral,
      referralReceivedAt: referral ? now : null,
      lastMessagePreview: message.slice(0, 200),
      lastMessageAt: message ? now : null,
      lastInboundAt: message ? now : null,
      unreadCount: message ? 1 : 0,
    });
  } else if (referral && !contact.referralSource) {
    contact.referralSource = referral;
    contact.referralReceivedAt = now;
    await contact.save();
  }

  if (message) {
    await CrmMessage.create({
      contactId: contact._id,
      direction: 'inbound',
      channel: source === 'instagram' ? 'instagram' : source === 'whatsapp' ? 'whatsapp' : 'website',
      type: 'text',
      body: message,
      status: 'delivered',
      rawTimestamp: now,
    });
    await CrmContact.updateOne(
      { _id: contact._id },
      { $set: { lastMessagePreview: message.slice(0, 200), lastMessageAt: now, lastInboundAt: now }, $inc: { unreadCount: 1 } },
    );
  }

  const dealTitle = String(req.body?.title || '').trim().slice(0, 180)
    || (referral?.headline ? referral.headline.slice(0, 120) : `${contact.name} — ${source} lead`);
  const dealValue = Math.max(0, Number(req.body?.value) || 0);
  const purpose = req.body?.purpose === 'rent' ? 'rent' : 'sale';

  const deal = await CrmDeal.create({
    title: dealTitle,
    contactId: contact._id,
    stage: 'new',
    status: 'open',
    value: dealValue,
    purpose,
    source,
    notes: message.slice(0, 1500),
    lastMovedAt: now,
  });

  return res.status(201).json({
    success: true,
    contactId: contact._id,
    dealId: deal._id,
  });
}
