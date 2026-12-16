const mongoose = require('mongoose');

const roomViewSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
  viewerKey: { type: String, required: true },
  viewedOn: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, index: true }
});

roomViewSchema.index({ room: 1, viewerKey: 1, viewedOn: 1 }, { unique: true });
module.exports = mongoose.models.RoomView || mongoose.model('RoomView', roomViewSchema);
