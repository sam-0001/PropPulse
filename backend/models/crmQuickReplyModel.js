import mongoose from 'mongoose';

const crmQuickReplySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  shortcut: { type: String, trim: true, lowercase: true, maxlength: 40, default: '' },
  body: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, trim: true, maxlength: 40, default: 'General' },
}, { timestamps: true });

const CrmQuickReply = mongoose.model('CrmQuickReply', crmQuickReplySchema);
export default CrmQuickReply;
