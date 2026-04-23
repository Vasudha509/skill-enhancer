const mongoose = require('mongoose');

/**
 * StudentProfile Model — AI Transformation Phase 1: Student Behavior Analysis
 * Stores computed behavioral features, persona classification, and engagement state.
 * Refreshed by the profiler service after quiz/session events.
 */
const studentProfileSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, unique: true, index: true },

    // ─── Behavioral Features ──────────────────────────────────
    features: {
      // Activity patterns
      totalSessions: { type: Number, default: 0 },
      avgSessionDuration: { type: Number, default: 0 }, // minutes
      sessionsPerWeek: { type: Number, default: 0 },
      preferredTimeOfDay: { type: String, enum: ['morning', 'afternoon', 'evening', 'night', 'unknown'], default: 'unknown' },
      
      // Quiz behavior
      totalQuizzes: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
      scoreStdDev: { type: Number, default: 0 },
      avgTimePerQuestion: { type: Number, default: 0 }, // seconds
      improvementRate: { type: Number, default: 0 }, // score slope
      topicCount: { type: Number, default: 0 },
      difficultyPreference: { type: String, default: 'medium' },
      
      // Engagement indicators
      daysSinceRegistration: { type: Number, default: 0 },
      totalActiveDays: { type: Number, default: 0 },
      streakConsistencyRatio: { type: Number, default: 0 }, // currentStreak / daysSinceRegistration
      chatbotUsageRate: { type: Number, default: 0 }, // chats per session
      contentCompletionRate: { type: Number, default: 0 },
      reviewAdherenceRate: { type: Number, default: 0 }, // completed reviews / due reviews
      quizAbandonRate: { type: Number, default: 0 },
    },

    // ─── AI-Computed Classifications ───────────────────────────
    persona: {
      type: String,
      enum: ['consistent_learner', 'cramming_learner', 'explorer', 'topic_specialist', 'casual_learner', 'at_risk', 'unclassified'],
      default: 'unclassified',
    },
    personaConfidence: { type: Number, default: 0, min: 0, max: 1 },
    personaDescription: { type: String, default: '' },

    engagementState: {
      type: String,
      enum: ['highly_engaged', 'engaged', 'declining', 'disengaged', 'new'],
      default: 'new',
    },

    riskScore: { type: Number, default: 0, min: 0, max: 100 }, // 0 = safe, 100 = high risk of dropout
    predictedDropoffDays: { type: Number, default: null },

    // ─── Strengths & Weaknesses ────────────────────────────────
    strongTopics: [{ type: String }],
    weakTopics: [{ type: String }],
    recommendedTopics: [{ type: String }],

    // ─── Live Quiz Recognition ───────────────────────────────
    liveQuizBadges: [
      {
        quizCode: { type: String, required: true },
        quizTitle: { type: String, default: '' },
        badgeType: { type: String, enum: ['gold', 'silver', 'bronze'], required: true },
        rank: { type: Number, required: true },
        score: { type: Number, default: 0 },
        totalMarks: { type: Number, default: 0 },
        timeTaken: { type: Number, default: 0 },
        accuracy: { type: Number, default: 0 },
        xpBonus: { type: Number, default: 0 },
        xpBonusAwarded: { type: Boolean, default: false },
        awardedAt: { type: Date, default: Date.now },
      },
    ],

    // ─── Metadata ──────────────────────────────────────────────
    lastProfiledAt: { type: Date, default: Date.now },
    profileVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StudentProfile', studentProfileSchema);
