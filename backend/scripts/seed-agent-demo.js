// Populates realistic demo CRM/activity data across Users, Pending/Reviewed Listings,
// Appointments, Leads (Forms), Newsletter Subscribers, Admin Activity Logs, and
// 30-day Property View Stats so the website and admin dashboard are ready for a
// real estate agent demo. Safe to re-run (idempotent) and local-DB-only.
import '../config/environment.js';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Property from '../models/propertyModel.js';
import User from '../models/userModel.js';
import Appointment from '../models/appointmentModel.js';
import Form from '../models/formModel.js';
import News from '../models/newsModel.js';
import AdminActivityLog from '../models/adminActivityLogModel.js';
import Stats from '../models/statsModel.js';

const stopWith = message => {
  console.error(message);
  process.exit(1);
};

function isLocalUri(uri) {
  const hosts = uri.match(/^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/)?.[1];
  return !!hosts && hosts.split(',').every(host => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host));
}

const uri = process.env.MONGO_URI;
if (process.env.NODE_ENV === 'production') stopWith('Refusing to seed: NODE_ENV is production.');
if (!uri) stopWith('MONGO_URI is not set. Run "npm run setup" from the repository root first.');
if (!isLocalUri(uri) && !process.argv.includes('--allow-remote')) {
  stopWith('Refusing to seed: MONGO_URI is not a local database. Pass --allow-remote to override.');
}

const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
const website = (process.env.WEBSITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const demoPasswordHash = await bcrypt.hash('Demo12345!', 10);

const daysFromNow = (offsetDays, hour = 10) => {
  const d = new Date();
  d.setUTCHours(hour, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d;
};

const dateOnly = offsetDays => {
  const d = daysFromNow(offsetDays, 0);
  return d.toISOString().slice(0, 10);
};

const bookingWindow = (offsetDays, slot) => {
  const dateStr = dateOnly(offsetDays);
  const startsAt = new Date(`${dateStr}T${slot}:00+05:30`);
  const endsAt = new Date(startsAt.getTime() + 3600000);
  return { date: new Date(`${dateStr}T00:00:00Z`), time: slot, startsAt, endsAt };
};

// 1. Demo users (all non-routable @example.com emails)
const DEMO_USERS = [
  { name: 'Aarav Mehta', email: 'aarav.mehta@example.com', phone: '+91 98200 00101', daysAgo: 26, status: 'active' },
  { name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '+91 98200 00102', daysAgo: 21, status: 'active' },
  { name: 'Rohan Kulkarni', email: 'rohan.kulkarni@example.com', phone: '+91 98200 00103', daysAgo: 17, status: 'active' },
  { name: 'Ananya Nair', email: 'ananya.nair@example.com', phone: '+91 98200 00104', daysAgo: 13, status: 'active' },
  { name: 'Vikram Reddy', email: 'vikram.reddy@example.com', phone: '+91 98200 00105', daysAgo: 9, status: 'active' },
  { name: 'Sneha Patel', email: 'sneha.patel@example.com', phone: '+91 98200 00106', daysAgo: 6, status: 'active' },
  { name: 'Kabir Malhotra', email: 'kabir.malhotra@example.com', phone: '+91 98200 00107', daysAgo: 4, status: 'active' },
  { name: 'Meera Iyer', email: 'meera.iyer@example.com', phone: '+91 98200 00108', daysAgo: 2, status: 'suspended', suspendReason: 'Duplicate spam inquiry flagged during review' },
];

// 2. Contact inquiries / leads
const DEMO_LEADS = [
  {
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '+91 98200 00101',
    message: 'Interested in scheduling a weekend site visit for Solstice 4BHK Modern Pool Villa. Is loan pre-approval support available?',
    status: 'new',
    adminNote: '',
    daysAgo: 0,
  },
  {
    name: 'Divya Joshi',
    email: 'divya.joshi@example.com',
    phone: '+91 98200 00112',
    message: 'Looking for a furnished 2BHK on rent near Indiranagar or Koramangala under ₹45,000/month for a 2-year lease.',
    status: 'new',
    adminNote: '',
    daysAgo: 1,
  },
  {
    name: 'Siddharth Rao',
    email: 'siddharth.rao@example.com',
    phone: '+91 98200 00113',
    message: 'Can you share floor plans and maintenance charges for Palm Crest 3BHK Corner Residence in Gachibowli?',
    status: 'in_progress',
    adminNote: 'Brochure and floor plan sent via email; follow-up call scheduled for tomorrow at 4 PM.',
    daysAgo: 3,
  },
  {
    name: 'Neha Verma',
    email: 'neha.verma@example.com',
    phone: '+91 98200 00114',
    message: 'We want to list our 3BHK apartment in Baner, Pune for ₹88 Lakh. Please guide us through verification.',
    status: 'in_progress',
    adminNote: 'Owner uploaded property tax receipt; awaiting interior photos.',
    daysAgo: 5,
  },
  {
    name: 'Arjun Kapoor',
    email: 'arjun.kapoor@example.com',
    phone: '+91 98200 00115',
    message: 'Requesting NRI buying process details and video walkthrough for Chateau Imperial 6BHK Rooftop Mansion.',
    status: 'resolved',
    adminNote: 'Completed virtual tour and introduced legal advisor.',
    daysAgo: 9,
  },
  {
    name: 'Kavita Deshmukh',
    email: 'kavita.deshmukh@example.com',
    phone: '+91 98200 00116',
    message: 'Is the Compact 1RK Furnished Studio in Wakad pet-friendly and available from the 1st of next month?',
    status: 'resolved',
    adminNote: 'Confirmed availability and deposit terms with owner.',
    daysAgo: 12,
  },
];

// 3. Newsletter subscribers
const DEMO_SUBSCRIBERS = [
  { email: 'aarav.mehta@example.com', status: 'confirmed', consentSource: 'footer_form', daysAgo: 24 },
  { email: 'priya.sharma@example.com', status: 'confirmed', consentSource: 'footer_form', daysAgo: 20 },
  { email: 'rohan.kulkarni@example.com', status: 'confirmed', consentSource: 'property_page', daysAgo: 16 },
  { email: 'ananya.nair@example.com', status: 'confirmed', consentSource: 'footer_form', daysAgo: 14 },
  { email: 'vikram.reddy@example.com', status: 'confirmed', consentSource: 'ai_hub', daysAgo: 11 },
  { email: 'sneha.patel@example.com', status: 'confirmed', consentSource: 'footer_form', daysAgo: 8 },
  { email: 'kabir.malhotra@example.com', status: 'confirmed', consentSource: 'property_page', daysAgo: 5 },
  { email: 'divya.joshi@example.com', status: 'confirmed', consentSource: 'footer_form', daysAgo: 2 },
  { email: 'siddharth.rao@example.com', status: 'pending', consentSource: 'footer_form', daysAgo: 1 },
  { email: 'kavita.deshmukh@example.com', status: 'unsubscribed', consentSource: 'footer_form', daysAgo: 19 },
];

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  // ── Users ──
  const usersByEmail = new Map();
  let usersAdded = 0;
  for (const u of DEMO_USERS) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      const createdAt = daysFromNow(-u.daysAgo, 11);
      user = await User.create({
        name: u.name,
        email: u.email,
        password: demoPasswordHash,
        isEmailVerified: true,
        status: u.status,
        lastActive: daysFromNow(-Math.max(0, u.daysAgo - 3), 15),
        ...(u.status === 'suspended' && {
          suspendedAt: daysFromNow(-1, 12),
          suspendedUntil: daysFromNow(7, 12),
          suspendReason: u.suspendReason,
          suspendedBy: adminEmail,
        }),
        createdAt,
        updatedAt: createdAt,
      });
      // Preserve backdated createdAt for the 30-day registration chart
      await User.updateOne({ _id: user._id }, { $set: { createdAt, updatedAt: createdAt } }, { timestamps: false });
      usersAdded += 1;
    }
    usersByEmail.set(u.email, user);
  }
  const demoUser = await User.findOne({ email: 'demo@example.com' });
  if (demoUser) usersByEmail.set(demoUser.email, demoUser);

  // ── User-submitted listings for Review Queue & Approval Rate ──
  const REVIEW_LISTINGS = [
    {
      title: 'Skyline View 2BHK Corner Flat (Owner Submission)',
      location: 'Baner, Pune, Maharashtra',
      price: 7800000, // ₹78L
      beds: 2,
      baths: 2,
      sqft: 1180,
      type: 'Flat',
      availability: 'sale',
      purpose: 'sale',
      marketStatus: 'available',
      image: [`${website}/demo-listings/home-6.jpg`],
      amenities: ['Balcony', 'Lift', 'Covered parking', 'Gym'],
      description: 'Well-maintained corner 2BHK on the 9th floor with unobstructed hill views and modular kitchen.',
      phone: '+91 98200 00103',
      status: 'pending',
      postedBy: usersByEmail.get('rohan.kulkarni@example.com')._id,
    },
    {
      title: 'Cozy 1BHK near Tech Park (Owner Submission)',
      location: 'Electronic City Phase 1, Bengaluru, Karnataka',
      price: 16500, // ₹16.5k/mo
      beds: 1,
      baths: 1,
      sqft: 560,
      type: 'Flat',
      availability: 'rent',
      purpose: 'rent',
      marketStatus: 'available',
      image: [`${website}/real-estate-listings/r12.avif`],
      amenities: ['Semi-furnished', 'Power backup', 'Security', 'Lift'],
      description: 'Sunlit 1BHK flat 5 minutes from major IT campuses and metro feeder bus stop.',
      phone: '+91 98200 00106',
      status: 'pending',
      postedBy: usersByEmail.get('sneha.patel@example.com')._id,
    },
    {
      title: 'Garden Courtyard 3BHK Duplex (Owner Submission)',
      location: 'Bopal, Ahmedabad, Gujarat',
      price: 11500000, // ₹1.15 Cr
      beds: 3,
      baths: 3,
      sqft: 2050,
      type: 'House',
      availability: 'sale',
      purpose: 'sale',
      marketStatus: 'available',
      image: [`${website}/demo-listings/home-2.jpg`],
      amenities: ['Garden', 'Parking', 'Security', 'Modular kitchen'],
      description: 'Approved owner-listed duplex with private courtyard garden and covered dual parking.',
      phone: '+91 98200 00102',
      status: 'active',
      publishedAt: daysFromNow(-4, 14),
      postedBy: usersByEmail.get('priya.sharma@example.com')._id,
    },
    {
      title: 'Riverfront 4BHK Penthouse Draft (Rejected)',
      location: 'Koregaon Park Annexe, Pune, Maharashtra',
      price: 34000000, // ₹3.4 Cr
      beds: 4,
      baths: 4,
      sqft: 2950,
      type: 'Penthouse',
      availability: 'sale',
      purpose: 'sale',
      marketStatus: 'available',
      image: [`${website}/demo-listings/home-4.jpg`],
      amenities: ['Terrace', 'Parking', 'Lift'],
      description: 'Owner draft awaiting clearer ownership documentation and updated interior photographs.',
      phone: '+91 98200 00107',
      status: 'rejected',
      rejectionReason: 'Please upload high-resolution interior photos and verify RERA registration number.',
      postedBy: usersByEmail.get('kabir.malhotra@example.com')._id,
    },
  ];

  let reviewListingsAdded = 0;
  for (const item of REVIEW_LISTINGS) {
    const exists = await Property.exists({ title: item.title });
    if (!exists) {
      await Property.create(item);
      reviewListingsAdded += 1;
    }
  }

  // Fetch active properties for appointments
  const byTitle = async title => Property.findOne({ title });
  const pVilla = await byTitle('Solstice 4BHK Modern Pool Villa');
  const pMansion = await byTitle('Chateau Imperial 6BHK Rooftop Mansion');
  const pPalm = await byTitle('Palm Crest 3BHK Corner Residence');
  const pSunlit = await byTitle('Sunlit 1BHK Balcony Apartment');
  const pLoft = await byTitle('Industrial Chic 2BHK Loft Apartment');
  const pStudio = await byTitle('Compact 1RK Furnished Studio');
  const pTimber = await byTitle('Eucalyptus Grove 4BHK Timber House');
  const pCliff = await byTitle('Cliffside Stone 3BHK Infinity Pool Villa');
  const pApproved = await byTitle('Garden Courtyard 3BHK Duplex (Owner Submission)');

  const snapshot = p => ({
    title: p.title,
    location: p.location,
    image: p.image,
    phone: p.phone,
    unavailable: false,
  });

  // ── Appointments (upcoming pending, confirmed, past completed w/ feedback, cancelled) ──
  const DEMO_APPOINTMENTS = [
    {
      marker: 'Demo booking: villa walkthrough',
      property: pVilla,
      user: usersByEmail.get('aarav.mehta@example.com'),
      phone: '+91 98200 00101',
      offsetDays: 2,
      slot: '11:00',
      status: 'pending',
      notes: 'Demo booking: villa walkthrough — family visit with interior architect.',
      createdDaysAgo: 1,
    },
    {
      marker: 'Demo booking: studio tour',
      property: pStudio,
      user: usersByEmail.get('demo@example.com') || usersByEmail.get('sneha.patel@example.com'),
      phone: '+91 98200 00100',
      offsetDays: 3,
      slot: '14:00',
      status: 'pending',
      notes: 'Demo booking: studio tour — checking commute distance and Wi-Fi setup.',
      createdDaysAgo: 0,
    },
    {
      marker: 'Demo booking: penthouse rental discussion',
      property: pCliff,
      user: usersByEmail.get('vikram.reddy@example.com'),
      phone: '+91 98200 00105',
      offsetDays: 4,
      slot: '16:00',
      status: 'pending',
      notes: 'Demo booking: penthouse rental discussion — interested in a 6-month corporate lease.',
      createdDaysAgo: 1,
    },
    {
      marker: 'Demo booking: rooftop mansion video tour',
      property: pMansion,
      user: usersByEmail.get('ananya.nair@example.com'),
      phone: '+91 98200 00104',
      offsetDays: 1,
      slot: '15:00',
      status: 'confirmed',
      meetingLink: 'https://meet.google.com/build-estate-demo',
      meetingPlatform: 'google-meet',
      notes: 'Demo booking: rooftop mansion video tour — NRI buyer joining remotely.',
      createdDaysAgo: 3,
    },
    {
      marker: 'Demo booking: loft apartment inspection',
      property: pLoft,
      user: usersByEmail.get('priya.sharma@example.com'),
      phone: '+91 98200 00102',
      offsetDays: 5,
      slot: '10:00',
      status: 'confirmed',
      meetingLink: 'https://zoom.us/j/90000000102',
      meetingPlatform: 'zoom',
      notes: 'Demo booking: loft apartment inspection — want to measure living room for sofa.',
      createdDaysAgo: 2,
    },
    {
      marker: 'Demo booking: Palm Crest financing review',
      property: pPalm,
      user: usersByEmail.get('rohan.kulkarni@example.com'),
      phone: '+91 98200 00103',
      offsetDays: 6,
      slot: '09:00',
      status: 'confirmed',
      meetingLink: 'https://meet.google.com/palm-crest-tour',
      meetingPlatform: 'google-meet',
      notes: 'Demo booking: Palm Crest financing review with bank loan specialist.',
      createdDaysAgo: 4,
    },
    {
      marker: 'Demo booking: completed 1BHK visit',
      property: pSunlit,
      user: usersByEmail.get('kabir.malhotra@example.com'),
      phone: '+91 98200 00107',
      offsetDays: -4,
      slot: '11:00',
      status: 'completed',
      notes: 'Demo booking: completed 1BHK visit — checked sunlight and balcony ventilation.',
      feedback: { rating: 5, comment: 'Very smooth viewing experience. Agent knew every society detail!' },
      createdDaysAgo: 8,
    },
    {
      marker: 'Demo booking: completed timber house tour',
      property: pTimber,
      user: usersByEmail.get('demo@example.com') || usersByEmail.get('aarav.mehta@example.com'),
      phone: '+91 98200 00100',
      offsetDays: -6,
      slot: '14:00',
      status: 'completed',
      notes: 'Demo booking: completed timber house tour — loved the garden deck.',
      feedback: { rating: 5, comment: 'Property matched the photos completely. Ready to discuss lease terms.' },
      createdDaysAgo: 11,
    },
    {
      marker: 'Demo booking: completed duplex visit',
      property: pApproved,
      user: usersByEmail.get('ananya.nair@example.com'),
      phone: '+91 98200 00104',
      offsetDays: -10,
      slot: '10:00',
      status: 'completed',
      notes: 'Demo booking: completed duplex visit — verified parking and water storage.',
      feedback: { rating: 4, comment: 'Great layout and peaceful neighborhood.' },
      createdDaysAgo: 15,
    },
    {
      marker: 'Demo booking: cancelled weekday slot',
      property: pLoft,
      user: usersByEmail.get('sneha.patel@example.com'),
      phone: '+91 98200 00106',
      offsetDays: -2,
      slot: '16:00',
      status: 'cancelled',
      activeReservation: false,
      cancelReason: 'Travel schedule changed; requested to rebook for next weekend.',
      notes: 'Demo booking: cancelled weekday slot.',
      createdDaysAgo: 5,
    },
  ];

  let appointmentsAdded = 0;
  const createdAppointments = [];
  for (const a of DEMO_APPOINTMENTS) {
    if (!a.property || !a.user) continue;
    const exists = await Appointment.findOne({ notes: a.notes });
    if (exists) {
      createdAppointments.push(exists);
      continue;
    }
    const slot = bookingWindow(a.offsetDays, a.slot);
    const createdAt = daysFromNow(-a.createdDaysAgo, 12);
    const doc = await Appointment.create({
      propertyId: a.property._id,
      userId: a.user._id,
      propertySnapshot: snapshot(a.property),
      contactSnapshot: { name: a.user.name, email: a.user.email, phone: a.phone, unavailable: false },
      ...slot,
      timeZone: 'Asia/Kolkata',
      activeReservation: a.activeReservation !== false,
      status: a.status,
      ...(a.meetingLink && { meetingLink: a.meetingLink, meetingPlatform: a.meetingPlatform }),
      ...(a.cancelReason && { cancelReason: a.cancelReason }),
      ...(a.feedback && { feedback: a.feedback }),
      notes: a.notes,
      createdAt,
      updatedAt: createdAt,
    });
    createdAppointments.push(doc);
    appointmentsAdded += 1;
  }

  // ── Leads / Contact Forms ──
  let leadsAdded = 0;
  for (const l of DEMO_LEADS) {
    const exists = await Form.exists({ email: l.email, message: l.message });
    if (exists) continue;
    const createdAt = daysFromNow(-l.daysAgo, 13);
    const row = await Form.create({
      name: l.name,
      email: l.email,
      phone: l.phone,
      message: l.message,
      status: l.status,
      adminNote: l.adminNote,
    });
    await Form.updateOne({ _id: row._id }, { $set: { createdAt, updatedAt: createdAt } }, { timestamps: false });
    leadsAdded += 1;
  }

  // ── Newsletter Subscribers ──
  let subscribersAdded = 0;
  for (const s of DEMO_SUBSCRIBERS) {
    const exists = await News.exists({ email: s.email });
    if (exists) continue;
    const createdAt = daysFromNow(-s.daysAgo, 9);
    const row = await News.create({
      email: s.email,
      status: s.status,
      consentVersion: 1,
      consentSource: s.consentSource,
      ...(s.status === 'confirmed' && { confirmedAt: createdAt }),
      ...(s.status === 'unsubscribed' && { confirmedAt: daysFromNow(-s.daysAgo - 5, 9), unsubscribedAt: createdAt }),
    });
    await News.updateOne({ _id: row._id }, { $set: { createdAt, updatedAt: createdAt } }, { timestamps: false });
    subscribersAdded += 1;
  }

  // ── Admin Activity Logs ──
  let logsAdded = 0;
  const existingDemoLogs = await AdminActivityLog.countDocuments({ 'metadata.seedTag': 'agent-demo' });
  if (existingDemoLogs === 0) {
    const logSeeds = [
      { action: 'create_property', targetType: 'property', target: pMansion, hoursAgo: 4, metadata: { newStatus: 'active', price: pMansion?.price } },
      { action: 'create_property', targetType: 'property', target: pVilla, hoursAgo: 7, metadata: { newStatus: 'active', price: pVilla?.price } },
      { action: 'create_property', targetType: 'property', target: pSunlit, hoursAgo: 11, metadata: { newStatus: 'active', price: pSunlit?.price } },
      { action: 'approve_property', targetType: 'property', target: pApproved, hoursAgo: 20, metadata: { previousStatus: 'pending', newStatus: 'active' } },
      { action: 'update_appointment', targetType: 'appointment', target: createdAppointments[3], hoursAgo: 28, metadata: { previousStatus: 'pending', newStatus: 'confirmed' } },
      { action: 'create_property', targetType: 'property', target: pCliff, hoursAgo: 35, metadata: { newStatus: 'active', price: pCliff?.price } },
      { action: 'update_lead', targetType: 'lead', target: null, targetName: 'Siddharth Rao', hoursAgo: 42, metadata: { previousStatus: 'new', newStatus: 'in_progress' } },
      { action: 'reject_property', targetType: 'property', target: await byTitle('Riverfront 4BHK Penthouse Draft (Rejected)'), hoursAgo: 56, metadata: { previousStatus: 'pending', newStatus: 'rejected', reason: 'Missing RERA documentation' } },
      { action: 'update_appointment', targetType: 'appointment', target: createdAppointments[6], hoursAgo: 88, metadata: { previousStatus: 'confirmed', newStatus: 'completed' } },
      { action: 'update_user', targetType: 'user', target: usersByEmail.get('meera.iyer@example.com'), hoursAgo: 110, metadata: { previousStatus: 'active', newStatus: 'suspended' } },
      { action: 'create_property', targetType: 'property', target: pLoft, hoursAgo: 130, metadata: { newStatus: 'active', price: pLoft?.price } },
      { action: 'create_property', targetType: 'property', target: pStudio, hoursAgo: 145, metadata: { newStatus: 'active', price: pStudio?.price } },
    ];
    for (const entry of logSeeds) {
      const ts = new Date(Date.now() - entry.hoursAgo * 3600000);
      await AdminActivityLog.create({
        adminEmail,
        action: entry.action,
        targetType: entry.targetType,
        ...(entry.target && { targetId: entry.target._id }),
        targetName: entry.targetName || entry.target?.title || entry.target?.name || 'Listing',
        actorType: 'admin',
        metadata: { ...entry.metadata, seedTag: 'agent-demo' },
        ipAddress: '127.0.0.1',
        userAgent: 'BuildEstate Demo Seed',
        createdAt: ts,
        updatedAt: ts,
      });
      logsAdded += 1;
    }
  }

  // ── 30-day Property Views Stats (powers Admin Dashboard views chart) ──
  let statsAdded = 0;
  const existingViewStats = await Stats.countDocuments({ endpoint: /^\/api\/products\/single\// });
  if (existingViewStats < 50) {
    const viewProps = [pVilla, pMansion, pPalm, pSunlit, pLoft, pStudio, pTimber, pCliff].filter(Boolean);
    const docs = [];
    // Deterministic smooth upward trend for agent demo presentation
    const dailyVolumes = [
      8, 11, 9, 14, 16, 12, 10, 15, 19, 17,
      21, 24, 18, 22, 26, 29, 25, 31, 28, 34,
      30, 36, 39, 33, 41, 44, 38, 46, 52, 49,
    ];
    for (let i = 0; i < 30; i += 1) {
      const count = dailyVolumes[i];
      const dayBase = daysFromNow(i - 29, 9);
      for (let k = 0; k < count; k += 1) {
        const prop = viewProps[(i + k) % viewProps.length];
        const ts = new Date(dayBase.getTime() + ((k * 17) % 600) * 60000);
        docs.push({
          endpoint: `/api/products/single/${prop._id}`,
          method: 'GET',
          timestamp: ts,
          responseTime: 18 + ((i * 7 + k * 5) % 45),
          statusCode: 200,
        });
      }
    }
    if (docs.length) {
      await Stats.insertMany(docs);
      statsAdded = docs.length;
    }
  }

  console.log('Agent demo data ready:');
  console.log(`  Users added:             ${usersAdded}`);
  console.log(`  Review listings added:   ${reviewListingsAdded}`);
  console.log(`  Appointments added:      ${appointmentsAdded}`);
  console.log(`  Contact leads added:     ${leadsAdded}`);
  console.log(`  Newsletter subs added:   ${subscribersAdded}`);
  console.log(`  Activity logs added:     ${logsAdded}`);
  console.log(`  View chart events added: ${statsAdded}`);
} catch (error) {
  console.error(`Failed to seed agent demo data: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
