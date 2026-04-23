const mongoose = require('mongoose');

const performanceEntrySchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    score: { type: Number, default: 0 },
    topic: { type: String, default: '' },
    level: { type: Number, default: 1 },
  },
  { _id: false }
);

const gamificationSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    totalXP: { type: Number, default: 0 },
    currentLevel: { type: Number, default: 1, min: 1, max: 5 },
    initialLevel: { type: Number, default: 1 },
    lastLevelChange: { type: Date },
    lastActivityDate: { type: Date, default: Date.now },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    badges: [{ type: String }],
    performanceHistory: {
      type: [performanceEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Gamification', gamificationSchema);
