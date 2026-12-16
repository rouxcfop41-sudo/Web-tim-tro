const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '', maxlength: 1500 }
}, { timestamps: true });

reviewSchema.index({ room: 1, user: 1 }, { unique: true });
module.exports = mongoose.models.Review || mongoose.model('Review', reviewSchema);
