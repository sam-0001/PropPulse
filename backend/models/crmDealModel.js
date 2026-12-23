import mongoose from 'mongoose';

export const CRM_DEAL_STAGES = ['new', 'contacted', 'site_visit', 'negotiation', 'won', 'lost'];

const crmDealSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  contactId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CrmContact',
    required: true,
    index: true,
  },
  propertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property',
    default: null,
  },
  stage: {
    type: String,
    enum: CRM_DEAL_STAGES,
    default: 'new',
    index: true,
  },
  value: { type: Number, default: 0, min: 0 },
  purpose: {
    type: String,
    enum: ['sale', 'rent'],
    default: 'sale',
  },
  source: {
    type: String,
    enum: ['whatsapp', 'instagram', 'website', 'manual'],
    default: 'manual',
  },
  status: {
    type: String,
    enum: ['open', 'won', 'lost'],
    default: 'open',
  },
  position: { type: Number, default: 0 },
  expectedCloseDate: { type: Date, default: null },
  notes: { type: String, default: '', maxlength: 2000 },
  lastMovedAt: { type: Date, default: Date.now },
}, { timestamps: true });

crmDealSchema.index({ stage: 1, position: 1, updatedAt: -1 });
crmDealSchema.index({ contactId: 1, status: 1 });

const CrmDeal = mongoose.model('CrmDeal', crmDealSchema);
export default CrmDeal;
