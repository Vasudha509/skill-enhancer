const mongoose = require('mongoose');

const contentRecommendationSchema = new mongoose.Schema(
  {
    recommendationId: {
      type: String,
      unique: true,
      default: () => `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    },
    studentId: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    contentType: {
      type: String,
      enum: ['youtube', 'article', 'course', 'documentation', 'other'],
      default: 'article',
    },
    title: { type: String, required: true },
    url: { type: String, default: '' },
    description: { type: String, default: '' },
    estimatedTime: { type: String, default: '' },
    difficulty: { type: String, default: 'intermediate' },
    thumbnail: { type: String, default: '' },
    bookmarked: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ContentRecommendation', contentRecommendationSchema);
