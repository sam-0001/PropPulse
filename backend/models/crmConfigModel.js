import mongoose from 'mongoose';

const crmConfigSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'default' },
  phoneNumberId: { type: String, default: '', trim: true, maxlength: 64 },
  wabaId: { type: String, default: '', trim: true, maxlength: 64 },
  displayPhoneNumber: { type: String, default: '', trim: true, maxlength: 40 },
  verifiedName: { type: String, default: '', trim: true, maxlength: 120 },
  qualityRating: { type: String, default: '', trim: true, maxlength: 40 },
  encryptedAccessToken: { type: String, default: '' },
  tokenHint: { type: String, default: '' },
  verifyTokenHash: { type: String, default: '' },
  metaApiVersion: { type: String, default: 'v21.0', trim: true },
  webhookEnabled: { type: Boolean, default: true },
  autoCreateDeals: { type: Boolean, default: true },
  lastWebhookAt: { type: Date, default: null },
  lastVerifiedAt: { type: Date, default: null },
}, { timestamps: true });

const CrmConfig = mongoose.model('CrmConfig', crmConfigSchema);
export default CrmConfig;
