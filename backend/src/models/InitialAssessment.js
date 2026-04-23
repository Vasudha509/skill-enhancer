const mongoose = require('mongoose');

const topicScoreSchema = new mongoose.Schema(
  {
    topic: { type: String },
    correct: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
  },
  { _id: false }
);

const initialAssessmentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    totalScore: { type: Number, default: 0 },
    initialLevel: { type: Number, default: 1 },
    topicScores: { type: Map, of: topicScoreSchema, default: {} },
    subjects: [{ type: String }],
    completed: { type: Boolean, default: false },
    completedDate: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InitialAssessment', initialAssessmentSchema);
