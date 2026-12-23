import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { pageDTO } from '@buildestate/contracts';
import CrmContact from '../models/crmContactModel.js';
import CrmMessage from '../models/crmMessageModel.js';
import CrmDeal, { CRM_DEAL_STAGES } from '../models/crmDealModel.js';
import CrmQuickReply from '../models/crmQuickReplyModel.js';
import CrmConfig from '../models/crmConfigModel.js';
import Form from '../models/formModel.js';
import { pagination, escapeRegex } from '../utils/pagination.js';
import { handler, conflict, missing } from '../utils/httpErrors.js';
import { audit } from '../services/domain/audit.js';
import { formatPhoneDisplay, normalizeLeadPhone } from '../services/crm/phoneUtils.js';
import { resolveContactSendTarget } from '../services/crm/waIdentity.js';
import { encryptSecret, decryptSecret, hasEncryptionKey, maskSecret } from '../services/crm/encryption.js';
import { verifyPhoneNumber, sendWhatsAppText, sendWhatsAppTemplate } from '../services/crm/metaApi.js';
import { parseReferral } from '../services/crm/referralSource.js';

const SOURCES = ['whatsapp', 'instagram', 'website', 'manual'];
const PURPOSES = ['sale', 'rent'];
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function stageToStatus(stage) {
  if (stage === 'won') return 'won';
  if (stage === 'lost') return 'lost';
  return 'open';
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function sanitizeTags(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const tag = String(item || '').trim().toLowerCase().slice(0, 40);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= 12) break;
  }
  return out;
}

function serializeDeal(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    contact: obj.contactId && typeof obj.contactId === 'object' ? obj.contactId : null,
    contactId: obj.contactId?._id ? String(obj.contactId._id) : String(obj.contactId),
    property: obj.propertyId && typeof obj.propertyId === 'object' ? obj.propertyId : null,
    propertyId: obj.propertyId?._id ? String(obj.propertyId._id) : (obj.propertyId ? String(obj.propertyId) : null),
    version: obj.__v || 0,
  };
}

function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

// ---------------------------------------------------------------------------
// Overview / KPIs
// ---------------------------------------------------------------------------
export const getCrmOverview = handler(async (_req, res) => {
  const [totalContacts, openDeals, unreadAgg, referralCount, stageAgg] = await Promise.all([
    CrmContact.countDocuments({}),
    CrmDeal.countDocuments({ status: 'open' }),
    CrmContact.aggregate([{ $group: { _id: null, unread: { $sum: '$unreadCount' } } }]),
    CrmContact.countDocuments({ referralSource: { $ne: null } }),
    CrmDeal.aggregate([
      { $group: { _id: '$stage', count: { $sum: 1 }, value: { $sum: '$value' } } },
    ]),
  ]);

  const stageSummary = {};
  let pipelineValue = 0;
  let wonValue = 0;
  for (const stage of CRM_DEAL_STAGES) stageSummary[stage] = { count: 0, value: 0 };
  for (const row of stageAgg) {
    if (stageSummary[row._id]) {
      stageSummary[row._id] = { count: row.count, value: row.value };
    }
    if (!['won', 'lost'].includes(row._id)) pipelineValue += row.value;
    if (row._id === 'won') wonValue += row.value;
  }

  res.json({
    success: true,
    overview: {
      totalContacts,
      openDeals,
      pipelineValue,
      wonValue,
      unreadConversations: unreadAgg[0]?.unread || 0,
      adReferrals: referralCount,
      stageSummary,
    },
  });
});

// ---------------------------------------------------------------------------
// Contacts CRUD + Bulk CSV/JSON Import
// ---------------------------------------------------------------------------
export const listCrmContacts = handler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query, 20);
  const filter = {};
  if (req.query.source && SOURCES.includes(String(req.query.source))) {
    filter.source = String(req.query.source);
  }
  if (req.query.hasReferral === 'true') {
    filter.referralSource = { $ne: null };
  }
  if (req.query.tag) {
    filter.tags = String(req.query.tag).trim().toLowerCase();
  }
  if (req.query.search) {
    const rx = { $regex: escapeRegex(String(req.query.search).trim().slice(0, 120)), $options: 'i' };
    filter.$or = [{ name: rx }, { phone: rx }, { phoneNormalized: rx }, { email: rx }, { waUsername: rx }];
  }

  const [contacts, total] = await Promise.all([
    CrmContact.find(filter).sort({ lastMessageAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    CrmContact.countDocuments(filter),
  ]);

  res.json({ success: true, contacts, pagination: pageDTO(total, page, limit) });
});

export const getCrmContact = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Contact not found');
  const contact = await CrmContact.findById(req.params.id).lean();
  if (!contact) throw missing('Contact not found');
  const deals = await CrmDeal.find({ contactId: contact._id })
    .populate('propertyId', 'title location price availability')
    .sort({ updatedAt: -1 })
    .lean();
  res.json({ success: true, contact, deals: deals.map(serializeDeal) });
});

export const createCrmContact = handler(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 160);
  if (!name) return res.status(400).json({ success: false, message: 'Contact name is required' });

  const phoneNormalized = normalizeLeadPhone(req.body?.phone || '');
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 160);
  const source = SOURCES.includes(req.body?.source) ? req.body.source : 'manual';

  if (phoneNormalized) {
    const dup = await CrmContact.findOne({ phoneNormalized }).lean();
    if (dup) throw conflict('A contact with this phone number already exists');
  }

  const contact = await CrmContact.create({
    name,
    phone: phoneNormalized ? formatPhoneDisplay(phoneNormalized) : '',
    phoneNormalized,
    email,
    source,
    tags: sanitizeTags(req.body?.tags),
    notes: String(req.body?.notes || '').slice(0, 3000),
    referralSource: parseReferral(req.body?.referralSource),
    referralReceivedAt: req.body?.referralSource ? new Date() : null,
  });

  await audit(req, 'create_crm_contact', 'crm_contact', contact, { source });
  res.status(201).json({ success: true, contact });
});

export const updateCrmContact = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Contact not found');
  const contact = await CrmContact.findById(req.params.id);
  if (!contact) throw missing('Contact not found');

  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim().slice(0, 160);
    if (!name) return res.status(400).json({ success: false, message: 'Name cannot be empty' });
    contact.name = name;
  }
  if (req.body?.phone !== undefined) {
    const phoneNormalized = normalizeLeadPhone(req.body.phone);
    if (phoneNormalized && phoneNormalized !== contact.phoneNormalized) {
      const dup = await CrmContact.exists({ phoneNormalized, _id: { $ne: contact._id } });
      if (dup) throw conflict('Another contact already uses this phone number');
    }
    contact.phoneNormalized = phoneNormalized;
    contact.phone = phoneNormalized ? formatPhoneDisplay(phoneNormalized) : '';
  }
  if (req.body?.email !== undefined) contact.email = String(req.body.email).trim().toLowerCase().slice(0, 160);
  if (req.body?.source && SOURCES.includes(req.body.source)) contact.source = req.body.source;
  if (req.body?.tags !== undefined) contact.tags = sanitizeTags(req.body.tags);
  if (req.body?.notes !== undefined) contact.notes = String(req.body.notes).slice(0, 3000);

  await contact.save();
  await audit(req, 'update_crm_contact', 'crm_contact', contact, {});
  res.json({ success: true, contact });
});

export const deleteCrmContact = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Contact not found');
  const contact = await CrmContact.findById(req.params.id);
  if (!contact) throw missing('Contact not found');
  await Promise.all([
    CrmMessage.deleteMany({ contactId: contact._id }),
    CrmDeal.deleteMany({ contactId: contact._id }),
    CrmContact.deleteOne({ _id: contact._id }),
  ]);
  await audit(req, 'delete_crm_contact', 'crm_contact', contact, {});
  res.json({ success: true, message: 'Contact deleted' });
});

export const importCrmContacts = handler(async (req, res) => {
  const rows = Array.isArray(req.body?.contacts) ? req.body.contacts.slice(0, 500) : [];
  if (rows.length === 0) {
    return res.status(400).json({ success: false, message: 'Provide at least one contact row' });
  }

  let imported = 0;
  let skipped = 0;
  const errors = [];

  for (let i = 0; i < rows.length; i += 1) {
    const raw = rows[i] || {};
    const phoneNormalized = normalizeLeadPhone(String(raw.phone || ''));
    const name = String(raw.name || '').trim().slice(0, 160) || formatPhoneDisplay(phoneNormalized);
    const email = String(raw.email || '').trim().toLowerCase().slice(0, 160);
    const source = SOURCES.includes(raw.source) ? raw.source : 'manual';

    if (!name) {
      skipped += 1;
      errors.push(`Row ${i + 1}: missing name and phone`);
      continue;
    }

    try {
      if (phoneNormalized) {
        const exists = await CrmContact.exists({ phoneNormalized });
        if (exists) {
          skipped += 1;
          continue;
        }
      }
      await CrmContact.create({
        name,
        phone: phoneNormalized ? formatPhoneDisplay(phoneNormalized) : '',
        phoneNormalized,
        email,
        source,
        tags: sanitizeTags(Array.isArray(raw.tags) ? raw.tags : String(raw.tags || '').split(',')),
        notes: String(raw.notes || '').slice(0, 3000),
      });
      imported += 1;
    } catch {
      skipped += 1;
      errors.push(`Row ${i + 1}: duplicate or invalid data`);
    }
  }

  await audit(req, 'import_crm_contacts', 'crm_contact', null, { imported, skipped });
  res.json({ success: true, imported, skipped, errors: errors.slice(0, 20) });
});

// ---------------------------------------------------------------------------
// Conversations & Messages (Shared Inbox)
// ---------------------------------------------------------------------------
export const listCrmConversations = handler(async (req, res) => {
  const filter = {};
  if (req.query.unreadOnly === 'true') filter.unreadCount = { $gt: 0 };
  if (req.query.source && SOURCES.includes(String(req.query.source))) filter.source = String(req.query.source);
  if (req.query.search) {
    const rx = { $regex: escapeRegex(String(req.query.search).trim().slice(0, 120)), $options: 'i' };
    filter.$or = [{ name: rx }, { phone: rx }, { waUsername: rx }, { lastMessagePreview: rx }];
  }

  const contacts = await CrmContact.find(filter)
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .limit(100)
    .lean();

  res.json({ success: true, conversations: contacts });
});

export const getCrmMessages = handler(async (req, res) => {
  if (!isValidObjectId(req.params.contactId)) throw missing('Contact not found');
  const contact = await CrmContact.findById(req.params.contactId);
  if (!contact) throw missing('Contact not found');

  const [messages, deals] = await Promise.all([
    CrmMessage.find({ contactId: contact._id }).sort({ rawTimestamp: 1, _id: 1 }).limit(300).lean(),
    CrmDeal.find({ contactId: contact._id })
      .populate('propertyId', 'title location price availability')
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  if (contact.unreadCount > 0) {
    contact.unreadCount = 0;
    await contact.save();
  }

  const windowOpen = Boolean(
    contact.lastInboundAt && (Date.now() - new Date(contact.lastInboundAt).getTime()) < TWENTY_FOUR_HOURS_MS,
  );

  res.json({
    success: true,
    contact: contact.toObject(),
    messages,
    deals: deals.map(serializeDeal),
    windowOpen,
  });
});

export const sendCrmMessage = handler(async (req, res) => {
  if (!isValidObjectId(req.params.contactId)) throw missing('Contact not found');
  const contact = await CrmContact.findById(req.params.contactId);
  if (!contact) throw missing('Contact not found');

  const body = String(req.body?.body || '').trim().slice(0, 4000);
  const templateName = String(req.body?.templateName || '').trim();
  const languageCode = String(req.body?.languageCode || 'en').trim() || 'en';
  const channel = ['whatsapp', 'internal'].includes(req.body?.channel) ? req.body.channel : 'whatsapp';

  if (!body && !templateName) {
    return res.status(400).json({ success: false, message: 'Message text or template name is required' });
  }

  let status = 'sent';
  let wamid = null;
  let errorMessage = '';
  let deliveryMode = 'internal';

  if (channel === 'whatsapp') {
    const config = await CrmConfig.findOne({ key: 'default' }).lean();
    const target = resolveContactSendTarget(contact);

    if (config?.phoneNumberId && config?.encryptedAccessToken && hasEncryptionKey() && target) {
      try {
        const accessToken = decryptSecret(config.encryptedAccessToken);
        const result = templateName
          ? await sendWhatsAppTemplate({
              phoneNumberId: config.phoneNumberId,
              accessToken,
              to: target.target,
              templateName,
              languageCode,
              apiVersion: config.metaApiVersion,
            })
          : await sendWhatsAppText({
              phoneNumberId: config.phoneNumberId,
              accessToken,
              to: target.target,
              body,
              apiVersion: config.metaApiVersion,
            });
        wamid = result.messageId;
        deliveryMode = 'meta_cloud_api';
      } catch (err) {
        status = 'failed';
        errorMessage = String(err?.message || 'Failed to send via WhatsApp Cloud API').slice(0, 500);
        deliveryMode = 'meta_cloud_api';
      }
    } else {
      // Dry-run / unconfigured mode: store cleanly so agent still sees the draft history.
      status = 'queued';
      deliveryMode = 'queued_local';
    }
  }

  const now = new Date();
  const message = await CrmMessage.create({
    contactId: contact._id,
    direction: 'outbound',
    channel,
    type: templateName ? 'template' : 'text',
    body: body || `Template: ${templateName}`,
    wamid,
    status,
    errorMessage,
    sentBy: req.admin?.email || 'admin',
    rawTimestamp: now,
  });

  contact.lastMessagePreview = (body || `Template: ${templateName}`).slice(0, 200);
  contact.lastMessageAt = now;
  await contact.save();

  res.status(201).json({ success: true, message, deliveryMode });
});

// ---------------------------------------------------------------------------
// Deals / Kanban Pipeline
// ---------------------------------------------------------------------------
export const listCrmDeals = handler(async (req, res) => {
  const filter = {};
  if (req.query.stage && CRM_DEAL_STAGES.includes(String(req.query.stage))) {
    filter.stage = String(req.query.stage);
  }
  if (req.query.source && SOURCES.includes(String(req.query.source))) {
    filter.source = String(req.query.source);
  }
  if (req.query.search) {
    const rx = { $regex: escapeRegex(String(req.query.search).trim().slice(0, 120)), $options: 'i' };
    filter.title = rx;
  }

  const deals = await CrmDeal.find(filter)
    .populate('contactId', 'name phone waUsername email source referralSource referralReceivedAt unreadCount')
    .populate('propertyId', 'title location price availability')
    .sort({ position: 1, updatedAt: -1 })
    .lean();

  res.json({ success: true, deals: deals.map(serializeDeal) });
});

export const createCrmDeal = handler(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 180);
  const contactId = req.body?.contactId;
  if (!title) return res.status(400).json({ success: false, message: 'Deal title is required' });
  if (!isValidObjectId(contactId)) return res.status(400).json({ success: false, message: 'Valid contactId is required' });

  const contact = await CrmContact.findById(contactId).lean();
  if (!contact) throw missing('Contact not found');

  const stage = CRM_DEAL_STAGES.includes(req.body?.stage) ? req.body.stage : 'new';
  const propertyId = isValidObjectId(req.body?.propertyId) ? req.body.propertyId : null;
  const purpose = PURPOSES.includes(req.body?.purpose) ? req.body.purpose : 'sale';
  const source = SOURCES.includes(req.body?.source) ? req.body.source : contact.source;

  const deal = await CrmDeal.create({
    title,
    contactId: contact._id,
    propertyId,
    stage,
    status: stageToStatus(stage),
    value: Math.max(0, Number(req.body?.value) || 0),
    purpose,
    source,
    expectedCloseDate: req.body?.expectedCloseDate ? new Date(req.body.expectedCloseDate) : null,
    notes: String(req.body?.notes || '').slice(0, 2000),
    lastMovedAt: new Date(),
  });

  const populated = await CrmDeal.findById(deal._id)
    .populate('contactId', 'name phone waUsername email source referralSource referralReceivedAt unreadCount')
    .populate('propertyId', 'title location price availability')
    .lean();

  await audit(req, 'create_crm_deal', 'crm_deal', deal, { stage, source });
  res.status(201).json({ success: true, deal: serializeDeal(populated) });
});

export const updateCrmDeal = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Deal not found');
  const existing = await CrmDeal.findById(req.params.id);
  if (!existing) throw missing('Deal not found');

  if (req.body?.expectedVersion !== undefined && Number(req.body.expectedVersion) !== (existing.__v || 0)) {
    throw conflict('Deal changed in another tab. Refresh and retry.');
  }

  const updates = {};
  if (req.body?.title !== undefined) {
    const title = String(req.body.title).trim().slice(0, 180);
    if (!title) return res.status(400).json({ success: false, message: 'Deal title cannot be empty' });
    updates.title = title;
  }
  if (req.body?.stage && CRM_DEAL_STAGES.includes(req.body.stage)) {
    updates.stage = req.body.stage;
    updates.status = stageToStatus(req.body.stage);
    if (req.body.stage !== existing.stage) updates.lastMovedAt = new Date();
  }
  if (req.body?.value !== undefined) updates.value = Math.max(0, Number(req.body.value) || 0);
  if (req.body?.purpose && PURPOSES.includes(req.body.purpose)) updates.purpose = req.body.purpose;
  if (req.body?.propertyId !== undefined) {
    updates.propertyId = isValidObjectId(req.body.propertyId) ? req.body.propertyId : null;
  }
  if (req.body?.expectedCloseDate !== undefined) {
    updates.expectedCloseDate = req.body.expectedCloseDate ? new Date(req.body.expectedCloseDate) : null;
  }
  if (req.body?.notes !== undefined) updates.notes = String(req.body.notes).slice(0, 2000);
  if (req.body?.position !== undefined) updates.position = Number(req.body.position) || 0;

  const updated = await CrmDeal.findOneAndUpdate(
    { _id: existing._id, __v: existing.__v },
    { $set: updates, $inc: { __v: 1 } },
    { new: true },
  )
    .populate('contactId', 'name phone waUsername email source referralSource referralReceivedAt unreadCount')
    .populate('propertyId', 'title location price availability')
    .lean();

  if (!updated) throw conflict('Deal changed. Refresh and retry.');
  await audit(req, 'update_crm_deal', 'crm_deal', updated, { previousStage: existing.stage, newStage: updated.stage });
  res.json({ success: true, deal: serializeDeal(updated) });
});

export const deleteCrmDeal = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Deal not found');
  const deal = await CrmDeal.findByIdAndDelete(req.params.id);
  if (!deal) throw missing('Deal not found');
  await audit(req, 'delete_crm_deal', 'crm_deal', deal, {});
  res.json({ success: true, message: 'Deal deleted' });
});

// ---------------------------------------------------------------------------
// Promote Website Lead (Form) into CRM Contact + Pipeline Deal
// ---------------------------------------------------------------------------
export const promoteWebsiteLead = handler(async (req, res) => {
  const leadId = req.body?.leadId;
  if (!isValidObjectId(leadId)) throw missing('Website inquiry not found');
  const lead = await Form.findById(leadId).lean();
  if (!lead) throw missing('Website inquiry not found');

  const phoneNormalized = normalizeLeadPhone(lead.phone || '');
  let contact = await CrmContact.findOne({
    $or: [
      { sourceLeadId: lead._id },
      ...(phoneNormalized ? [{ phoneNormalized }] : []),
      ...(lead.email ? [{ email: lead.email.toLowerCase() }] : []),
    ],
  });

  if (!contact) {
    contact = await CrmContact.create({
      name: lead.name,
      phone: phoneNormalized ? formatPhoneDisplay(phoneNormalized) : (lead.phone || ''),
      phoneNormalized,
      email: (lead.email || '').toLowerCase(),
      source: 'website',
      tags: ['website-inquiry'],
      notes: lead.adminNote || '',
      sourceLeadId: lead._id,
      lastMessagePreview: String(lead.message || '').slice(0, 200),
      lastMessageAt: lead.createdAt || new Date(),
      lastInboundAt: lead.createdAt || new Date(),
    });
    await CrmMessage.create({
      contactId: contact._id,
      direction: 'inbound',
      channel: 'website',
      type: 'text',
      body: lead.message,
      status: 'delivered',
      rawTimestamp: lead.createdAt || new Date(),
    });
  }

  let deal = await CrmDeal.findOne({ contactId: contact._id, status: 'open' }).lean();
  if (!deal) {
    const created = await CrmDeal.create({
      title: `${lead.name} — Website Inquiry`,
      contactId: contact._id,
      stage: 'new',
      status: 'open',
      source: 'website',
      notes: String(lead.message || '').slice(0, 1500),
      lastMovedAt: new Date(),
    });
    deal = created.toObject();
  }

  await audit(req, 'promote_lead_to_crm', 'crm_deal', deal, { leadId: String(lead._id) });
  res.status(201).json({ success: true, contact, deal });
});

// ---------------------------------------------------------------------------
// Quick Replies
// ---------------------------------------------------------------------------
export const listQuickReplies = handler(async (_req, res) => {
  const quickReplies = await CrmQuickReply.find({}).sort({ category: 1, title: 1 }).lean();
  res.json({ success: true, quickReplies });
});

export const createQuickReply = handler(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 80);
  const body = String(req.body?.body || '').trim().slice(0, 2000);
  if (!title || !body) {
    return res.status(400).json({ success: false, message: 'Title and message body are required' });
  }
  const quickReply = await CrmQuickReply.create({
    title,
    shortcut: String(req.body?.shortcut || '').trim().replace(/^\//, '').toLowerCase().slice(0, 40),
    body,
    category: String(req.body?.category || 'General').trim().slice(0, 40) || 'General',
  });
  res.status(201).json({ success: true, quickReply });
});

export const deleteQuickReply = handler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw missing('Quick reply not found');
  const deleted = await CrmQuickReply.findByIdAndDelete(req.params.id);
  if (!deleted) throw missing('Quick reply not found');
  res.json({ success: true, message: 'Quick reply deleted' });
});

// ---------------------------------------------------------------------------
// WhatsApp Cloud API Settings (AES-256-GCM encrypted token storage)
// ---------------------------------------------------------------------------
function safeConfigDTO(config) {
  return {
    phoneNumberId: config?.phoneNumberId || '',
    wabaId: config?.wabaId || '',
    displayPhoneNumber: config?.displayPhoneNumber || '',
    verifiedName: config?.verifiedName || '',
    qualityRating: config?.qualityRating || '',
    hasAccessToken: Boolean(config?.encryptedAccessToken),
    tokenHint: config?.tokenHint || '',
    hasVerifyToken: Boolean(config?.verifyTokenHash || process.env.WHATSAPP_VERIFY_TOKEN),
    hasAppSecret: Boolean(process.env.META_APP_SECRET),
    hasEncryptionKey: hasEncryptionKey(),
    hasLeadWebhookSecret: Boolean(process.env.CRM_LEAD_WEBHOOK_SECRET),
    metaApiVersion: config?.metaApiVersion || process.env.META_API_VERSION || 'v21.0',
    webhookEnabled: config ? config.webhookEnabled !== false : true,
    autoCreateDeals: config ? config.autoCreateDeals !== false : true,
    lastWebhookAt: config?.lastWebhookAt || null,
    lastVerifiedAt: config?.lastVerifiedAt || null,
  };
}

export const getCrmConfig = handler(async (_req, res) => {
  const config = await CrmConfig.findOne({ key: 'default' }).lean();
  res.json({ success: true, config: safeConfigDTO(config) });
});

export const updateCrmConfig = handler(async (req, res) => {
  const existing = (await CrmConfig.findOne({ key: 'default' })) || new CrmConfig({ key: 'default' });

  if (req.body?.phoneNumberId !== undefined) existing.phoneNumberId = String(req.body.phoneNumberId).trim().slice(0, 64);
  if (req.body?.wabaId !== undefined) existing.wabaId = String(req.body.wabaId).trim().slice(0, 64);
  if (req.body?.metaApiVersion !== undefined) existing.metaApiVersion = String(req.body.metaApiVersion).trim().slice(0, 16) || 'v21.0';
  if (req.body?.webhookEnabled !== undefined) existing.webhookEnabled = Boolean(req.body.webhookEnabled);
  if (req.body?.autoCreateDeals !== undefined) existing.autoCreateDeals = Boolean(req.body.autoCreateDeals);

  if (req.body?.verifyToken) {
    existing.verifyTokenHash = hashToken(String(req.body.verifyToken).trim());
  }

  let plaintextToken = '';
  if (req.body?.accessToken) {
    if (!hasEncryptionKey()) {
      return res.status(400).json({
        success: false,
        message: 'Set ENCRYPTION_KEY (64 hex chars) in backend environment before storing a Meta access token.',
      });
    }
    plaintextToken = String(req.body.accessToken).trim();
    existing.encryptedAccessToken = encryptSecret(plaintextToken);
    existing.tokenHint = maskSecret(plaintextToken);
  }

  if (req.body?.verify && existing.phoneNumberId) {
    const tokenToUse = plaintextToken || (existing.encryptedAccessToken && hasEncryptionKey()
      ? decryptSecret(existing.encryptedAccessToken)
      : '');
    if (!tokenToUse) {
      return res.status(400).json({ success: false, message: 'Provide an access token to verify the phone number.' });
    }
    const info = await verifyPhoneNumber({
      phoneNumberId: existing.phoneNumberId,
      accessToken: tokenToUse,
      apiVersion: existing.metaApiVersion,
    });
    existing.displayPhoneNumber = info.display_phone_number || '';
    existing.verifiedName = info.verified_name || '';
    existing.qualityRating = info.quality_rating || '';
    existing.lastVerifiedAt = new Date();
  }

  await existing.save();
  await audit(req, 'update_crm_config', 'crm_config', existing, { verified: Boolean(req.body?.verify) });
  res.json({ success: true, config: safeConfigDTO(existing.toObject()) });
});
