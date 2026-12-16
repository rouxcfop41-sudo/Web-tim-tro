const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  type: { type: String, enum: ['area', 'amenity', 'roomType'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  normalized: { type: String, required: true, lowercase: true, trim: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

categorySchema.index({ type: 1, normalized: 1 }, { unique: true });
module.exports = mongoose.models.Category || mongoose.model('Category', categorySchema);
