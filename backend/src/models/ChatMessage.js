const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    chatId: {
      type: String,
      unique: true,
      default: () => `chat_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    },
    studentId: { type: String, required: true, index: true },
    message: { type: String, required: true },
    sender: {
      type: String,
      enum: ['student', 'ai'],
      required: true,
    },
    context: { type: String, default: 'general' },
  },
  { timestamps: true }
);

chatMessageSchema.index({ studentId: 1, createdAt: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
