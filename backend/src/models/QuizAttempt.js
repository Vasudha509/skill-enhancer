const mongoose = require('mongoose');

const answerDetailSchema = new mongoose.Schema(
  {
    questionId: { type: String },
    question: { type: String },
    selectedAnswer: { type: Number },
    correctAnswer: { type: Number },
    isCorrect: { type: Boolean },
    marks: { type: Number, default: 0 },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    attemptId: {
      type: String,
      unique: true,
      default: () => `ATT_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    },
    quizCode: {
      type: String,
      required: true,
      index: true,
    },
    quizTitle: {
      type: String,
      default: '',
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      default: '',
    },
    topic: {
      type: String,
      required: true,
    },
    difficulty: {
      type: String,
      default: 'medium',
    },
    answers: [answerDetailSchema],
    correctCount: {
      type: Number,
      default: 0,
    },
    totalQuestions: {
      type: Number,
      default: 0,
    },
    marksObtained: {
      type: Number,
      default: 0,
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    timeSpent: {
      type: Number, // seconds
      default: 0,
    },
    timeLimit: {
      type: Number, // minutes
      default: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound indexes
quizAttemptSchema.index({ studentId: 1, quizCode: 1 });
quizAttemptSchema.index({ quizCode: 1, submittedAt: -1 });

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);
