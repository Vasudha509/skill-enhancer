const mongoose = require('mongoose');

const topicDetailSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    difficulty: { type: String, default: 'beginner' },
    estimatedHours: { type: String, default: '2-3' },
    completed: { type: Boolean, default: false },
    resources: { type: mongoose.Schema.Types.Mixed, default: [] },
  },
  { _id: false }
);

const learningPathSchema = new mongoose.Schema(
  {
    pathId: {
      type: String,
      unique: true,
      default: () => `path_${Date.now()}`,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    goal: { type: String, required: true },
    currentLevel: { type: String, default: 'beginner' },
    topics: [{ type: String }],
    completedTopics: [{ type: String }],
    progress: { type: Number, default: 0 }, // percentage 0-100
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LearningPath', learningPathSchema);
