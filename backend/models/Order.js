const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  packageCode: { type: String, required: true },
  amount: { type: Number, required: true, min: 0 },
  durationDays: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['pending', 'paid', 'rejected', 'expired'], default: 'pending', index: true },
  paymentNote: { type: String, default: '', maxlength: 1000 },
  paymentReference: { type: String, default: '', maxlength: 50, index: true },
  transactionCode: { type: String, default: '', maxlength: 100 },
  expiresAt: { type: Date, default: null, index: true },
  confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
