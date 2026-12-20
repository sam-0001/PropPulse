// Adds curated sale and rent properties using images copied from REAL-E-STATE/
// into frontend/public/real-estate-listings/. Safe to re-run (skips existing titles).
import '../config/environment.js';
import mongoose from 'mongoose';
import Property from '../models/propertyModel.js';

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

const website = (process.env.WEBSITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const photo = name => `${website}/real-estate-listings/${name}`;
const listing = (images, fields) => ({
  ...fields,
  image: images.map(photo),
  purpose: fields.availability,
  marketStatus: 'available',
  phone: '+91 73504 84629',
  status: 'active',
  publishedAt: new Date(),
});

const LISTINGS = [
  // Sale properties (₹30L to ultra-luxury)
  listing(['r31.avif'], {
    title: 'Sunlit 1BHK Balcony Apartment',
    location: 'Hinjewadi Phase 2, Pune, Maharashtra',
    price: 3000000, // ₹30L
    beds: 1,
    baths: 1,
    sqft: 580,
    type: 'Flat',
    availability: 'sale',
    amenities: ['Balcony', 'Lift', 'Covered parking', 'Power backup', 'Security'],
    description:
      'Bright minimalist 1BHK apartment featuring floor-to-ceiling sliding doors opening onto a sunny palm-lined balcony. Ideal starter home or investment near Pune IT hubs.',
  }),
  listing(['r3.avif'], {
    title: 'Palm Crest 3BHK Corner Residence',
    location: 'Gachibowli, Hyderabad, Telangana',
    price: 16500000, // ₹1.65 Cr
    beds: 3,
    baths: 3,
    sqft: 2100,
    type: 'Flat',
    availability: 'sale',
    amenities: ['Wraparound balcony', 'Gym', 'Lift', 'Landscaped garden', 'Covered parking'],
    description:
      'Contemporary white-and-charcoal architectural residence with deep glass-railed balconies, palm-lined perimeter grounds, and spacious corner living areas.',
  }),
  listing(['r2.avif', 'r22.avif'], {
    title: 'Solstice 4BHK Modern Pool Villa',
    location: 'Sarjapur Road, Bengaluru, Karnataka',
    price: 48500000, // ₹4.85 Cr
    beds: 4,
    baths: 4,
    sqft: 3900,
    type: 'Villa',
    availability: 'sale',
    amenities: ['Private pool', 'Solar power', 'Landscaped lawn', 'Smart home', 'Private parking'],
    description:
      'Ultra-modern two-level villa featuring a wooden pool deck, rooftop solar array, hedged privacy lawn, and a wood-panelled master suite with panoramic glazing.',
  }),
  listing(['r4.avif', 'r41.avif', 'r42.avif'], {
    title: 'Chateau Imperial 6BHK Rooftop Mansion',
    location: 'Malabar Hill, Mumbai, Maharashtra',
    price: 185000000, // ₹18.5 Cr
    beds: 6,
    baths: 7,
    sqft: 7200,
    type: 'Villa',
    availability: 'sale',
    amenities: ['Rooftop pool', 'Private cabanas', 'Sky deck', 'Concierge', 'Elevator', 'Security'],
    description:
      'Flagship classical-facade estate crowned by a resort-style rooftop swimming pool, draped poolside cabanas, stone balustrades, and commanding skyline views.',
  }),

  // Rent properties (₹10,000/mo and above)
  listing(['r13.avif'], {
    title: 'Compact 1RK Furnished Studio',
    location: 'Wakad, Pune, Maharashtra',
    price: 10000, // ₹10k/mo
    beds: 1,
    baths: 1,
    sqft: 380,
    type: 'Studio',
    availability: 'rent',
    amenities: ['Furnished', 'Natural light', 'Security', 'Power backup', 'Water supply 24x7'],
    description:
      'Clean, well-lit studio with modern breakfast counter seating, sleek flooring, and black-framed glass double doors. Affordable living close to offices and transit.',
  }),
  listing(['r1.avif', 'r12.avif'], {
    title: 'Industrial Chic 2BHK Loft Apartment',
    location: 'Indiranagar, Bengaluru, Karnataka',
    price: 38000, // ₹38k/mo
    beds: 2,
    baths: 2,
    sqft: 1280,
    type: 'Flat',
    availability: 'rent',
    amenities: ['Furnished', 'Modular kitchen', 'High ceilings', 'Wi-Fi ready', 'Parking'],
    description:
      'Design-forward loft featuring exposed steel beams, timber ceiling cladding, an open modern kitchen, and a glass-partitioned bedroom suite bathed in daylight.',
  }),
  listing(['bannerimage.avif'], {
    title: 'Eucalyptus Grove 4BHK Timber House',
    location: 'Jubilee Hills, Hyderabad, Telangana',
    price: 195000, // ₹1.95L/mo
    beds: 4,
    baths: 4,
    sqft: 3600,
    type: 'House',
    availability: 'rent',
    amenities: ['Private lawn', 'Outdoor dining patio', 'Parking', 'Garden', 'Security'],
    description:
      'Architectural two-story timber-and-slate home wrapped around a mature shade tree, featuring a covered alfresco dining deck opening onto a manicured green lawn.',
  }),
  listing(['r21.avif'], {
    title: 'Cliffside Stone 3BHK Infinity Pool Villa',
    location: 'Assagao, North Goa, Goa',
    price: 275000, // ₹2.75L/mo
    beds: 3,
    baths: 4,
    sqft: 3100,
    type: 'Villa',
    availability: 'rent',
    amenities: ['Infinity pool', 'Hill view', 'Sun deck', 'Garden', 'Private parking'],
    description:
      'Handcrafted stone villa perched above lush coastal hills with a timber pool deck, curved infinity pool, loungers, and shaded pergola terrace for resort-style living.',
  }),
];

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  let added = 0;
  let skipped = 0;

  for (const item of LISTINGS) {
    const exists = await Property.exists({ title: item.title });
    if (exists) {
      skipped += 1;
      console.log(`Skipped existing: ${item.title}`);
      continue;
    }
    await Property.create(item);
    added += 1;
    console.log(`Added [${item.availability}] ₹${item.price.toLocaleString('en-IN')} — ${item.title}`);
  }

  console.log(`\nDone: ${added} added, ${skipped} skipped.`);
} catch (error) {
  console.error(`Failed to insert properties: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
