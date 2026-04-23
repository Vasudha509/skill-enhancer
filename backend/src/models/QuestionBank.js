const mongoose = require('mongoose');

const questionBankSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      unique: true,
      default: () => `QB_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    },
    question: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    options: [{
      type: String,
      required: true,
    }],
    correctAnswer: {
      type: Number,
      required: true,
    },
    explanation: {
      type: String,
      default: '',
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      index: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    marks: {
      type: Number,
      default: 1,
      min: 1,
    },
    tags: [{ type: String, trim: true }],
    createdBy: {
      type: String, // adminId
      required: true,
    },
    usageCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

questionBankSchema.index({ subject: 1, topic: 1, difficulty: 1 });
questionBankSchema.index({ tags: 1 });
questionBankSchema.index({ createdBy: 1 });

module.exports = mongoose.model('QuestionBank', questionBankSchema);
