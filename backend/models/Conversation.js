const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  lastMessage: { type: String, default: '' },
  lastMessageAt: { type: Date, default: Date.now }
}, { timestamps: true });

conversationSchema.index({ room: 1, participants: 1 }, { unique: true });
module.exports = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
