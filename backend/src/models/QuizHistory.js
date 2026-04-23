const mongoose = require('mongoose');
const crypto = require('crypto');

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctAnswer: { type: Number, required: true }, // index into options
    explanation: { type: String, default: '' },
    topic: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'beginner', 'intermediate', 'advanced'],
      default: 'medium',
    },
  },
  { _id: false }
);

const quizHistorySchema = new mongoose.Schema(
  {
    quizId: {
      type: String,
      unique: true,
      default: () => `QZ${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    topic: { type: String, required: true },
    difficulty: { type: String, default: 'medium' },
    correctCount: { type: Number, default: 0 },
    totalQuestions: { type: Number, default: 0 },
    score: { type: Number, default: 0 }, // percentage
    timeSpent: { type: Number, default: 0 }, // minutes
    maxStreak: { type: Number, default: 0 },
    sessionType: {
      type: String,
      enum: ['single', 'completed', 'timed'],
      default: 'single',
    },
    questions: { type: mongoose.Schema.Types.Mixed, default: [] },
    answers: { type: mongoose.Schema.Types.Mixed, default: [] },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound index for fast student+topic lookups
quizHistorySchema.index({ studentId: 1, topic: 1 });
quizHistorySchema.index({ studentId: 1, date: -1 });

module.exports = mongoose.model('QuizHistory', quizHistorySchema);
