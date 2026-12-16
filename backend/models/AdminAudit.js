const mongoose = require('mongoose');

const adminAuditSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true, maxlength: 80 },
  targetType: { type: String, required: true, maxlength: 40 },
  targetId: { type: String, default: '', maxlength: 100 },
  reason: { type: String, default: '', maxlength: 1000 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

adminAuditSchema.index({ createdAt: -1 });
module.exports = mongoose.models.AdminAudit || mongoose.model('AdminAudit', adminAuditSchema);
