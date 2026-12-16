const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '', maxlength: 5000 },
  price: { type: Number, required: true, min: 0 },
  area: { type: Number, required: true, min: 1 },
  roomType: { type: String, default: 'room', trim: true },
  district: { type: String, default: '', trim: true, index: true },
  address: { type: String, required: true, trim: true },
  phone: { type: String, default: 'Chưa cập nhật' },
  image: { type: String, default: '' },
  images: [{ type: String, trim: true }],
  video: { type: String, default: '' },
  viewCount: { type: Number, default: 0, min: 0 },
  amenities: [{ type: String, trim: true }],
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  ownerSuspended: { type: Boolean, default: false, index: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  rejectionReason: { type: String, default: '' },
  featuredUntil: { type: Date, default: null },
  location: {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: { type: [Number], required: true }
  }
}, { timestamps: true });

roomSchema.index({ location: '2dsphere' });
roomSchema.index({ title: 'text', address: 'text', description: 'text' });

module.exports = mongoose.models.Room || mongoose.model('Room', roomSchema);
