// In-memory demo CRM state & routes mounted from api/demoRouter.js when MONGO_URI is unset.
import { pageDTO } from '../shared/contracts/index.js';

const CRM_DEAL_STAGES = ['new', 'contacted', 'site_visit', 'negotiation', 'won', 'lost'];
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const oid = (n) => String(n).padStart(24, '0');
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const daysFromNow = (offset, hour = 10) => {
  const d = new Date();
  d.setUTCHours(hour, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString();
};
const stageToStatus = (stage) => (stage === 'won' ? 'won' : stage === 'lost' ? 'lost' : 'open');
const normalizeDigits = (v) => String(v || '').replace(/\D/g, '');
const formatDisplayPhone = (digits) => {
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  return `+${digits}`;
};
const normalizeLeadPhone = (v) => {
  const d = normalizeDigits(v);
  return d.length === 10 && /^[6-9]/.test(d) ? `91${d}` : d;
};

export function createDemoCrmState(properties = []) {
  const propById = (id) => properties.find((p) => p._id === oid(id)) || null;

  const contacts = [
    {
      _id: oid('700001'),
      name: 'Rohan Deshmukh',
      phone: '+91 98204 51234',
      phoneNormalized: '919820451234',
      waUsername: null,
      email: 'rohan.deshmukh@example.com',
      source: 'instagram',
      tags: ['ad-referral', 'villa', 'hot-lead'],
      notes: 'Saw the Solstice Villa reel on Instagram. Prefers weekend site visits.',
      referralSource: {
        source_type: 'ad',
        source_id: 'ig_ad_991240',
        source_url: 'https://instagram.com/proppulse.in',
        headline: 'Solstice 4BHK Modern Pool Villa — Sarjapur Rd',
        body: 'Private pool, solar roof & landscaped lawn. Schedule a private tour.',
        media_type: 'video',
        ctwa_clid: 'ctwa_demo_solstice_4bhk_01',
      },
      referralReceivedAt: hoursAgo(3.5),
      lastMessagePreview: 'Yes! Can we schedule a site visit this Saturday at 11 AM?',
      lastMessageAt: hoursAgo(0.8),
      lastInboundAt: hoursAgo(0.8),
      unreadCount: 2,
      createdAt: hoursAgo(3.5),
      updatedAt: hoursAgo(0.8),
    },
    {
      _id: oid('700002'),
      name: 'Aditi Kulkarni',
      phone: '+91 97650 88219',
      phoneNormalized: '919765088219',
      waUsername: 'aditik',
      email: 'aditi.k@example.com',
      source: 'whatsapp',
      tags: ['rent', 'pune', '2bhk'],
      notes: 'Relocating to Pune next month. Budget ₹35k–₹45k/mo.',
      referralSource: null,
      referralReceivedAt: null,
      lastMessagePreview: 'Please share the floor plan and parking details.',
      lastMessageAt: hoursAgo(2.2),
      lastInboundAt: hoursAgo(2.2),
      unreadCount: 1,
      createdAt: daysFromNow(-3),
      updatedAt: hoursAgo(2.2),
    },
    {
      _id: oid('700003'),
      name: 'Karan Singhania',
      phone: '+91 98112 77004',
      phoneNormalized: '919811277004',
      waUsername: null,
      email: 'karan.singhania@example.com',
      source: 'instagram',
      tags: ['ad-referral', 'luxury', 'mumbai'],
      notes: 'Interested in Malabar Hill penthouse/mansion options for investment.',
      referralSource: {
        source_type: 'ad',
        source_id: 'ig_ad_992011',
        source_url: 'https://instagram.com/proppulse.in',
        headline: 'Chateau Imperial 6BHK Rooftop Mansion',
        body: 'Malabar Hill flagship estate with private rooftop pool & cabanas.',
        media_type: 'image',
        ctwa_clid: 'ctwa_demo_chateau_02',
      },
      referralReceivedAt: daysFromNow(-2),
      lastMessagePreview: 'Sent you the brochure and RERA summary over email.',
      lastMessageAt: hoursAgo(9),
      lastInboundAt: hoursAgo(12),
      unreadCount: 0,
      createdAt: daysFromNow(-2),
      updatedAt: hoursAgo(9),
    },
    {
      _id: oid('700004'),
      name: 'Neha Verma',
      phone: '+91 99001 44521',
      phoneNormalized: '919900144521',
      waUsername: null,
      email: 'neha.verma@example.com',
      source: 'website',
      tags: ['website-inquiry', 'first-time-buyer'],
      notes: 'Submitted inquiry from PropPulse website for Hinjewadi 1BHK.',
      referralSource: null,
      referralReceivedAt: null,
      lastMessagePreview: 'Is home loan pre-approval assistance available for this project?',
      lastMessageAt: daysFromNow(-1),
      lastInboundAt: daysFromNow(-1),
      unreadCount: 0,
      createdAt: daysFromNow(-4),
      updatedAt: daysFromNow(-1),
    },
    {
      _id: oid('700005'),
      name: 'Vikramaditya Rao',
      phone: '+91 98450 22310',
      phoneNormalized: '919845022310',
      waUsername: null,
      email: 'vikram.rao@example.com',
      source: 'whatsapp',
      tags: ['hyderabad', '3bhk', 'negotiation'],
      notes: 'Finalizing payment schedule for Palm Crest 3BHK.',
      referralSource: null,
      referralReceivedAt: null,
      lastMessagePreview: 'We are comfortable closing at ₹1.58 Cr if registration is this month.',
      lastMessageAt: hoursAgo(5),
      lastInboundAt: hoursAgo(5),
      unreadCount: 1,
      createdAt: daysFromNow(-9),
      updatedAt: hoursAgo(5),
    },
    {
      _id: oid('700006'),
      name: 'Siddharth Menon',
      phone: '+91 98901 66402',
      phoneNormalized: '919890166402',
      waUsername: null,
      email: 'siddharth.m@example.com',
      source: 'manual',
      tags: ['goa', 'villa', 'closed-won'],
      notes: 'Signed 12-month corporate lease for Assagao villa.',
      referralSource: null,
      referralReceivedAt: null,
      lastMessagePreview: 'Agreement signed! Thank you for the smooth handover.',
      lastMessageAt: daysFromNow(-5),
      lastInboundAt: daysFromNow(-5),
      unreadCount: 0,
      createdAt: daysFromNow(-18),
      updatedAt: daysFromNow(-5),
    },
  ];

  const messages = [
    { _id: oid('800001'), contactId: oid('700001'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Hi! I saw your Instagram reel for the Solstice 4BHK Modern Pool Villa. Is it still available?', status: 'read', rawTimestamp: hoursAgo(3.5) },
    { _id: oid('800002'), contactId: oid('700001'), direction: 'outbound', channel: 'whatsapp', type: 'text', body: 'Hello Rohan! Yes, Solstice 4BHK Villa on Sarjapur Road is available at ₹4.85 Cr. Would you like the brochure or a private tour?', status: 'read', sentBy: 'admin@example.com', rawTimestamp: hoursAgo(3.1) },
    { _id: oid('800003'), contactId: oid('700001'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Please share the plot size and possession timeline.', status: 'read', rawTimestamp: hoursAgo(1.2) },
    { _id: oid('800004'), contactId: oid('700001'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Yes! Can we schedule a site visit this Saturday at 11 AM?', status: 'delivered', rawTimestamp: hoursAgo(0.8) },

    { _id: oid('800005'), contactId: oid('700002'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Hello, looking for a 2BHK rental in Indiranagar or Koregaon Park around ₹40k.', status: 'read', rawTimestamp: hoursAgo(4) },
    { _id: oid('800006'), contactId: oid('700002'), direction: 'outbound', channel: 'whatsapp', type: 'text', body: 'Hi Aditi! Our Industrial Chic 2BHK Loft (₹38k/mo) and Bright 2BHK Family Flat (₹42k/mo) both match your budget.', status: 'delivered', sentBy: 'admin@example.com', rawTimestamp: hoursAgo(3) },
    { _id: oid('800007'), contactId: oid('700002'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Please share the floor plan and parking details.', status: 'delivered', rawTimestamp: hoursAgo(2.2) },

    { _id: oid('800008'), contactId: oid('700003'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Interested in Chateau Imperial Malabar Hill. Kindly share complete pricing sheet.', status: 'read', rawTimestamp: hoursAgo(12) },
    { _id: oid('800009'), contactId: oid('700003'), direction: 'outbound', channel: 'whatsapp', type: 'text', body: 'Sent you the brochure and RERA summary over email.', status: 'read', sentBy: 'admin@example.com', rawTimestamp: hoursAgo(9) },

    { _id: oid('800010'), contactId: oid('700004'), direction: 'inbound', channel: 'website', type: 'text', body: 'Is home loan pre-approval assistance available for this project?', status: 'read', rawTimestamp: daysFromNow(-1) },

    { _id: oid('800011'), contactId: oid('700005'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'We liked Palm Crest 3BHK on our second visit.', status: 'read', rawTimestamp: hoursAgo(7) },
    { _id: oid('800012'), contactId: oid('700005'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'We are comfortable closing at ₹1.58 Cr if registration is this month.', status: 'delivered', rawTimestamp: hoursAgo(5) },

    { _id: oid('800013'), contactId: oid('700006'), direction: 'inbound', channel: 'whatsapp', type: 'text', body: 'Agreement signed! Thank you for the smooth handover.', status: 'read', rawTimestamp: daysFromNow(-5) },
  ];

  const makeDeal = (id, title, contactId, propertyId, stage, value, purpose, source, expectedOffset, notes) => {
    const p = propertyId ? propById(propertyId) : null;
    return {
      _id: oid(id),
      title,
      contactId: oid(contactId),
      propertyId: p ? p._id : null,
      stage,
      status: stageToStatus(stage),
      value,
      purpose,
      source,
      position: 0,
      expectedCloseDate: expectedOffset !== null ? daysFromNow(expectedOffset) : null,
      notes,
      lastMovedAt: hoursAgo(6),
      createdAt: daysFromNow(-3),
      updatedAt: hoursAgo(6),
      version: 0,
    };
  };

  const deals = [
    makeDeal('900001', 'Solstice 4BHK Villa — IG Ad Lead', '700001', '200011', 'new', 48500000, 'sale', 'instagram', 18, 'Requested Saturday 11 AM site visit.'),
    makeDeal('900002', 'Hinjewadi 1BHK First Home', '700004', '200009', 'new', 3000000, 'sale', 'website', 25, 'Needs HDFC/ICICI loan assistance.'),
    makeDeal('900003', 'Indiranagar 2BHK Loft Rental', '700002', '200014', 'contacted', 38000, 'rent', 'whatsapp', 10, 'Sent two matching options.'),
    makeDeal('900004', 'Chateau Imperial 6BHK Estate', '700003', '200012', 'site_visit', 185000000, 'sale', 'instagram', 35, 'Brochure shared; awaiting chauffeur slot confirmation.'),
    makeDeal('900005', 'Palm Crest 3BHK Corner Unit', '700005', '200010', 'negotiation', 16500000, 'sale', 'whatsapp', 7, 'Buyer offered ₹1.58 Cr for fast registration.'),
    makeDeal('900006', 'Assagao Pool Villa Lease', '700006', '200016', 'won', 275000, 'rent', 'manual', -5, '12-month lease executed.'),
  ];

  const quickReplies = [
    { _id: oid('950001'), title: 'Greeting & Availability', shortcut: 'hello', category: 'General', body: 'Hello! Thank you for contacting PropPulse. This property is currently available — would you like to schedule a site visit or receive the floor plan?' },
    { _id: oid('950002'), title: 'Schedule Site Visit', shortcut: 'visit', category: 'Booking', body: 'We would be happy to arrange a private site visit. Please share your preferred date and time slot (10:00 AM – 6:00 PM IST).' },
    { _id: oid('950003'), title: 'Share Brochure Link', shortcut: 'brochure', category: 'Listings', body: 'You can browse all verified photos, pricing, and amenities at https://proppulse-blush.vercel.app/properties or call us directly at +91 73504 84629.' },
    { _id: oid('950004'), title: 'Home Loan Assistance', shortcut: 'loan', category: 'Finance', body: 'Yes! We work with leading banks to help you get fast home loan pre-approval. Would you like our advisor to give you a call?' },
  ];

  const config = {
    phoneNumberId: '',
    wabaId: '',
    displayPhoneNumber: '+91 73504 84629',
    verifiedName: 'PropPulse Demo (Not Connected)',
    qualityRating: 'GREEN',
    hasAccessToken: false,
    tokenHint: '',
    hasVerifyToken: false,
    hasAppSecret: false,
    hasEncryptionKey: false,
    hasLeadWebhookSecret: false,
    metaApiVersion: 'v21.0',
    webhookEnabled: true,
    autoCreateDeals: true,
    lastWebhookAt: hoursAgo(0.8),
    lastVerifiedAt: null,
  };

  return { contacts, messages, deals, quickReplies, config };
}

export function mountDemoCrmRoutes(app, { db, requireAdmin, pushLog }) {
  const crm = () => db().crm;
  const serializeDeal = (d) => {
    const contact = crm().contacts.find((c) => c._id === d.contactId) || null;
    const property = d.propertyId ? db().properties.find((p) => p._id === d.propertyId) || null : null;
    return {
      ...d,
      contact: contact ? {
        _id: contact._id,
        name: contact.name,
        phone: contact.phone,
        waUsername: contact.waUsername,
        email: contact.email,
        source: contact.source,
        referralSource: contact.referralSource,
        referralReceivedAt: contact.referralReceivedAt,
        unreadCount: contact.unreadCount,
      } : null,
      property: property ? {
        _id: property._id,
        title: property.title,
        location: property.location,
        price: property.price,
        availability: property.availability,
      } : null,
    };
  };

  app.get('/api/admin/crm/overview', requireAdmin, (_req, res) => {
    const stageSummary = {};
    for (const s of CRM_DEAL_STAGES) stageSummary[s] = { count: 0, value: 0 };
    let pipelineValue = 0;
    let wonValue = 0;
    let openDeals = 0;
    for (const d of crm().deals) {
      stageSummary[d.stage].count += 1;
      stageSummary[d.stage].value += Number(d.value) || 0;
      if (d.status === 'open') {
        openDeals += 1;
        pipelineValue += Number(d.value) || 0;
      }
      if (d.stage === 'won') wonValue += Number(d.value) || 0;
    }
    res.json({
      success: true,
      overview: {
        totalContacts: crm().contacts.length,
        openDeals,
        pipelineValue,
        wonValue,
        unreadConversations: crm().contacts.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
        adReferrals: crm().contacts.filter((c) => c.referralSource).length,
        stageSummary,
      },
    });
  });

  app.get('/api/admin/crm/contacts', requireAdmin, (req, res) => {
    let rows = [...crm().contacts].sort((a, b) => new Date(b.lastMessageAt || b.createdAt) - new Date(a.lastMessageAt || a.createdAt));
    if (req.query.source) rows = rows.filter((c) => c.source === req.query.source);
    if (req.query.hasReferral === 'true') rows = rows.filter((c) => Boolean(c.referralSource));
    if (req.query.search) {
      const s = String(req.query.search).toLowerCase();
      rows = rows.filter((c) => c.name.toLowerCase().includes(s) || c.phone.toLowerCase().includes(s) || (c.email || '').toLowerCase().includes(s));
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const slice = rows.slice((page - 1) * limit, page * limit);
    res.json({ success: true, contacts: slice, pagination: pageDTO(rows.length, page, limit) });
  });

  app.post('/api/admin/crm/contacts', requireAdmin, (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Contact name is required' });
    const phoneNormalized = normalizeLeadPhone(req.body?.phone || '');
    if (phoneNormalized && crm().contacts.some((c) => c.phoneNormalized === phoneNormalized)) {
      return res.status(409).json({ success: false, message: 'A contact with this phone number already exists' });
    }
    const now = new Date().toISOString();
    const contact = {
      _id: oid(Date.now()),
      name,
      phone: phoneNormalized ? formatDisplayPhone(phoneNormalized) : '',
      phoneNormalized,
      waUsername: null,
      email: String(req.body?.email || '').trim().toLowerCase(),
      source: req.body?.source || 'manual',
      tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
      notes: String(req.body?.notes || ''),
      referralSource: null,
      referralReceivedAt: null,
      lastMessagePreview: '',
      lastMessageAt: null,
      lastInboundAt: null,
      unreadCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    crm().contacts.unshift(contact);
    pushLog('create_crm_contact', 'crm_contact', contact.name);
    res.status(201).json({ success: true, contact });
  });

  app.get('/api/admin/crm/contacts/:id', requireAdmin, (req, res) => {
    const contact = crm().contacts.find((c) => c._id === req.params.id);
    if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
    const deals = crm().deals.filter((d) => d.contactId === contact._id).map(serializeDeal);
    res.json({ success: true, contact, deals });
  });

  app.put('/api/admin/crm/contacts/:id', requireAdmin, (req, res) => {
    const contact = crm().contacts.find((c) => c._id === req.params.id);
    if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
    if (req.body?.name !== undefined) contact.name = String(req.body.name).trim() || contact.name;
    if (req.body?.phone !== undefined) {
      const p = normalizeLeadPhone(req.body.phone);
      contact.phoneNormalized = p;
      contact.phone = p ? formatDisplayPhone(p) : '';
    }
    if (req.body?.email !== undefined) contact.email = String(req.body.email).trim().toLowerCase();
    if (req.body?.tags !== undefined) contact.tags = Array.isArray(req.body.tags) ? req.body.tags : [];
    if (req.body?.notes !== undefined) contact.notes = String(req.body.notes);
    contact.updatedAt = new Date().toISOString();
    res.json({ success: true, contact });
  });

  app.delete('/api/admin/crm/contacts/:id', requireAdmin, (req, res) => {
    const idx = crm().contacts.findIndex((c) => c._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Contact not found' });
    crm().contacts.splice(idx, 1);
    db().crm.messages = crm().messages.filter((m) => m.contactId !== req.params.id);
    db().crm.deals = crm().deals.filter((d) => d.contactId !== req.params.id);
    res.json({ success: true, message: 'Contact deleted (demo mode)' });
  });

  app.post('/api/admin/crm/contacts/import', requireAdmin, (req, res) => {
    const rows = Array.isArray(req.body?.contacts) ? req.body.contacts : [];
    let imported = 0;
    let skipped = 0;
    const now = new Date().toISOString();
    for (const r of rows) {
      const phoneNormalized = normalizeLeadPhone(r?.phone || '');
      const name = String(r?.name || '').trim() || formatDisplayPhone(phoneNormalized);
      if (!name || (phoneNormalized && crm().contacts.some((c) => c.phoneNormalized === phoneNormalized))) {
        skipped += 1;
        continue;
      }
      crm().contacts.unshift({
        _id: oid(Date.now() + imported),
        name,
        phone: phoneNormalized ? formatDisplayPhone(phoneNormalized) : '',
        phoneNormalized,
        waUsername: null,
        email: String(r?.email || '').trim().toLowerCase(),
        source: r?.source || 'manual',
        tags: Array.isArray(r?.tags) ? r.tags : String(r?.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
        notes: String(r?.notes || ''),
        referralSource: null,
        referralReceivedAt: null,
        lastMessagePreview: '',
        lastMessageAt: null,
        lastInboundAt: null,
        unreadCount: 0,
        createdAt: now,
        updatedAt: now,
      });
      imported += 1;
    }
    res.json({ success: true, imported, skipped, errors: [] });
  });

  app.get('/api/admin/crm/conversations', requireAdmin, (req, res) => {
    let rows = [...crm().contacts].sort((a, b) => new Date(b.lastMessageAt || b.createdAt) - new Date(a.lastMessageAt || a.createdAt));
    if (req.query.unreadOnly === 'true') rows = rows.filter((c) => c.unreadCount > 0);
    if (req.query.source) rows = rows.filter((c) => c.source === req.query.source);
    if (req.query.search) {
      const s = String(req.query.search).toLowerCase();
      rows = rows.filter((c) => c.name.toLowerCase().includes(s) || c.phone.toLowerCase().includes(s) || (c.lastMessagePreview || '').toLowerCase().includes(s));
    }
    res.json({ success: true, conversations: rows });
  });

  app.get('/api/admin/crm/conversations/:contactId/messages', requireAdmin, (req, res) => {
    const contact = crm().contacts.find((c) => c._id === req.params.contactId);
    if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
    contact.unreadCount = 0;
    const messages = crm().messages
      .filter((m) => m.contactId === contact._id)
      .sort((a, b) => new Date(a.rawTimestamp) - new Date(b.rawTimestamp));
    const deals = crm().deals.filter((d) => d.contactId === contact._id).map(serializeDeal);
    const windowOpen = Boolean(contact.lastInboundAt && Date.now() - new Date(contact.lastInboundAt).getTime() < TWENTY_FOUR_HOURS_MS);
    res.json({ success: true, contact, messages, deals, windowOpen });
  });

  app.post('/api/admin/crm/conversations/:contactId/send', requireAdmin, (req, res) => {
    const contact = crm().contacts.find((c) => c._id === req.params.contactId);
    if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ success: false, message: 'Message body is required' });
    const now = new Date().toISOString();
    const message = {
      _id: oid(Date.now()),
      contactId: contact._id,
      direction: 'outbound',
      channel: req.body?.channel === 'internal' ? 'internal' : 'whatsapp',
      type: 'text',
      body,
      status: req.body?.channel === 'internal' ? 'sent' : 'queued',
      sentBy: 'admin@example.com',
      rawTimestamp: now,
    };
    crm().messages.push(message);
    contact.lastMessagePreview = body.slice(0, 200);
    contact.lastMessageAt = now;
    res.status(201).json({ success: true, message, deliveryMode: 'queued_local' });
  });

  app.get('/api/admin/crm/deals', requireAdmin, (req, res) => {
    let rows = [...crm().deals];
    if (req.query.stage) rows = rows.filter((d) => d.stage === req.query.stage);
    if (req.query.source) rows = rows.filter((d) => d.source === req.query.source);
    if (req.query.search) {
      const s = String(req.query.search).toLowerCase();
      rows = rows.filter((d) => d.title.toLowerCase().includes(s));
    }
    res.json({ success: true, deals: rows.map(serializeDeal) });
  });

  app.post('/api/admin/crm/deals', requireAdmin, (req, res) => {
    const title = String(req.body?.title || '').trim();
    const contact = crm().contacts.find((c) => c._id === req.body?.contactId);
    if (!title || !contact) return res.status(400).json({ success: false, message: 'Title and valid contact are required' });
    const stage = CRM_DEAL_STAGES.includes(req.body?.stage) ? req.body.stage : 'new';
    const now = new Date().toISOString();
    const deal = {
      _id: oid(Date.now()),
      title,
      contactId: contact._id,
      propertyId: req.body?.propertyId || null,
      stage,
      status: stageToStatus(stage),
      value: Math.max(0, Number(req.body?.value) || 0),
      purpose: req.body?.purpose === 'rent' ? 'rent' : 'sale',
      source: req.body?.source || contact.source,
      position: 0,
      expectedCloseDate: req.body?.expectedCloseDate || null,
      notes: String(req.body?.notes || ''),
      lastMovedAt: now,
      createdAt: now,
      updatedAt: now,
      version: 0,
    };
    crm().deals.unshift(deal);
    pushLog('create_crm_deal', 'crm_deal', deal.title);
    res.status(201).json({ success: true, deal: serializeDeal(deal) });
  });

  app.put('/api/admin/crm/deals/:id', requireAdmin, (req, res) => {
    const deal = crm().deals.find((d) => d._id === req.params.id);
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found' });
    if (req.body?.title !== undefined) deal.title = String(req.body.title).trim() || deal.title;
    if (req.body?.stage && CRM_DEAL_STAGES.includes(req.body.stage)) {
      deal.stage = req.body.stage;
      deal.status = stageToStatus(req.body.stage);
      deal.lastMovedAt = new Date().toISOString();
    }
    if (req.body?.value !== undefined) deal.value = Math.max(0, Number(req.body.value) || 0);
    if (req.body?.purpose) deal.purpose = req.body.purpose === 'rent' ? 'rent' : 'sale';
    if (req.body?.propertyId !== undefined) deal.propertyId = req.body.propertyId || null;
    if (req.body?.expectedCloseDate !== undefined) deal.expectedCloseDate = req.body.expectedCloseDate || null;
    if (req.body?.notes !== undefined) deal.notes = String(req.body.notes);
    deal.updatedAt = new Date().toISOString();
    deal.version += 1;
    pushLog('update_crm_deal', 'crm_deal', deal.title);
    res.json({ success: true, deal: serializeDeal(deal) });
  });

  app.delete('/api/admin/crm/deals/:id', requireAdmin, (req, res) => {
    const idx = crm().deals.findIndex((d) => d._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Deal not found' });
    crm().deals.splice(idx, 1);
    res.json({ success: true, message: 'Deal deleted (demo mode)' });
  });

  app.post('/api/admin/crm/leads/promote', requireAdmin, (req, res) => {
    const lead = db().leads.find((l) => l._id === req.body?.leadId);
    if (!lead) return res.status(404).json({ success: false, message: 'Website inquiry not found' });
    const phoneNormalized = normalizeLeadPhone(lead.phone || '');
    let contact = crm().contacts.find((c) => (phoneNormalized && c.phoneNormalized === phoneNormalized) || (lead.email && c.email === lead.email.toLowerCase()));
    const now = new Date().toISOString();
    if (!contact) {
      contact = {
        _id: oid(Date.now()),
        name: lead.name,
        phone: phoneNormalized ? formatDisplayPhone(phoneNormalized) : (lead.phone || ''),
        phoneNormalized,
        waUsername: null,
        email: (lead.email || '').toLowerCase(),
        source: 'website',
        tags: ['website-inquiry'],
        notes: lead.adminNote || '',
        referralSource: null,
        referralReceivedAt: null,
        lastMessagePreview: String(lead.message || '').slice(0, 200),
        lastMessageAt: now,
        lastInboundAt: now,
        unreadCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      crm().contacts.unshift(contact);
      crm().messages.push({
        _id: oid(Date.now() + 1),
        contactId: contact._id,
        direction: 'inbound',
        channel: 'website',
        type: 'text',
        body: lead.message,
        status: 'delivered',
        rawTimestamp: now,
      });
    }
    let deal = crm().deals.find((d) => d.contactId === contact._id && d.status === 'open');
    if (!deal) {
      deal = {
        _id: oid(Date.now() + 2),
        title: `${lead.name} — Website Inquiry`,
        contactId: contact._id,
        propertyId: null,
        stage: 'new',
        status: 'open',
        value: 0,
        purpose: 'sale',
        source: 'website',
        position: 0,
        expectedCloseDate: null,
        notes: lead.message,
        lastMovedAt: now,
        createdAt: now,
        updatedAt: now,
        version: 0,
      };
      crm().deals.unshift(deal);
    }
    res.status(201).json({ success: true, contact, deal });
  });

  app.get('/api/admin/crm/quick-replies', requireAdmin, (_req, res) => {
    res.json({ success: true, quickReplies: crm().quickReplies });
  });

  app.post('/api/admin/crm/quick-replies', requireAdmin, (req, res) => {
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!title || !body) return res.status(400).json({ success: false, message: 'Title and body are required' });
    const quickReply = {
      _id: oid(Date.now()),
      title,
      shortcut: String(req.body?.shortcut || '').trim().replace(/^\//, '').toLowerCase(),
      body,
      category: String(req.body?.category || 'General').trim(),
    };
    crm().quickReplies.push(quickReply);
    res.status(201).json({ success: true, quickReply });
  });

  app.delete('/api/admin/crm/quick-replies/:id', requireAdmin, (req, res) => {
    const idx = crm().quickReplies.findIndex((q) => q._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Quick reply not found' });
    crm().quickReplies.splice(idx, 1);
    res.json({ success: true, message: 'Quick reply deleted (demo mode)' });
  });

  app.get('/api/admin/crm/config', requireAdmin, (_req, res) => {
    res.json({ success: true, config: crm().config });
  });

  app.put('/api/admin/crm/config', requireAdmin, (req, res) => {
    if (req.body?.phoneNumberId !== undefined) crm().config.phoneNumberId = String(req.body.phoneNumberId).trim();
    if (req.body?.wabaId !== undefined) crm().config.wabaId = String(req.body.wabaId).trim();
    if (req.body?.metaApiVersion !== undefined) crm().config.metaApiVersion = String(req.body.metaApiVersion).trim() || 'v21.0';
    if (req.body?.webhookEnabled !== undefined) crm().config.webhookEnabled = Boolean(req.body.webhookEnabled);
    if (req.body?.autoCreateDeals !== undefined) crm().config.autoCreateDeals = Boolean(req.body.autoCreateDeals);
    if (req.body?.accessToken) {
      crm().config.hasAccessToken = true;
      crm().config.tokenHint = `${String(req.body.accessToken).slice(0, 4)}••••${String(req.body.accessToken).slice(-4)}`;
    }
    res.json({ success: true, config: crm().config });
  });
}
