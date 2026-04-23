const mongoose = require('mongoose');

/**
 * ConceptMastery Model — AI Transformation Phase 2: Bayesian Knowledge Tracing
 * Tracks per-concept mastery probability using simplified BKT.
 * Updated after each quiz question response.
 */
const conceptMasterySchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    concept: { type: String, required: true }, // sub-topic or concept tag

    // ─── BKT Parameters ───────────────────────────────────────
    pMastered: { type: Number, default: 0.1, min: 0, max: 1 },    // P(L) — probability concept is learned
    pTransit: { type: Number, default: 0.1, min: 0, max: 1 },     // P(T) — probability of learning on attempt
    pGuess: { type: Number, default: 0.25, min: 0, max: 1 },      // P(G) — probability of correct guess
    pSlip: { type: Number, default: 0.1, min: 0, max: 1 },        // P(S) — probability of careless error

    // ─── Tracking ─────────────────────────────────────────────
    totalAttempts: { type: Number, default: 0 },
    correctAttempts: { type: Number, default: 0 },
    recentAccuracy: { type: Number, default: 0 },   // last 5 attempts accuracy
    lastAttemptDate: { type: Date, default: null },
    attemptHistory: [{
      correct: { type: Boolean },
      date: { type: Date, default: Date.now },
      _id: false,
    }],

    // ─── Error Patterns ───────────────────────────────────────
    commonErrors: [{ type: String }],   // frequently selected wrong answers
    misconceptions: [{ type: String }], // detected misconception patterns
  },
  { timestamps: true }
);

// Compound unique index
conceptMasterySchema.index({ studentId: 1, topic: 1, concept: 1 }, { unique: true });

module.exports = mongoose.model('ConceptMastery', conceptMasterySchema);
