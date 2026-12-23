import mongoose from 'mongoose';

const referralSchema = new mongoose.Schema({
  source_type: { type: String, trim: true, maxlength: 32 },
  source_id: { type: String, trim: true, maxlength: 128 },
  source_url: { type: String, trim: true, maxlength: 2048 },
  headline: { type: String, trim: true, maxlength: 500 },
  body: { type: String, trim: true, maxlength: 2000 },
  media_type: { type: String, trim: true, maxlength: 32 },
  image_url: { type: String, trim: true, maxlength: 2048 },
  video_url: { type: String, trim: true, maxlength: 2048 },
  thumbnail_url: { type: String, trim: true, maxlength: 2048 },
  ctwa_clid: { type: String, trim: true, maxlength: 512 },
}, { _id: false });

const crmContactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  phone: { type: String, default: '', trim: true, maxlength: 40 },
  phoneNormalized: { type: String, default: '', trim: true, maxlength: 20 },
  waUserId: { type: String, default: null, trim: true, maxlength: 80 },
  waParentUserId: { type: String, default: null, trim: true, maxlength: 80 },
  waUsername: { type: String, default: null, trim: true, maxlength: 80 },
  email: { type: String, default: '', trim: true, lowercase: true, maxlength: 160 },
  source: {
    type: String,
    enum: ['whatsapp', 'instagram', 'website', 'manual'],
    default: 'manual',
  },
  tags: {
    type: [{ type: String, trim: true, maxlength: 40 }],
    default: [],
  },
  notes: { type: String, default: '', maxlength: 3000 },
  referralSource: { type: referralSchema, default: null },
  referralReceivedAt: { type: Date, default: null },
  sourceLeadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', default: null },
  lastMessagePreview: { type: String, default: '', maxlength: 240 },
  lastMessageAt: { type: Date, default: null },
  lastInboundAt: { type: Date, default: null },
  unreadCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

crmContactSchema.index(
  { phoneNormalized: 1 },
  { unique: true, partialFilterExpression: { phoneNormalized: { $type: 'string', $ne: '' } } },
);
crmContactSchema.index(
  { waUserId: 1 },
  { unique: true, partialFilterExpression: { waUserId: { $type: 'string', $ne: '' } } },
);
crmContactSchema.index({ lastMessageAt: -1, updatedAt: -1 });
crmContactSchema.index({ source: 1, createdAt: -1 });

const CrmContact = mongoose.model('CrmContact', crmContactSchema);
export default CrmContact;
