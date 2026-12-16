const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, enum: ['incorrect', 'scam', 'unavailable', 'other'] },
  detail: { type: String, default: '', maxlength: 1500 },
  status: { type: String, enum: ['pending', 'reviewed', 'actioned'], default: 'pending', index: true },
  action: { type: String, enum: ['', 'hide_room', 'restore_room', 'lock_owner', 'dismiss'], default: '' },
  resolution: { type: String, default: '', maxlength: 1000 },
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  handledAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.models.Report || mongoose.model('Report', reportSchema);
