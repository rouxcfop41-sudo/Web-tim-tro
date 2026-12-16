const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 40 },
  passwordHash: { type: String, required: true },
  phone: { type: String, default: '' },
  role: { type: String, enum: ['tenant', 'landlord', 'staff', 'admin'], default: 'tenant' },
  verified: { type: Boolean, default: false },
  verificationDecisionReason: { type: String, default: '', maxlength: 500 },
  verificationRequestedAt: { type: Date, default: null },
  verificationDocument: { type: String, default: '' },
  verificationMime: { type: String, default: '' },
  active: { type: Boolean, default: true },
  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Room' }]
}, { timestamps: true });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
