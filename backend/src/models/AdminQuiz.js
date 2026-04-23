const mongoose = require('mongoose');

const adminQuizQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctAnswer: { type: Number, required: true },
    explanation: { type: String, default: '' },
    marks: { type: Number, default: 1 },
    topic: { type: String, default: '' },       // per-question topic tag
    difficulty: { type: String, default: '' },   // per-question difficulty
  },
  { _id: true }
);

const adminQuizSchema = new mongoose.Schema(
  {
    quizCode: {
      type: String,
      unique: true,
      default: () => `QUIZ_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    },
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'mixed'],
      default: 'medium',
    },
    questions: {
      type: [adminQuizQuestionSchema],
      validate: {
        validator: function (arr) {
          return arr.length > 0;
        },
        message: 'At least one question is required',
      },
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: [1, 'Must have at least 1 question'],
    },
    totalMarks: {
      type: Number,
      required: true,
      min: [1, 'Total marks must be at least 1'],
    },
    timeLimit: {
      type: Number, // minutes
      required: true,
      min: [1, 'Time limit must be at least 1 minute'],
    },
    // ─── Lifecycle scheduling ─────────────────────────
    startTime: {
      type: Date,
      default: null, // null = manual activation only
    },
    endTime: {
      type: Date,
      default: null, // null = remains active until manually closed
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'active', 'closed'],
      default: 'draft',
    },
    isVisible: {
      type: Boolean,
      default: true,
    },
    // ─── Soft delete ──────────────────────────────────
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    // ─── Meta ─────────────────────────────────────────
    createdBy: {
      type: String, // adminId
      required: true,
    },
    createdByName: {
      type: String,
      default: '',
    },
    activatedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    instructions: {
      type: String,
      default: '',
      maxlength: [2000, 'Instructions cannot exceed 2000 characters'],
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    passingPercentage: {
      type: Number,
      default: 40,
      min: 0,
      max: 100,
    },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

// Only return non-deleted quizzes by default
adminQuizSchema.pre(/^find/, function () {
  if (this.getFilter().isDeleted === undefined) {
    this.where({ isDeleted: false });
  }
});

adminQuizSchema.index({ status: 1, topic: 1 });
adminQuizSchema.index({ subject: 1 });
adminQuizSchema.index({ createdBy: 1 });
adminQuizSchema.index({ startTime: 1, endTime: 1, status: 1 });
adminQuizSchema.index({ isDeleted: 1 });

module.exports = mongoose.model('AdminQuiz', adminQuizSchema);
