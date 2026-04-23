/**
 * Adaptive Difficulty Engine — AI Transformation Phase 2
 * 
 * Replaces the crude 3-bucket difficulty system (beginner/intermediate/advanced)
 * with an IRT-inspired continuous difficulty model that considers:
 *   - Student's estimated ability (θ) per topic
 *   - Recent performance trajectory (improving/declining/stable)
 *   - Time gap since last attempt (forgetting curve)
 *   - Confidence level based on consistency
 * 
 * Outputs a continuous difficulty target (1.0 - 10.0) and maps to
 * optimal question selection parameters.
 */

const QuizHistory = require('../models/QuizHistory');
const ConceptMastery = require('../models/ConceptMastery');

/**
 * Estimate student's ability parameter θ for a topic
 * Uses a simplified IRT-inspired approach based on historical performance
 * θ ranges from 1.0 (beginner) to 10.0 (expert)
 * 
 * @param {string} studentId 
 * @param {string} topic 
 * @returns {Object} { theta, confidence, trend, optimalDifficulty, difficultyLabel }
 */
async function estimateAbility(studentId, topic) {
  try {
    // Fetch quiz history for this topic
    const quizzes = await QuizHistory.find({ studentId, topic })
      .sort({ date: -1 })
      .limit(20)
      .lean();

    if (quizzes.length === 0) {
      return {
        theta: 3.0,
        confidence: 0.1,
        trend: 'unknown',
        optimalDifficulty: 3.0,
        difficultyLabel: 'beginner',
        isNewTopic: true,
      };
    }

    // ─── Base Ability from Score Distribution ──────────────────
    const scores = quizzes.map(q => q.score || 0);
    const recentScores = scores.slice(0, 5);
    const olderScores = scores.slice(5, 15);

    const recentAvg = average(recentScores);
    const overallAvg = average(scores);

    // Map score to θ: 0% → 1.0, 100% → 10.0
    const baseTheta = 1.0 + (overallAvg / 100) * 9.0;

    // ─── Recency-Weighted Adjustment ──────────────────────────
    // More recent performance matters more
    const recencyWeight = 0.7;
    const recentTheta = 1.0 + (recentAvg / 100) * 9.0;
    const olderAvg = olderScores.length > 0 ? average(olderScores) : overallAvg;
    const olderTheta = 1.0 + (olderAvg / 100) * 9.0;
    const weightedTheta = recentTheta * recencyWeight + olderTheta * (1 - recencyWeight);

    // ─── Trend Analysis ───────────────────────────────────────
    const trend = calculateTrend(scores);
    let trendAdjustment = 0;
    if (trend === 'improving') trendAdjustment = 0.5;      // Push slightly harder
    else if (trend === 'declining') trendAdjustment = -0.5; // Ease up slightly
    else if (trend === 'volatile') trendAdjustment = -0.3;  // Stabilize

    // ─── Time Decay (Forgetting Curve) ────────────────────────
    const lastQuizDate = new Date(quizzes[0].date);
    const daysSinceLastQuiz = (Date.now() - lastQuizDate.getTime()) / 86400000;
    let timeDecay = 0;
    if (daysSinceLastQuiz > 30) timeDecay = -1.0;
    else if (daysSinceLastQuiz > 14) timeDecay = -0.5;
    else if (daysSinceLastQuiz > 7) timeDecay = -0.25;

    // ─── Consistency Bonus ────────────────────────────────────
    const consistency = 1 - (standardDeviation(recentScores) / 100);
    const consistencyBonus = consistency > 0.7 ? 0.3 : 0;

    // ─── Final θ Calculation ──────────────────────────────────
    let theta = weightedTheta + trendAdjustment + timeDecay + consistencyBonus;
    theta = Math.max(1.0, Math.min(10.0, theta));

    // ─── Confidence (0.0 - 1.0) ──────────────────────────────
    const confidence = Math.min(1.0, quizzes.length / 10) * consistency;

    // ─── Optimal Difficulty Target ────────────────────────────
    // Target questions slightly above current ability (zone of proximal development)
    const optimalDifficulty = Math.min(10.0, theta + 0.5);

    // ─── Map to Label ─────────────────────────────────────────
    const difficultyLabel = thetaToDifficultyLabel(optimalDifficulty);

    return {
      theta: round2(theta),
      confidence: round2(confidence),
      trend,
      optimalDifficulty: round2(optimalDifficulty),
      difficultyLabel,
      isNewTopic: false,
      stats: {
        quizCount: quizzes.length,
        recentAvg: round2(recentAvg),
        overallAvg: round2(overallAvg),
        daysSinceLastQuiz: Math.round(daysSinceLastQuiz),
        scoreStdDev: round2(standardDeviation(recentScores)),
      },
    };
  } catch (err) {
    console.error('Error estimating ability:', err.message);
    return {
      theta: 3.0,
      confidence: 0.1,
      trend: 'unknown',
      optimalDifficulty: 3.5,
      difficultyLabel: 'intermediate',
      isNewTopic: false,
    };
  }
}

/**
 * Get optimal difficulty for quiz generation prompt
 * Returns enhanced difficulty descriptor for Gemini prompt
 */
function getDifficultyDescriptor(optimalDifficulty) {
  if (optimalDifficulty <= 2.0) return 'very easy beginner level — use simple concepts and straightforward questions';
  if (optimalDifficulty <= 3.5) return 'easy to moderate beginner level — introduce basic concepts with some reasoning';
  if (optimalDifficulty <= 5.0) return 'intermediate level — test understanding with scenarios and applied knowledge';
  if (optimalDifficulty <= 6.5) return 'intermediate to advanced — include tricky edge cases and deeper understanding';
  if (optimalDifficulty <= 8.0) return 'advanced level — complex problems requiring multi-step reasoning';
  return 'expert level — challenging questions that test deep mastery and edge cases';
}

/**
 * Calculate multi-topic ability profile for a student
 */
async function getAbilityProfile(studentId) {
  try {
    const quizzes = await QuizHistory.find({ studentId }).lean();
    const topicSet = [...new Set(quizzes.map(q => q.topic))];
    
    const profile = {};
    for (const topic of topicSet) {
      profile[topic] = await estimateAbility(studentId, topic);
    }
    
    return profile;
  } catch (err) {
    console.error('Error building ability profile:', err.message);
    return {};
  }
}

// ─── Helper Functions ─────────────────────────────────────────

function average(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function standardDeviation(arr) {
  if (arr.length < 2) return 0;
  const avg = average(arr);
  const squareDiffs = arr.map(v => Math.pow(v - avg, 2));
  return Math.sqrt(average(squareDiffs));
}

function calculateTrend(scores) {
  if (scores.length < 3) return 'insufficient_data';
  
  // Simple linear regression slope on last 5+ scores (reversed to chronological)
  const recent = scores.slice(0, Math.min(scores.length, 8)).reverse();
  const n = recent.length;
  
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += recent[i];
    sumXY += i * recent[i];
    sumX2 += i * i;
  }
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const stdDev = standardDeviation(recent);
  
  if (Math.abs(slope) < 1.5) return 'stable';
  if (stdDev > 25) return 'volatile';
  if (slope > 1.5) return 'improving';
  if (slope < -1.5) return 'declining';
  return 'stable';
}

function thetaToDifficultyLabel(theta) {
  if (theta <= 2.5) return 'beginner';
  if (theta <= 4.5) return 'easy';
  if (theta <= 6.0) return 'intermediate';
  if (theta <= 7.5) return 'advanced';
  return 'expert';
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = {
  estimateAbility,
  getDifficultyDescriptor,
  getAbilityProfile,
};
