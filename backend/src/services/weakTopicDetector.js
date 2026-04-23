/**
 * Weak Topic Detector — AI Transformation Phase 2
 * 
 * Replaces simple "average < 70%" threshold with pattern-based
 * weak topic detection using error analysis, trend analysis, and
 * concept-level granularity.
 * 
 * Features:
 *   - Multi-signal weakness scoring
 *   - Specific concept weakness identification
 *   - Actionable recommendations per weak area
 *   - Weakness severity classification (critical/moderate/emerging)
 */

const QuizHistory = require('../models/QuizHistory');
const ConceptMastery = require('../models/ConceptMastery');

/**
 * Detect weak topics for a student with rich analysis
 * @param {string} studentId 
 * @returns {Array} Ranked weak topics with severity, evidence, and recommendations
 */
async function detectWeakTopics(studentId) {
  try {
    const quizzes = await QuizHistory.find({ studentId })
      .sort({ date: -1 })
      .lean();

    if (!quizzes.length) return [];

    // Group quizzes by topic
    const topicData = {};
    quizzes.forEach(q => {
      if (!topicData[q.topic]) topicData[q.topic] = [];
      topicData[q.topic].push(q);
    });

    const weakTopics = [];

    for (const [topic, tQuizzes] of Object.entries(topicData)) {
      const analysis = analyzeTopicWeakness(topic, tQuizzes);
      if (analysis.isWeak) {
        // Enrich with concept-level data if available
        const conceptData = await ConceptMastery.find({ studentId, topic }).lean();
        analysis.weakConcepts = getWeakConcepts(conceptData);
        analysis.recommendations = generateRecommendations(topic, analysis);
        weakTopics.push(analysis);
      }
    }

    // Sort by weakness score (most severe first)
    weakTopics.sort((a, b) => b.weaknessScore - a.weaknessScore);

    return weakTopics;
  } catch (err) {
    console.error('Error detecting weak topics:', err.message);
    return [];
  }
}

/**
 * Analyze a single topic for weakness signals
 */
function analyzeTopicWeakness(topic, quizzes) {
  const scores = quizzes.map(q => q.score || 0);
  const allScoreAvg = average(scores);
  const recentScores = scores.slice(0, 5); // Already sorted desc
  const recentAvg = average(recentScores);

  // ─── Signal 1: Low Average (weight: 0.25) ──────────────────
  // Traditional signal, but weighted less
  const lowAvgSignal = Math.max(0, (60 - allScoreAvg) / 60); // 0-1, higher = worse

  // ─── Signal 2: Declining Trend (weight: 0.20) ──────────────
  const olderScores = scores.slice(5, 10);
  const olderAvg = olderScores.length ? average(olderScores) : allScoreAvg;
  const trendDelta = recentAvg - olderAvg;
  const decliningSignal = Math.max(0, (-trendDelta) / 30); // 0-1, bigger decline = worse

  // ─── Signal 3: Consistency of Failure (weight: 0.20) ───────
  const failCount = recentScores.filter(s => s < 60).length;
  const consistentFailSignal = failCount / Math.max(1, recentScores.length);

  // ─── Signal 4: Time Spent Analysis (weight: 0.15) ──────────
  // If student spends a lot of time but still scores low → struggling
  const avgTime = average(quizzes.map(q => q.timeSpent || 0));
  const timeScoreRatio = avgTime > 0 && allScoreAvg < 70
    ? Math.min(1, avgTime / 600) * (1 - allScoreAvg / 100)
    : 0;

  // ─── Signal 5: No Recent Attempts (weight: 0.10) ───────────
  // Avoidance behavior might indicate discomfort with topic
  const daysSinceAttempt = quizzes[0]
    ? (Date.now() - new Date(quizzes[0].date).getTime()) / (1000 * 60 * 60 * 24)
    : Infinity;
  const avoidanceSignal = quizzes.length >= 3 && daysSinceAttempt > 14
    ? Math.min(1, daysSinceAttempt / 30)
    : 0;

  // ─── Signal 6: Low Max Streak (weight: 0.10) ───────────────
  // Low streaks = inconsistent knowledge even within quizzes
  const avgMaxStreak = average(quizzes.map(q => q.maxStreak || 0));
  const lowStreakSignal = Math.max(0, 1 - avgMaxStreak / 5);

  // ─── Weighted Combination ──────────────────────────────────
  const weaknessScore = (
    lowAvgSignal     * 0.25 +
    decliningSignal  * 0.20 +
    consistentFailSignal * 0.20 +
    timeScoreRatio   * 0.15 +
    avoidanceSignal  * 0.10 +
    lowStreakSignal  * 0.10
  ) * 100; // Scale to 0-100

  // Determine severity
  let severity;
  if (weaknessScore >= 50) severity = 'critical';
  else if (weaknessScore >= 25) severity = 'moderate';
  else if (weaknessScore >= 12) severity = 'emerging';
  else severity = 'low';

  const isWeak = weaknessScore >= 12; // Threshold for flagging

  return {
    topic,
    isWeak,
    weaknessScore: Math.round(weaknessScore),
    severity,
    recentAvg: Math.round(recentAvg),
    overallAvg: Math.round(allScoreAvg),
    quizCount: quizzes.length,
    daysSinceAttempt: Math.round(daysSinceAttempt),
    signals: {
      lowAverage: Math.round(lowAvgSignal * 100),
      declining: Math.round(decliningSignal * 100),
      consistentFailure: Math.round(consistentFailSignal * 100),
      struggling: Math.round(timeScoreRatio * 100),
      avoidance: Math.round(avoidanceSignal * 100),
      lowStreak: Math.round(lowStreakSignal * 100),
    },
    weakConcepts: [], // Populated by caller
    recommendations: [], // Populated by caller
  };
}

/**
 * Extract weak concepts from ConceptMastery data
 */
function getWeakConcepts(conceptData) {
  if (!conceptData?.length) return [];

  return conceptData
    .filter(c => c.pMastered < 0.5) // Not yet mastered
    .sort((a, b) => a.pMastered - b.pMastered)
    .slice(0, 5)
    .map(c => ({
      concept: c.concept,
      mastery: Math.round(c.pMastered * 100),
      attempts: c.attemptHistory?.length || 0,
      commonErrors: c.commonErrors?.slice(0, 3) || [],
    }));
}

/**
 * Generate actionable recommendations based on weakness analysis
 */
function generateRecommendations(topic, analysis) {
  const recs = [];

  if (analysis.signals.lowAverage > 50) {
    recs.push({
      priority: 'high',
      action: 'review_fundamentals',
      message: `Start with beginner-level ${topic} content to rebuild your foundation.`,
    });
  }

  if (analysis.signals.declining > 40) {
    recs.push({
      priority: 'high',
      action: 'spaced_repetition',
      message: `Schedule regular ${topic} review sessions — your knowledge is fading over time.`,
    });
  }

  if (analysis.signals.consistentFailure > 50) {
    recs.push({
      priority: 'high',
      action: 'targeted_practice',
      message: `Focus on targeted practice quizzes for ${topic} before attempting full assessments.`,
    });
  }

  if (analysis.signals.struggling > 30) {
    recs.push({
      priority: 'medium',
      action: 'learning_resources',
      message: `You're spending time on ${topic} but struggling. Try different learning materials or ask for help in the chatbot.`,
    });
  }

  if (analysis.signals.avoidance > 30) {
    recs.push({
      priority: 'medium',
      action: 'take_quiz',
      message: `You haven't practiced ${topic} recently. A quick review quiz can help retain what you know.`,
    });
  }

  if (analysis.weakConcepts.length > 0) {
    const conceptNames = analysis.weakConcepts.slice(0, 3).map(c => c.concept).join(', ');
    recs.push({
      priority: 'high',
      action: 'concept_focus',
      message: `Focus specifically on these ${topic} concepts: ${conceptNames}`,
    });
  }

  if (analysis.signals.lowStreak > 60) {
    recs.push({
      priority: 'medium',
      action: 'consistency_practice',
      message: `Work on building answer streaks in ${topic} — aim for 3+ correct in a row.`,
    });
  }

  // Always add at least one recommendation
  if (recs.length === 0) {
    recs.push({
      priority: 'low',
      action: 'continue_practice',
      message: `Keep practicing ${topic}. You're showing signs of early difficulty but can improve quickly.`,
    });
  }

  return recs.sort((a, b) => {
    const p = { high: 3, medium: 2, low: 1 };
    return (p[b.priority] || 0) - (p[a.priority] || 0);
  });
}

/**
 * Get a quick summary of all topic strengths/weaknesses
 */
async function getTopicHealthMap(studentId) {
  try {
    const quizzes = await QuizHistory.find({ studentId }).sort({ date: -1 }).lean();
    const topicData = {};
    quizzes.forEach(q => {
      if (!topicData[q.topic]) topicData[q.topic] = [];
      topicData[q.topic].push(q);
    });

    const healthMap = {};
    for (const [topic, tQuizzes] of Object.entries(topicData)) {
      const scores = tQuizzes.map(q => q.score || 0);
      const recentAvg = average(scores.slice(0, 3));
      const overallAvg = average(scores);

      let health;
      if (recentAvg >= 85) health = 'strong';
      else if (recentAvg >= 70) health = 'good';
      else if (recentAvg >= 50) health = 'needs_work';
      else health = 'weak';

      healthMap[topic] = {
        health,
        recentAvg: Math.round(recentAvg),
        overallAvg: Math.round(overallAvg),
        quizCount: tQuizzes.length,
        lastAttempt: tQuizzes[0]?.date || null,
      };
    }

    return healthMap;
  } catch (err) {
    console.error('Error generating topic health map:', err.message);
    return {};
  }
}

function average(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

module.exports = {
  detectWeakTopics,
  getTopicHealthMap,
};
