/**
 * SM-2 Spaced Repetition Algorithm — AI Transformation Phase 2
 * 
 * Replaces the fixed-interval review scheduling with the proven SM-2 algorithm
 * used by Anki and SuperMemo. Provides personalized review intervals based on
 * individual recall performance.
 * 
 * Key parameters:
 *   - easinessFactor (EF): How easy the material is for this student (≥ 1.3)
 *   - interval: Days until next review
 *   - repetition: Number of successful consecutive recalls
 *   - quality: Student's self-assessed or score-derived quality (0-5)
 */

/**
 * Maps a quiz score (0-100) to SM-2 quality rating (0-5)
 * Quality mapping:
 *   0 — Complete blackout (score < 20)
 *   1 — Incorrect, but remembered upon seeing correct (20-39)
 *   2 — Incorrect, but correct answer seemed easy to recall (40-54)
 *   3 — Correct with serious difficulty (55-69)
 *   4 — Correct after hesitation (70-84)
 *   5 — Perfect response (85-100)
 */
function scoreToQuality(score) {
  if (score >= 85) return 5;
  if (score >= 70) return 4;
  if (score >= 55) return 3;
  if (score >= 40) return 2;
  if (score >= 20) return 1;
  return 0;
}

/**
 * Core SM-2 algorithm implementation
 * @param {Object} current - Current review state
 * @param {number} current.repetition - Number of successful reviews (0+)
 * @param {number} current.easinessFactor - Easiness factor (≥ 1.3)
 * @param {number} current.interval - Current interval in days
 * @param {number} quality - Response quality (0-5)
 * @returns {Object} Updated { repetition, easinessFactor, interval, nextReviewDate }
 */
function calculateSM2(current, quality) {
  let { repetition = 0, easinessFactor = 2.5, interval = 1 } = current;

  // Ensure valid bounds
  easinessFactor = Math.max(easinessFactor, 1.3);
  quality = Math.max(0, Math.min(5, Math.round(quality)));

  if (quality >= 3) {
    // Successful recall
    if (repetition === 0) {
      interval = 1;
    } else if (repetition === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easinessFactor);
    }
    repetition += 1;
  } else {
    // Failed recall — reset
    repetition = 0;
    interval = 1;
  }

  // Update easiness factor using SM-2 formula
  const newEF = easinessFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easinessFactor = Math.max(1.3, newEF);

  // Cap interval at 365 days
  interval = Math.min(interval, 365);

  // Calculate next review date
  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  return {
    repetition,
    easinessFactor: Math.round(easinessFactor * 100) / 100,
    interval,
    nextReviewDate,
    quality,
  };
}

/**
 * Get review priority score for sorting (higher = more urgent)
 * Considers: overdue days, easiness factor, repetition count
 */
function getReviewPriority(review) {
  const now = new Date();
  const nextReview = new Date(review.nextReview);
  const overdueDays = Math.max(0, (now - nextReview) / 86400000);
  
  // Lower EF = harder material = higher priority
  const efPenalty = (3.0 - (review.easinessFactor || 2.5)) * 10;
  
  // Fewer repetitions = less established = higher priority
  const repPenalty = Math.max(0, 5 - (review.repetition || 0)) * 5;
  
  return overdueDays * 10 + efPenalty + repPenalty;
}

/**
 * Estimate retention probability based on time elapsed
 * Uses exponential forgetting curve: R = e^(-t/S)
 * where S = stability (proportional to interval × EF)
 */
function estimateRetention(review) {
  const now = new Date();
  const lastReviewed = new Date(review.lastReviewed);
  const daysSinceReview = (now - lastReviewed) / 86400000;
  
  const stability = (review.interval || 1) * (review.easinessFactor || 2.5);
  const retention = Math.exp(-daysSinceReview / stability);
  
  return Math.round(retention * 100); // percentage
}

module.exports = {
  calculateSM2,
  scoreToQuality,
  getReviewPriority,
  estimateRetention,
};
