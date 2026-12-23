// Lightweight in-memory demo API mounted ONLY when MONGO_URI is unset on Vercel.
// Automatically bypassed the moment a real MONGO_URI is configured.
import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { pageDTO } from '../shared/contracts/index.js';
import { createDemoCrmState, mountDemoCrmRoutes } from './demoCrm.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'proppulse-demo-secret-key';
const ADMIN_EMAIL = () => (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
const ADMIN_PASSWORD = () => process.env.ADMIN_PASSWORD || 'PropPulseAdmin2026!';
const SITE_URL = () => (process.env.WEBSITE_URL || 'https://proppulse-blush.vercel.app').replace(/\/$/, '');

const oid = (n) => String(n).padStart(24, '0');
const daysFromNow = (offset, hour = 10) => {
  const d = new Date();
  d.setUTCHours(hour, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString();
};
const bookingSlot = (offset, time) => {
  const day = daysFromNow(offset, 0).slice(0, 10);
  const startsAt = new Date(`${day}T${time}:00+05:30`);
  return {
    date: `${day}T00:00:00.000Z`,
    time,
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 3600000).toISOString(),
    timeZone: 'Asia/Kolkata',
  };
};

function createDemoState() {
  const site = SITE_URL();
  const demoImg = (n) => `${site}/demo-listings/home-${n}.jpg`;
  const reImg = (name) => `${site}/real-estate-listings/${name}`;

  const users = [
    { _id: oid('100001'), name: 'Demo User', email: 'demo@example.com', phone: '+91 73504 84629', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-28), lastActive: daysFromNow(0) },
    { _id: oid('100002'), name: 'Aarav Mehta', email: 'aarav.mehta@example.com', phone: '+91 98200 00101', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-26), lastActive: daysFromNow(-1) },
    { _id: oid('100003'), name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '+91 98200 00102', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-21), lastActive: daysFromNow(-2) },
    { _id: oid('100004'), name: 'Rohan Kulkarni', email: 'rohan.kulkarni@example.com', phone: '+91 98200 00103', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-17), lastActive: daysFromNow(-1) },
    { _id: oid('100005'), name: 'Ananya Nair', email: 'ananya.nair@example.com', phone: '+91 98200 00104', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-13), lastActive: daysFromNow(-3) },
    { _id: oid('100006'), name: 'Vikram Reddy', email: 'vikram.reddy@example.com', phone: '+91 98200 00105', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-9), lastActive: daysFromNow(-2) },
    { _id: oid('100007'), name: 'Sneha Patel', email: 'sneha.patel@example.com', phone: '+91 98200 00106', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-6), lastActive: daysFromNow(-1) },
    { _id: oid('100008'), name: 'Kabir Malhotra', email: 'kabir.malhotra@example.com', phone: '+91 98200 00107', status: 'active', isEmailVerified: true, createdAt: daysFromNow(-4), lastActive: daysFromNow(0) },
    { _id: oid('100009'), name: 'Meera Iyer', email: 'meera.iyer@example.com', phone: '+91 98200 00108', status: 'suspended', suspendReason: 'Duplicate spam inquiry flagged during review', suspendedAt: daysFromNow(-1), suspendedUntil: daysFromNow(7), suspendedBy: ADMIN_EMAIL(), isEmailVerified: true, createdAt: daysFromNow(-2), lastActive: daysFromNow(-2) },
  ].map(u => ({ ...u, updatedAt: u.createdAt, version: 0, password: u.email === 'demo@example.com' ? 'Demo12345!' : 'Demo12345!' }));

  const makeProp = (id, fields, owner = null) => ({
    _id: oid(id),
    marketStatus: 'available',
    status: 'active',
    phone: '+91 73504 84629',
    googleMapLink: '',
    purpose: fields.availability,
    postedBy: owner ? owner._id : null,
    owner: owner ? { _id: owner._id, name: owner.name, email: owner.email } : null,
    ownerId: owner ? owner._id : null,
    rejectionReason: '',
    expiresAt: null,
    createdAt: daysFromNow(-Number(String(id).slice(-2)) || -1),
    updatedAt: daysFromNow(-1),
    publishedAt: fields.status === 'pending' || fields.status === 'rejected' ? null : daysFromNow(-2),
    version: 0,
    ...fields,
  });

  const properties = [
    // REAL-E-STATE Rent (₹10k -> ₹2.75L/mo)
    makeProp('200016', { title: 'Cliffside Stone 3BHK Infinity Pool Villa', location: 'Assagao, North Goa, Goa', price: 275000, beds: 3, baths: 4, sqft: 3100, type: 'Villa', availability: 'rent', image: [reImg('r21.avif')], amenities: ['Infinity pool', 'Hill view', 'Sun deck', 'Garden', 'Private parking'], description: 'Handcrafted stone villa perched above lush coastal hills with a timber pool deck, curved infinity pool, loungers, and shaded pergola terrace.' }),
    makeProp('200015', { title: 'Eucalyptus Grove 4BHK Timber House', location: 'Jubilee Hills, Hyderabad, Telangana', price: 195000, beds: 4, baths: 4, sqft: 3600, type: 'House', availability: 'rent', image: [reImg('bannerimage.avif')], amenities: ['Private lawn', 'Outdoor dining patio', 'Parking', 'Garden', 'Security'], description: 'Architectural two-story timber-and-slate home wrapped around a mature shade tree with a covered alfresco dining deck.' }),
    makeProp('200014', { title: 'Industrial Chic 2BHK Loft Apartment', location: 'Indiranagar, Bengaluru, Karnataka', price: 38000, beds: 2, baths: 2, sqft: 1280, type: 'Flat', availability: 'rent', image: [reImg('r1.avif'), reImg('r12.avif')], amenities: ['Furnished', 'Modular kitchen', 'High ceilings', 'Wi-Fi ready', 'Parking'], description: 'Design-forward loft featuring exposed steel beams, timber ceiling cladding, an open modern kitchen, and a glass-partitioned bedroom suite.' }),
    makeProp('200013', { title: 'Compact 1RK Furnished Studio', location: 'Wakad, Pune, Maharashtra', price: 10000, beds: 1, baths: 1, sqft: 380, type: 'Studio', availability: 'rent', image: [reImg('r13.avif')], amenities: ['Furnished', 'Natural light', 'Security', 'Power backup', 'Water supply 24x7'], description: 'Clean, well-lit studio with breakfast counter seating, sleek flooring, and black-framed glass double doors near offices and transit.' }),
    // REAL-E-STATE Sale (₹30L -> ₹18.5 Cr)
    makeProp('200012', { title: 'Chateau Imperial 6BHK Rooftop Mansion', location: 'Malabar Hill, Mumbai, Maharashtra', price: 185000000, beds: 6, baths: 7, sqft: 7200, type: 'Villa', availability: 'sale', image: [reImg('r4.avif'), reImg('r41.avif'), reImg('r42.avif')], amenities: ['Rooftop pool', 'Private cabanas', 'Sky deck', 'Concierge', 'Elevator', 'Security'], description: 'Flagship classical-facade estate crowned by a resort-style rooftop swimming pool, draped poolside cabanas, and commanding skyline views.' }),
    makeProp('200011', { title: 'Solstice 4BHK Modern Pool Villa', location: 'Sarjapur Road, Bengaluru, Karnataka', price: 48500000, beds: 4, baths: 4, sqft: 3900, type: 'Villa', availability: 'sale', image: [reImg('r2.avif'), reImg('r22.avif')], amenities: ['Private pool', 'Solar power', 'Landscaped lawn', 'Smart home', 'Private parking'], description: 'Ultra-modern two-level villa featuring a wooden pool deck, rooftop solar array, hedged privacy lawn, and a wood-panelled master suite.' }),
    makeProp('200010', { title: 'Palm Crest 3BHK Corner Residence', location: 'Gachibowli, Hyderabad, Telangana', price: 16500000, beds: 3, baths: 3, sqft: 2100, type: 'Flat', availability: 'sale', image: [reImg('r3.avif')], amenities: ['Wraparound balcony', 'Gym', 'Lift', 'Landscaped garden', 'Covered parking'], description: 'Contemporary white-and-charcoal architectural residence with deep glass-railed balconies, palm-lined perimeter grounds, and spacious corner living.' }),
    makeProp('200009', { title: 'Sunlit 1BHK Balcony Apartment', location: 'Hinjewadi Phase 2, Pune, Maharashtra', price: 3000000, beds: 1, baths: 1, sqft: 580, type: 'Flat', availability: 'sale', image: [reImg('r31.avif')], amenities: ['Balcony', 'Lift', 'Covered parking', 'Power backup', 'Security'], description: 'Bright minimalist 1BHK apartment featuring floor-to-ceiling sliding doors opening onto a sunny palm-lined balcony near Pune IT hubs.' }),
    // Original starter listings
    makeProp('200008', { title: 'Garden Courtyard 3BHK Duplex (Owner Submission)', location: 'Bopal, Ahmedabad, Gujarat', price: 11500000, beds: 3, baths: 3, sqft: 2050, type: 'House', availability: 'sale', image: [demoImg(2)], amenities: ['Garden', 'Parking', 'Security', 'Modular kitchen'], description: 'Approved owner-listed duplex with private courtyard garden and covered dual parking.' }, users[2]),
    makeProp('200007', { title: 'Modern Studio near Metro', location: 'Saket, New Delhi, Delhi', price: 28000, beds: 1, baths: 1, sqft: 520, type: 'Studio', availability: 'rent', image: [demoImg(7)], amenities: ['Furnished', 'Metro nearby', 'Security'], description: 'Modern Studio near Metro. Sample verified listing.' }),
    makeProp('200006', { title: 'Bright 2BHK Family Flat', location: 'Koregaon Park, Pune, Maharashtra', price: 42000, beds: 2, baths: 2, sqft: 1050, type: 'Flat', availability: 'rent', image: [demoImg(6)], amenities: ['Lift', 'Parking', 'Power backup'], description: 'Bright 2BHK Family Flat. Sample verified listing.' }),
    makeProp('200005', { title: 'Heritage Bungalow, 6BHK', location: 'Boat Club Road, Chennai, Tamil Nadu', price: 45000000, beds: 6, baths: 6, sqft: 5500, type: 'House', availability: 'sale', image: [demoImg(5)], amenities: ['Courtyard', 'Parking', 'Garden'], description: 'Heritage Bungalow, 6BHK. Sample verified listing.' }),
    makeProp('200004', { title: 'Skyline Penthouse with City Views', location: 'Banjara Hills, Hyderabad, Telangana', price: 185000, beds: 4, baths: 4, sqft: 3600, type: 'Penthouse', availability: 'rent', image: [demoImg(4)], amenities: ['Terrace', 'Gym', 'Concierge'], description: 'Skyline Penthouse with City Views. Sample verified listing.' }),
    makeProp('200003', { title: 'The Glass Pavilion, 5BHK House', location: 'Whitefield, Bangalore, Karnataka', price: 61000000, beds: 5, baths: 5, sqft: 4800, type: 'House', availability: 'sale', image: [demoImg(3)], amenities: ['Pool', 'Garden', 'Home office'], description: 'The Glass Pavilion, 5BHK House. Sample verified listing.' }),
    makeProp('200002', { title: 'Desert Oasis, 4BHK Villa', location: 'Vastrapur, Ahmedabad, Gujarat', price: 27500000, beds: 4, baths: 4, sqft: 3200, type: 'Villa', availability: 'sale', image: [demoImg(2)], amenities: ['Garden', 'Parking', 'Security'], description: 'Desert Oasis, 4BHK Villa. Sample verified listing.' }),
    makeProp('200001', { title: 'Coastal Retreat, 3BHK Sea-Facing Flat', location: 'Marine Drive, Mumbai, Maharashtra', price: 42500000, beds: 3, baths: 3, sqft: 1900, type: 'Flat', availability: 'sale', image: [demoImg(1)], amenities: ['Sea view', 'Parking', 'Gym'], description: 'Coastal Retreat, 3BHK Sea-Facing Flat. Sample verified listing.' }),
    // Review queue items (hidden from public site)
    makeProp('200017', { title: 'Skyline View 2BHK Corner Flat (Owner Submission)', location: 'Baner, Pune, Maharashtra', price: 7800000, beds: 2, baths: 2, sqft: 1180, type: 'Flat', availability: 'sale', status: 'pending', image: [demoImg(6)], amenities: ['Balcony', 'Lift', 'Covered parking', 'Gym'], description: 'Well-maintained corner 2BHK on the 9th floor with unobstructed hill views and modular kitchen.' }, users[3]),
    makeProp('200018', { title: 'Cozy 1BHK near Tech Park (Owner Submission)', location: 'Electronic City Phase 1, Bengaluru, Karnataka', price: 16500, beds: 1, baths: 1, sqft: 560, type: 'Flat', availability: 'rent', status: 'pending', image: [reImg('r12.avif')], amenities: ['Semi-furnished', 'Power backup', 'Security', 'Lift'], description: 'Sunlit 1BHK flat 5 minutes from major IT campuses and metro feeder bus stop.' }, users[6]),
    makeProp('200019', { title: 'Riverfront 4BHK Penthouse Draft (Rejected)', location: 'Koregaon Park Annexe, Pune, Maharashtra', price: 34000000, beds: 4, baths: 4, sqft: 2950, type: 'Penthouse', availability: 'sale', status: 'rejected', rejectionReason: 'Please upload high-resolution interior photos and verify RERA registration number.', image: [demoImg(4)], amenities: ['Terrace', 'Parking', 'Lift'], description: 'Owner draft awaiting clearer ownership documentation and updated interior photographs.' }, users[7]),
  ];

  const byId = (id) => properties.find(p => p._id === oid(id));
  const snap = (p) => ({ title: p.title, location: p.location, image: p.image, phone: p.phone, unavailable: false });
  const cSnap = (u) => ({ name: u.name, email: u.email, phone: u.phone, unavailable: false });
  const makeAppt = (id, prop, user, offset, time, status, extra = {}) => ({
    _id: oid(id),
    propertyId: prop._id,
    userId: user._id,
    guestInfo: null,
    propertySnapshot: snap(prop),
    contactSnapshot: cSnap(user),
    ...bookingSlot(offset, time),
    status,
    meetingLink: extra.meetingLink || '',
    meetingPlatform: extra.meetingPlatform || 'other',
    notes: extra.notes || '',
    cancelReason: extra.cancelReason || '',
    feedback: extra.feedback || undefined,
    createdAt: daysFromNow(extra.createdDaysAgo ?? -2),
    updatedAt: daysFromNow(extra.createdDaysAgo ?? -2),
    version: 0,
  });

  const appointments = [
    makeAppt('300001', byId('200011'), users[1], 2, '11:00', 'pending', { notes: 'Family visit with interior architect.', createdDaysAgo: -1 }),
    makeAppt('300002', byId('200013'), users[0], 3, '14:00', 'pending', { notes: 'Checking commute distance and Wi-Fi setup.', createdDaysAgo: 0 }),
    makeAppt('300003', byId('200016'), users[5], 4, '16:00', 'pending', { notes: 'Interested in a 6-month corporate lease.', createdDaysAgo: -1 }),
    makeAppt('300004', byId('200012'), users[4], 1, '15:00', 'confirmed', { meetingLink: 'https://meet.google.com/build-estate-demo', meetingPlatform: 'google-meet', notes: 'NRI buyer joining remotely.', createdDaysAgo: -3 }),
    makeAppt('300005', byId('200014'), users[2], 5, '10:00', 'confirmed', { meetingLink: 'https://zoom.us/j/90000000102', meetingPlatform: 'zoom', notes: 'Want to measure living room for sofa.', createdDaysAgo: -2 }),
    makeAppt('300006', byId('200010'), users[3], 6, '09:00', 'confirmed', { meetingLink: 'https://meet.google.com/palm-crest-tour', meetingPlatform: 'google-meet', notes: 'Financing review with bank loan specialist.', createdDaysAgo: -4 }),
    makeAppt('300007', byId('200009'), users[7], -4, '11:00', 'completed', { notes: 'Checked sunlight and balcony ventilation.', feedback: { rating: 5, comment: 'Very smooth viewing experience!' }, createdDaysAgo: -8 }),
    makeAppt('300008', byId('200015'), users[0], -6, '14:00', 'completed', { notes: 'Loved the garden deck.', feedback: { rating: 5, comment: 'Property matched the photos completely.' }, createdDaysAgo: -11 }),
    makeAppt('300009', byId('200008'), users[4], -10, '10:00', 'completed', { notes: 'Verified parking and water storage.', feedback: { rating: 4, comment: 'Great layout and peaceful neighborhood.' }, createdDaysAgo: -15 }),
    makeAppt('300010', byId('200014'), users[6], -2, '16:00', 'cancelled', { cancelReason: 'Travel schedule changed; rebooking next weekend.', notes: 'Weekday slot cancelled.', createdDaysAgo: -5 }),
  ];

  const leads = [
    { _id: oid('400001'), name: 'Aarav Mehta', email: 'aarav.mehta@example.com', phone: '+91 98200 00101', message: 'Interested in scheduling a weekend site visit for Solstice 4BHK Modern Pool Villa.', status: 'new', adminNote: '', createdAt: daysFromNow(0), updatedAt: daysFromNow(0), version: 0 },
    { _id: oid('400002'), name: 'Divya Joshi', email: 'divya.joshi@example.com', phone: '+91 98200 00112', message: 'Looking for a furnished 2BHK on rent near Indiranagar under ₹45,000/month.', status: 'new', adminNote: '', createdAt: daysFromNow(-1), updatedAt: daysFromNow(-1), version: 0 },
    { _id: oid('400003'), name: 'Siddharth Rao', email: 'siddharth.rao@example.com', phone: '+91 98200 00113', message: 'Can you share floor plans for Palm Crest 3BHK Corner Residence in Gachibowli?', status: 'in_progress', adminNote: 'Brochure and floor plan sent; follow-up call tomorrow.', createdAt: daysFromNow(-3), updatedAt: daysFromNow(-2), version: 1 },
    { _id: oid('400004'), name: 'Neha Verma', email: 'neha.verma@example.com', phone: '+91 98200 00114', message: 'We want to list our 3BHK apartment in Baner, Pune for ₹88 Lakh.', status: 'in_progress', adminNote: 'Awaiting interior photos.', createdAt: daysFromNow(-5), updatedAt: daysFromNow(-3), version: 1 },
    { _id: oid('400005'), name: 'Arjun Kapoor', email: 'arjun.kapoor@example.com', phone: '+91 98200 00115', message: 'Requesting NRI buying details for Chateau Imperial 6BHK Rooftop Mansion.', status: 'resolved', adminNote: 'Completed virtual tour and introduced legal advisor.', createdAt: daysFromNow(-9), updatedAt: daysFromNow(-6), version: 1 },
    { _id: oid('400006'), name: 'Kavita Deshmukh', email: 'kavita.deshmukh@example.com', phone: '+91 98200 00116', message: 'Is the Compact 1RK Furnished Studio in Wakad pet-friendly?', status: 'resolved', adminNote: 'Confirmed availability and deposit terms.', createdAt: daysFromNow(-12), updatedAt: daysFromNow(-10), version: 1 },
  ];

  const subscribers = [
    ['500001', 'aarav.mehta@example.com', 'confirmed', 'footer_form', -24],
    ['500002', 'priya.sharma@example.com', 'confirmed', 'footer_form', -20],
    ['500003', 'rohan.kulkarni@example.com', 'confirmed', 'property_page', -16],
    ['500004', 'ananya.nair@example.com', 'confirmed', 'footer_form', -14],
    ['500005', 'vikram.reddy@example.com', 'confirmed', 'footer_form', -11],
    ['500006', 'sneha.patel@example.com', 'confirmed', 'footer_form', -8],
    ['500007', 'kabir.malhotra@example.com', 'confirmed', 'property_page', -5],
    ['500008', 'divya.joshi@example.com', 'confirmed', 'footer_form', -2],
    ['500009', 'siddharth.rao@example.com', 'pending', 'footer_form', -1],
    ['500010', 'kavita.deshmukh@example.com', 'unsubscribed', 'footer_form', -19],
  ].map(([id, email, status, consentSource, days]) => ({
    _id: oid(id), email, status, consentSource, consentVersion: 1,
    createdAt: daysFromNow(days), updatedAt: daysFromNow(days), version: 0,
    ...(status === 'confirmed' && { confirmedAt: daysFromNow(days) }),
    ...(status === 'unsubscribed' && { unsubscribedAt: daysFromNow(days) }),
  }));

  const logs = [
    ['600001', 'create_property', 'property', 'Chateau Imperial 6BHK Rooftop Mansion', -0.2],
    ['600002', 'create_property', 'property', 'Solstice 4BHK Modern Pool Villa', -0.4],
    ['600003', 'create_property', 'property', 'Sunlit 1BHK Balcony Apartment', -0.6],
    ['600004', 'approve_property', 'property', 'Garden Courtyard 3BHK Duplex (Owner Submission)', -1],
    ['600005', 'update_appointment', 'appointment', 'Chateau Imperial 6BHK Rooftop Mansion', -1.2],
    ['600006', 'create_property', 'property', 'Cliffside Stone 3BHK Infinity Pool Villa', -1.5],
    ['600007', 'update_lead', 'lead', 'Siddharth Rao', -1.8],
    ['600008', 'reject_property', 'property', 'Riverfront 4BHK Penthouse Draft (Rejected)', -2.3],
    ['600009', 'update_appointment', 'appointment', 'Sunlit 1BHK Balcony Apartment', -3.5],
    ['600010', 'update_user', 'user', 'Meera Iyer', -4.5],
    ['600011', 'create_property', 'property', 'Industrial Chic 2BHK Loft Apartment', -5.4],
    ['600012', 'create_property', 'property', 'Compact 1RK Furnished Studio', -6],
  ].map(([id, action, targetType, targetName, days]) => ({
    _id: oid(id), adminEmail: ADMIN_EMAIL(), actorType: 'admin', action, targetType, targetName,
    metadata: { demo: true }, ipAddress: '127.0.0.1', userAgent: 'PropPulse Demo',
    createdAt: daysFromNow(days), updatedAt: daysFromNow(days),
  }));

  const dailyVolumes = [8,11,9,14,16,12,10,15,19,17,21,24,18,22,26,29,25,31,28,34,30,36,39,33,41,44,38,46,52,49];
  const viewsLabels = Array.from({ length: 30 }, (_, i) => daysFromNow(i - 29, 0).slice(0, 10));
  const viewsData = {
    labels: viewsLabels,
    timeZone: 'UTC',
    datasets: [{ label: 'Property detail API requests', data: dailyVolumes, borderColor: '#0D9488', backgroundColor: 'rgba(13, 148, 136, 0.12)', tension: 0.4, fill: true }],
  };

  const crm = createDemoCrmState(properties);
  return { users, properties, appointments, leads, subscribers, logs, viewsData, crm };
}

let state = null;
const db = () => (state ||= createDemoState());
const publicUser = (u) => ({ _id: u._id, name: u.name, email: u.email, status: u.status, isEmailVerified: true, createdAt: u.createdAt });
const adminUser = (u) => {
  const { password, ...rest } = u;
  return rest;
};
const paginate = (items, query, defaultLimit = 20) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || defaultLimit));
  const slice = items.slice((page - 1) * limit, page * limit);
  return { slice, pagination: { ...pageDTO(items.length, page, limit), totalProperties: items.length, totalUsers: items.length, totalAppointments: items.length } };
};
const signToken = (payload, ttl = '2h') => jwt.sign(payload, JWT_SECRET(), { expiresIn: ttl, algorithm: 'HS256' });
const readToken = (req) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return null;
  try { return jwt.verify(h.slice(7), JWT_SECRET(), { algorithms: ['HS256'] }); } catch { return null; }
};
const setCookie = (res, name, val) => res.cookie(name, val, { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 7 * 86400000, path: '/' });
const pushLog = (action, targetType, targetName) => {
  db().logs.unshift({ _id: oid(Date.now()), adminEmail: ADMIN_EMAIL(), actorType: 'admin', action, targetType, targetName, metadata: { demo: true }, ipAddress: 'demo', userAgent: 'PropPulse Demo', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
};

const app = express();
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true, limit: '500kb' }));
app.use(cookieParser());

const requireUser = (req, res, next) => {
  const p = readToken(req);
  const user = p?.role === 'user' ? db().users.find(u => u._id === p.id) : null;
  if (!user) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
  req.user = user;
  next();
};
const requireAdmin = (req, res, next) => {
  const p = readToken(req);
  if (p?.role !== 'admin') return res.status(401).json({ success: false, code: 'INVALID_SESSION', message: 'Not authorized' });
  req.admin = { _id: oid('999999'), email: ADMIN_EMAIL(), role: 'admin' };
  next();
};

// Health
app.get(['/health', '/health/ready'], (_req, res) => res.json({ status: 'ok', mode: 'demo', database: 'in-memory-demo' }));

// Public properties
app.get('/api/products/list', (req, res) => {
  let rows = db().properties.filter(p => p.status === 'active');
  const q = req.query;
  if (q.search) {
    const s = String(q.search).toLowerCase();
    rows = rows.filter(p => p.title.toLowerCase().includes(s) || p.location.toLowerCase().includes(s) || p.description.toLowerCase().includes(s));
  }
  if (q.location) rows = rows.filter(p => p.location.toLowerCase().includes(String(q.location).toLowerCase()));
  if (q.type && q.type !== 'All') {
    const types = String(q.type).split(',').map(t => t.toLowerCase());
    rows = rows.filter(p => types.includes(p.type.toLowerCase()));
  }
  if (q.availability || q.purpose) {
    const purpose = String(q.purpose || q.availability).toLowerCase();
    rows = rows.filter(p => p.availability === purpose || p.purpose === purpose);
  }
  if (q.minPrice) rows = rows.filter(p => p.price >= Number(q.minPrice));
  if (q.maxPrice) rows = rows.filter(p => p.price <= Number(q.maxPrice));
  if (q.beds || q.bedrooms) rows = rows.filter(p => p.beds >= Number(q.beds || q.bedrooms));
  if (q.amenities) {
    const wanted = String(q.amenities).split(',').map(a => a.trim().toLowerCase()).filter(Boolean);
    rows = rows.filter(p => wanted.every(w => p.amenities.some(a => a.toLowerCase().includes(w))));
  }
  if (q.sort === 'price-low' || q.sortBy === 'price-asc') rows = [...rows].sort((a, b) => a.price - b.price);
  else if (q.sort === 'price-high' || q.sortBy === 'price-desc') rows = [...rows].sort((a, b) => b.price - a.price);
  const { slice, pagination } = paginate(rows, q, 20);
  res.json({ success: true, property: slice, properties: slice, pagination });
});
app.get('/api/products/single/:id', (req, res) => {
  const prop = db().properties.find(p => p._id === req.params.id);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  res.json({ success: true, property: prop });
});

// Public forms & newsletter
app.post('/api/forms/submit', (req, res) => {
  const name = String(req.body.name || 'Visitor').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const message = String(req.body.message || '').trim();
  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
  }
  const lead = { _id: oid(crypto.randomInt(410000, 499999)), name, email, phone, message, status: 'new', adminNote: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 0 };
  db().leads.unshift(lead);
  pushLog('new_lead', 'lead', lead.name);
  res.status(201).json({ success: true, lead, message: 'Thank you! Your inquiry has been received.' });
});
app.post('/api/news/newsdata', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ success: false, message: 'Email is required.' });
  if (!db().subscribers.some(s => s.email === email)) {
    db().subscribers.unshift({ _id: oid(crypto.randomInt(510000, 599999)), email, status: 'confirmed', consentSource: 'footer_form', consentVersion: 1, confirmedAt: new Date().toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 0 });
  }
  res.json({ success: true, message: 'Subscribed to PropPulse updates!' });
});
app.post('/api/news/confirm', (_req, res) => res.json({ success: true, message: 'Subscription confirmed.' }));
app.post('/api/news/unsubscribe', (_req, res) => res.json({ success: true, message: 'You have been unsubscribed.' }));

// Auth — User
app.post('/api/users/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const pw = String(req.body.password || '');
  const user = db().users.find(u => u.email === email);
  if (!user || pw !== user.password) return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  if (user.status === 'suspended') return res.status(403).json({ success: false, message: 'This account is suspended in the demo.' });
  const token = signToken({ id: user._id, role: 'user' });
  setCookie(res, 'user_refresh', token);
  res.json({ success: true, token, user: publicUser(user) });
});
app.post('/api/users/register', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (db().users.some(u => u.email === email)) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  const user = { _id: oid(crypto.randomInt(110000, 199999)), name: req.body.name || 'New User', email, phone: req.body.phone || '+91 73504 84629', password: String(req.body.password || ''), status: 'active', isEmailVerified: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lastActive: new Date().toISOString(), version: 0 };
  db().users.unshift(user);
  const token = signToken({ id: user._id, role: 'user' });
  setCookie(res, 'user_refresh', token);
  res.status(201).json({ success: true, token, user: publicUser(user), message: 'Account created (demo mode).' });
});
app.post('/api/users/refresh', (req, res) => {
  const t = req.cookies?.user_refresh;
  if (!t) return res.status(401).json({ success: false, message: 'No active session' });
  try {
    const p = jwt.verify(t, JWT_SECRET(), { algorithms: ['HS256'] });
    const user = p?.role === 'user' ? db().users.find(u => u._id === p.id) : null;
    if (!user) return res.status(401).json({ success: false, message: 'Session expired' });
    return res.json({ success: true, token: signToken({ id: user._id, role: 'user' }), user: publicUser(user) });
  } catch { return res.status(401).json({ success: false, message: 'Session expired' }); }
});
app.post('/api/users/logout', (_req, res) => { res.clearCookie('user_refresh', { path: '/' }); res.json({ success: true, message: 'Logged out' }); });
app.get('/api/users/me', requireUser, (req, res) => res.json(publicUser(req.user)));
app.put('/api/users/me', requireUser, (req, res) => {
  if (req.body.name) req.user.name = String(req.body.name).trim();
  res.json({ success: true, user: publicUser(req.user), message: 'Profile updated (demo mode).' });
});
app.post('/api/users/forgot', (_req, res) => res.json({ success: true, message: 'If an account with that email exists, a reset link has been sent (demo mode).' }));
app.post('/api/users/resend-verification', (_req, res) => res.json({ success: true, message: 'Verification email skipped in demo mode — accounts are auto-verified.' }));

// Auth — Admin
app.post('/api/users/admin', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const pw = String(req.body.password || '');
  if (email !== ADMIN_EMAIL() || pw !== ADMIN_PASSWORD()) return res.status(401).json({ success: false, message: 'Invalid credentials' });
  const token = signToken({ id: oid('999999'), role: 'admin', email: ADMIN_EMAIL() }, '4h');
  setCookie(res, 'admin_refresh', token);
  res.json({ success: true, token });
});
app.post('/api/users/admin/refresh', (req, res) => {
  const t = req.cookies?.admin_refresh;
  if (!t) return res.status(401).json({ success: false, message: 'No active admin session' });
  try {
    const p = jwt.verify(t, JWT_SECRET(), { algorithms: ['HS256'] });
    if (p?.role !== 'admin') return res.status(401).json({ success: false, message: 'Session expired' });
    return res.json({ success: true, token: signToken({ id: oid('999999'), role: 'admin', email: ADMIN_EMAIL() }, '4h') });
  } catch { return res.status(401).json({ success: false, message: 'Session expired' }); }
});
app.post('/api/users/admin/logout', (_req, res) => { res.clearCookie('admin_refresh', { path: '/' }); res.json({ success: true, message: 'Logged out' }); });
app.get('/api/admin/session', requireAdmin, (req, res) => res.json({ success: true, user: { id: req.admin._id, email: req.admin.email, role: 'admin' } }));

// User listings & appointments
app.get('/api/user/properties', requireUser, (req, res) => {
  const rows = db().properties.filter(p => p.postedBy === req.user._id && p.status !== 'archived');
  const { slice, pagination } = paginate(rows, req.query, 10);
  res.json({ success: true, properties: slice, pagination, statusCounts: {} });
});
app.post(['/api/appointments/schedule', '/api/appointments/schedule/auth'], (req, res) => {
  const prop = db().properties.find(p => p._id === req.body.propertyId);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  const p = readToken(req);
  const user = p?.role === 'user' ? db().users.find(u => u._id === p.id) : null;
  const doc = {
    _id: oid(crypto.randomInt(310000, 399999)), propertyId: prop._id, userId: user?._id || null,
    guestInfo: user ? null : { name: req.body.name || 'Guest', email: req.body.email || '', phone: req.body.phone || '' },
    propertySnapshot: { title: prop.title, location: prop.location, image: prop.image, phone: prop.phone, unavailable: false },
    contactSnapshot: { name: user?.name || req.body.name || 'Guest', email: user?.email || req.body.email || '', phone: user?.phone || req.body.phone || '', unavailable: false },
    date: `${req.body.date}T00:00:00.000Z`, time: req.body.time || '11:00',
    startsAt: new Date(`${req.body.date}T${req.body.time || '11:00'}:00+05:30`).toISOString(),
    endsAt: new Date(`${req.body.date}T${req.body.time || '11:00'}:00+05:30`).toISOString(),
    timeZone: 'Asia/Kolkata', status: 'pending', notes: req.body.message || req.body.notes || '',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 0,
  };
  db().appointments.unshift(doc);
  res.status(201).json({ success: true, appointment: doc, message: 'Viewing scheduled successfully' });
});
app.get('/api/appointments/user', requireUser, (req, res) => {
  const rows = db().appointments.filter(a => a.userId === req.user._id);
  const { slice, pagination } = paginate(rows, req.query, 10);
  res.json({ success: true, appointments: slice, pagination, upcomingCount: rows.filter(a => a.status === 'pending' || a.status === 'confirmed').length, statusCounts: {} });
});
app.put('/api/appointments/cancel/:id', requireUser, (req, res) => {
  const a = db().appointments.find(item => item._id === req.params.id);
  if (!a) return res.status(404).json({ success: false, message: 'Appointment not found' });
  a.status = 'cancelled'; a.cancelReason = req.body.reason || 'Cancelled by user'; a.version += 1;
  res.json({ success: true, appointment: a, message: 'Appointment cancelled' });
});

// Admin endpoints
app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  const { properties, users, appointments, viewsData } = db();
  const activeListings = properties.filter(p => p.status === 'active').length;
  const recentActivity = [
    ...properties.slice(0, 5).map(p => ({ type: 'property', description: `New property listed: ${p.title}`, timestamp: p.createdAt })),
    ...appointments.slice(0, 5).map(a => ({ type: 'appointment', description: `${a.contactSnapshot?.name || 'Guest'} scheduled viewing for ${a.propertySnapshot?.title || 'listing'}`, timestamp: a.createdAt })),
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 10);
  res.json({ success: true, stats: { totalProperties: properties.length, activeListings, totalUsers: users.length, pendingAppointments: appointments.filter(a => a.status === 'pending').length, recentActivity, viewsData }, definitions: {} });
});
app.get('/api/admin/stats/overview', requireAdmin, (_req, res) => {
  const { properties, users, appointments, viewsData } = db();
  const active = properties.filter(p => p.status === 'active');
  const completed = appointments.filter(a => a.status === 'completed').length;
  const totalPlatformValue = active.reduce((s, p) => s + p.price, 0);
  res.json({
    success: true,
    data: {
      totalProperties: properties.length, activeListings: active.length, totalUsers: users.length,
      pendingAppointments: appointments.filter(a => a.status === 'pending').length,
      pendingListings: properties.filter(p => p.status === 'pending').length,
      totalPlatformValue, avgPropertyPrice: active.length ? totalPlatformValue / active.length : 0,
      appointmentCompletionRate: appointments.length ? Number((completed / appointments.length * 100).toFixed(1)) : 0,
      viewsData,
    },
    definitions: {},
  });
});
app.get('/api/admin/properties', requireAdmin, (req, res) => {
  let rows = [...db().properties];
  if (req.query.status && req.query.status !== 'all') rows = rows.filter(p => p.status === req.query.status);
  if (req.query.search) { const s = String(req.query.search).toLowerCase(); rows = rows.filter(p => p.title.toLowerCase().includes(s) || p.location.toLowerCase().includes(s)); }
  if (req.query.type && req.query.type !== 'all') rows = rows.filter(p => p.type.toLowerCase() === String(req.query.type).toLowerCase());
  if (req.query.purpose && req.query.purpose !== 'all') rows = rows.filter(p => p.purpose === req.query.purpose);
  const { slice, pagination } = paginate(rows, req.query, 20);
  res.json({ success: true, property: slice, properties: slice, pagination });
});
app.get('/api/admin/properties/pending', requireAdmin, (req, res) => {
  const rows = db().properties.filter(p => p.status === 'pending');
  const { slice, pagination } = paginate(rows, req.query, 20);
  res.json({ success: true, properties: slice, pagination });
});
app.get('/api/admin/properties/:id', requireAdmin, (req, res) => {
  const prop = db().properties.find(p => p._id === req.params.id);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  res.json({ success: true, property: prop });
});
app.put('/api/admin/properties/:id/approve', requireAdmin, (req, res) => {
  const prop = db().properties.find(p => p._id === req.params.id);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  prop.status = 'active'; prop.publishedAt = new Date().toISOString(); prop.version += 1;
  pushLog('approve_property', 'property', prop.title);
  res.json({ success: true, property: prop, message: 'Listing approved (demo mode).' });
});
app.put('/api/admin/properties/:id/reject', requireAdmin, (req, res) => {
  const prop = db().properties.find(p => p._id === req.params.id);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  prop.status = 'rejected'; prop.rejectionReason = req.body.reason || 'Needs review'; prop.version += 1;
  pushLog('reject_property', 'property', prop.title);
  res.json({ success: true, property: prop, message: 'Listing rejected (demo mode).' });
});
app.post('/api/products/remove', requireAdmin, (req, res) => {
  const prop = db().properties.find(p => p._id === req.body.id);
  if (!prop) return res.status(404).json({ success: false, message: 'Property not found' });
  prop.status = 'archived'; prop.archivedAt = new Date().toISOString(); prop.version += 1;
  pushLog('delete_property', 'property', prop.title);
  res.json({ success: true, property: prop, message: 'Listing archived (demo mode).' });
});
app.get('/api/admin/appointments', requireAdmin, (req, res) => {
  let rows = [...db().appointments];
  if (req.query.status && req.query.status !== 'all') rows = rows.filter(a => a.status === req.query.status);
  const { slice, pagination } = paginate(rows, req.query, 20);
  res.json({ success: true, appointments: slice, pagination });
});
app.get('/api/admin/appointments/:id', requireAdmin, (req, res) => {
  const a = db().appointments.find(item => item._id === req.params.id);
  if (!a) return res.status(404).json({ success: false, message: 'Appointment not found' });
  res.json({ success: true, appointment: a });
});
app.put('/api/admin/appointments/status', requireAdmin, (req, res) => {
  const a = db().appointments.find(item => item._id === req.body.appointmentId);
  if (!a) return res.status(404).json({ success: false, message: 'Appointment not found' });
  if (req.body.status) a.status = req.body.status;
  if (req.body.meetingLink !== undefined) a.meetingLink = req.body.meetingLink;
  if (req.body.reason !== undefined) a.cancelReason = req.body.reason;
  if (req.body.cancelReason !== undefined) a.cancelReason = req.body.cancelReason;
  a.version += 1;
  pushLog('update_appointment', 'appointment', a.propertySnapshot?.title || 'Appointment');
  res.json({ success: true, appointment: a, message: 'Appointment updated (demo mode).' });
});
app.put('/api/appointments/update-meeting', requireAdmin, (req, res) => {
  const a = db().appointments.find(item => item._id === req.body.appointmentId);
  if (!a) return res.status(404).json({ success: false, message: 'Appointment not found' });
  if (req.body.meetingLink !== undefined) a.meetingLink = req.body.meetingLink;
  if (req.body.meetingPlatform !== undefined) a.meetingPlatform = req.body.meetingPlatform;
  a.version += 1;
  pushLog('update_meeting', 'appointment', a.propertySnapshot?.title || 'Appointment');
  res.json({ success: true, appointment: a, message: 'Meeting link updated (demo mode).' });
});
app.get('/api/admin/users', requireAdmin, (req, res) => {
  let rows = [...db().users];
  if (req.query.status && req.query.status !== 'all') rows = rows.filter(u => u.status === req.query.status);
  if (req.query.search) { const s = String(req.query.search).toLowerCase(); rows = rows.filter(u => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)); }
  const mapped = rows.map(u => ({ ...adminUser(u), propertyCount: db().properties.filter(p => p.postedBy === u._id).length }));
  const { slice, pagination } = paginate(mapped, req.query, 15);
  res.json({
    success: true, users: slice, pagination,
    statusCounts: {
      active: db().users.filter(u => u.status === 'active').length,
      suspended: db().users.filter(u => u.status === 'suspended').length,
      banned: db().users.filter(u => u.status === 'banned').length,
      total: db().users.length,
    },
  });
});
app.get('/api/admin/users/:id', requireAdmin, (req, res) => {
  const u = db().users.find(item => item._id === req.params.id);
  if (!u) return res.status(404).json({ success: false, message: 'User not found' });
  const properties = db().properties.filter(p => p.postedBy === u._id);
  const appointments = db().appointments.filter(a => a.userId === u._id);
  res.json({ success: true, user: { ...adminUser(u), propertyCount: properties.length, appointmentCount: appointments.length }, properties, appointments });
});
app.get('/api/admin/leads', requireAdmin, (req, res) => {
  let rows = [...db().leads];
  if (req.query.status && req.query.status !== 'all') rows = rows.filter(l => l.status === req.query.status);
  const { slice, pagination } = paginate(rows, req.query, 20);
  res.json({ success: true, leads: slice, pagination });
});
app.get('/api/admin/leads/:id', requireAdmin, (req, res) => {
  const lead = db().leads.find(l => l._id === req.params.id);
  if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
  res.json({ success: true, lead });
});
app.put('/api/admin/leads/:id', requireAdmin, (req, res) => {
  const lead = db().leads.find(l => l._id === req.params.id);
  if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
  if (req.body.status) lead.status = req.body.status;
  if (req.body.adminNote !== undefined) lead.adminNote = req.body.adminNote;
  lead.version += 1;
  pushLog('update_lead', 'lead', lead.name);
  res.json({ success: true, lead });
});
app.get('/api/admin/subscribers', requireAdmin, (req, res) => {
  let rows = [...db().subscribers];
  if (req.query.status && req.query.status !== 'all') rows = rows.filter(s => s.status === req.query.status);
  const { slice, pagination } = paginate(rows, req.query, 20);
  res.json({ success: true, subscribers: slice, pagination });
});
app.put('/api/admin/subscribers/:id/suppress', requireAdmin, (req, res) => {
  const sub = db().subscribers.find(s => s._id === req.params.id);
  if (!sub) return res.status(404).json({ success: false, message: 'Subscriber not found' });
  sub.status = 'unsubscribed'; sub.unsubscribedAt = new Date().toISOString(); sub.version += 1;
  pushLog('suppress_subscriber', 'subscriber', sub.email);
  res.json({ success: true, message: 'Address suppressed (demo mode).' });
});
app.put('/api/admin/users/:id/suspend', requireAdmin, (req, res) => {
  const u = db().users.find(item => item._id === req.params.id);
  if (!u) return res.status(404).json({ success: false, message: 'User not found' });
  u.status = 'suspended'; u.suspendReason = req.body.reason || 'Suspended by admin'; u.suspendedAt = new Date().toISOString(); u.version += 1;
  pushLog('suspend_user', 'user', u.name);
  res.json({ success: true, user: adminUser(u), message: 'User suspended (demo mode).' });
});
app.put('/api/admin/users/:id/ban', requireAdmin, (req, res) => {
  const u = db().users.find(item => item._id === req.params.id);
  if (!u) return res.status(404).json({ success: false, message: 'User not found' });
  u.status = 'banned'; u.banReason = req.body.reason || 'Banned by admin'; u.bannedAt = new Date().toISOString(); u.version += 1;
  pushLog('ban_user', 'user', u.name);
  res.json({ success: true, user: adminUser(u), message: 'User banned (demo mode).' });
});
app.put('/api/admin/users/:id/unban', requireAdmin, (req, res) => {
  const u = db().users.find(item => item._id === req.params.id);
  if (!u) return res.status(404).json({ success: false, message: 'User not found' });
  u.status = 'active'; u.version += 1;
  pushLog('unban_user', 'user', u.name);
  res.json({ success: true, user: adminUser(u), message: 'User restored (demo mode).' });
});
app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const idx = db().users.findIndex(item => item._id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'User not found' });
  const [removed] = db().users.splice(idx, 1);
  pushLog('delete_user', 'user', removed.name);
  res.json({ success: true, message: 'User archived (demo mode).' });
});
app.post('/api/admin/properties/bulk-approve', requireAdmin, (req, res) => {
  const ids = req.body.propertyIds || [];
  db().properties.filter(p => ids.includes(p._id)).forEach(p => { p.status = 'active'; p.publishedAt = new Date().toISOString(); p.version += 1; });
  res.json({ success: true, message: 'Selected listings approved (demo mode).' });
});
app.post('/api/admin/properties/bulk-reject', requireAdmin, (req, res) => {
  const ids = req.body.propertyIds || [];
  db().properties.filter(p => ids.includes(p._id)).forEach(p => { p.status = 'rejected'; p.rejectionReason = req.body.reason || 'Rejected'; p.version += 1; });
  res.json({ success: true, message: 'Selected listings rejected (demo mode).' });
});
app.post('/api/admin/properties/bulk-delete', requireAdmin, (req, res) => {
  const ids = req.body.propertyIds || [];
  db().properties.filter(p => ids.includes(p._id)).forEach(p => { p.status = 'archived'; p.archivedAt = new Date().toISOString(); p.version += 1; });
  res.json({ success: true, message: 'Selected listings archived (demo mode).' });
});
app.post('/api/admin/users/bulk-suspend', requireAdmin, (req, res) => {
  const ids = req.body.userIds || [];
  db().users.filter(u => ids.includes(u._id)).forEach(u => { u.status = 'suspended'; u.suspendReason = req.body.reason || 'Suspended'; u.version += 1; });
  res.json({ success: true, message: 'Selected users suspended (demo mode).' });
});
app.post('/api/admin/users/bulk-ban', requireAdmin, (req, res) => {
  const ids = req.body.userIds || [];
  db().users.filter(u => ids.includes(u._id)).forEach(u => { u.status = 'banned'; u.banReason = req.body.reason || 'Banned'; u.version += 1; });
  res.json({ success: true, message: 'Selected users banned (demo mode).' });
});
app.get('/api/admin/activity-logs', requireAdmin, (req, res) => {
  const { slice, pagination } = paginate(db().logs, req.query, 25);
  res.json({ success: true, logs: slice, pagination });
});
app.get('/api/admin/activity-logs/export', requireAdmin, (_req, res) => {
  const lines = ['timestamp,adminEmail,action,targetType,targetName', ...db().logs.map(l => `"${l.createdAt}","${l.adminEmail}","${l.action}","${l.targetType}","${l.targetName.replace(/"/g, '""')}"`)];
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="proppulse-demo-logs.csv"');
  res.send(lines.join('\n'));
});

mountDemoCrmRoutes(app, { db, requireAdmin, pushLog });

export default app;
