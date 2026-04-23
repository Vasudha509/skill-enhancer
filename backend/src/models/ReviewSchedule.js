const mongoose = require('mongoose');

const reviewScheduleSchema = new mongoose.Schema(
  {
    reviewId: {
      type: String,
      unique: true,
      default: () => `rev_${Date.now()}`,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    topic: { type: String, required: true },
    lastReviewed: { type: Date, default: Date.now },
    nextReview: { type: Date, required: true },
    reviewCount: { type: Number, default: 1 },
    averageScore: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'due', 'completed'],
      default: 'pending',
    },
    // ─── SM-2 Algorithm Fields (AI Upgrade) ─────────────────
    easinessFactor: { type: Number, default: 2.5, min: 1.3 },
    repetition: { type: Number, default: 0 },
    interval: { type: Number, default: 1 }, // in days
  },
  { timestamps: true }
);

// Compound unique index so each student has one review schedule per topic
reviewScheduleSchema.index({ studentId: 1, topic: 1 }, { unique: true });

module.exports = mongoose.model('ReviewSchedule', reviewScheduleSchema);
