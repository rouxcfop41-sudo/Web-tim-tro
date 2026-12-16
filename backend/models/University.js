const mongoose = require('mongoose');

const universitySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  campus: { type: String, default: '', trim: true, maxlength: 120 },
  city: { type: String, default: '', trim: true, maxlength: 80 },
  address: { type: String, default: '', trim: true, maxlength: 240 },
  active: { type: Boolean, default: true, index: true },
  location: {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true }
  }
}, { timestamps: true });

universitySchema.index({ location: '2dsphere' });
universitySchema.index({ name: 1, campus: 1, city: 1 }, { unique: true });

module.exports = mongoose.models.University || mongoose.model('University', universitySchema);
