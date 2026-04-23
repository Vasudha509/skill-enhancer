const mongoose = require('mongoose');

const liveQuizParticipationSchema = new mongoose.Schema(
  {
    quizCode: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },
    joinedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['joined', 'submitted'],
      default: 'joined',
    },
    submittedAt: { type: Date, default: null },
    score: { type: Number, default: 0 },
    timeSpent: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
  },
  { timestamps: true }
);

liveQuizParticipationSchema.index({ quizCode: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('LiveQuizParticipation', liveQuizParticipationSchema);
