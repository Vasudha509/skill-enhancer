const mongoose = require('mongoose');

/**
 * EventLog Model — AI Transformation Phase 1: Data Foundation
 * Captures granular telemetry events for ML feature engineering.
 * Events: quiz interactions, content views, session data, chatbot usage.
 */
const eventLogSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, index: true },
    sessionId: { type: String, index: true },
    eventType: {
      type: String,
      required: true,
      enum: [
        // Quiz events
        'quiz.started', 'quiz.question.answered', 'quiz.completed', 'quiz.abandoned',
        // Learning events
        'content.viewed', 'content.completed', 'content.bookmarked',
        'learning.topic.started', 'learning.topic.completed',
        // Path events
        'path.created', 'path.topic.started', 'path.topic.completed',
        // Review events
        'review.started', 'review.completed', 'review.skipped',
        // Chatbot events
        'chatbot.query', 'chatbot.feedback',
        // Session events
        'session.started', 'session.heartbeat', 'session.ended',
        // Navigation events
        'page.viewed',
      ],
      index: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Derived fields for fast querying
    topic: { type: String, default: null },
    score: { type: Number, default: null },
    duration: { type: Number, default: null }, // milliseconds
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound indexes for analytics queries
eventLogSchema.index({ studentId: 1, eventType: 1, timestamp: -1 });
eventLogSchema.index({ studentId: 1, timestamp: -1 });
eventLogSchema.index({ eventType: 1, timestamp: -1 });

// TTL index — auto-delete events older than 180 days to manage storage
eventLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

module.exports = mongoose.model('EventLog', eventLogSchema);
