import mongoose from 'mongoose';

const crmMessageSchema = new mongoose.Schema({
  contactId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CrmContact',
    required: true,
    index: true,
  },
  direction: {
    type: String,
    enum: ['inbound', 'outbound'],
    required: true,
  },
  channel: {
    type: String,
    enum: ['whatsapp', 'instagram', 'website', 'internal'],
    default: 'whatsapp',
  },
  type: {
    type: String,
    enum: ['text', 'template', 'image', 'document', 'audio', 'video', 'location', 'interactive', 'reaction', 'other'],
    default: 'text',
  },
  body: { type: String, required: true, maxlength: 4000 },
  wamid: { type: String, default: null, trim: true },
  status: {
    type: String,
    enum: ['queued', 'sent', 'delivered', 'read', 'failed'],
    default: 'sent',
  },
  errorMessage: { type: String, default: '', maxlength: 500 },
  sentBy: { type: String, default: '' },
  rawTimestamp: { type: Date, default: Date.now },
}, { timestamps: true });

crmMessageSchema.index(
  { wamid: 1 },
  { unique: true, partialFilterExpression: { wamid: { $type: 'string', $ne: '' } } },
);
crmMessageSchema.index({ contactId: 1, rawTimestamp: 1, _id: 1 });

const CrmMessage = mongoose.model('CrmMessage', crmMessageSchema);
export default CrmMessage;
