/**
 * Performance Forecaster — AI Transformation Phase 2
 * 
 * Provides trend-based performance prediction using linear regression
 * and exponential smoothing. Replaces simple current-vs-previous comparison.
 * 
 * Features:
 *   - Score forecasting for next N sessions
 *   - Trend detection (improving/declining/stable/volatile)
 *   - at-risk early warning
 *   - Goal completion date estimation
 */

const QuizHistory = require('../models/QuizHistory');
const Gamification = require('../models/Gamification');

/**
 * Generate performance forecast for a student
 * @param {string} studentId 
 * @param {number} horizonSessions - Number of future sessions to predict (default: 5)
 * @returns {Object} Forecast data including predictions and trend analysis
 */
async function forecastPerformance(studentId, horizonSessions = 5) {
  try {
    const quizzes = await QuizHistory.find({ studentId })
      .sort({ date: 1 })
      .lean();

    if (quizzes.length < 3) {
      return {
        hasSufficientData: false,
        predictions: [],
        trend: 'insufficient_data',
        message: 'Need at least 3 quiz sessions for forecasting',
      };
    }

    const scores = quizzes.map(q => q.score || 0);
    const dates = quizzes.map(q => new Date(q.date));

    // ─── Linear Regression ────────────────────────────────────
    const { slope, intercept, r2 } = linearRegression(scores);

    // ─── Exponential Smoothing (for short-term prediction) ───
    const alpha = 0.3; // Smoothing factor
    const smoothed = exponentialSmoothing(scores, alpha);
    const lastSmoothed = smoothed[smoothed.length - 1];

    // ─── Generate Predictions ─────────────────────────────────
    const predictions = [];
    for (let i = 1; i <= horizonSessions; i++) {
      // Blend linear regression and exponential smoothing
      const linearPred = slope * (scores.length + i) + intercept;
      const expPred = lastSmoothed + slope * i;
      const blended = linearPred * 0.4 + expPred * 0.6;
      
      // Clamp to 0-100
      const predicted = Math.max(0, Math.min(100, Math.round(blended)));
      
      // Confidence decreases with distance
      const confidence = Math.max(0.3, Math.min(0.95, r2 * (1 - i * 0.1)));
      
      predictions.push({
        sessionNumber: scores.length + i,
        predictedScore: predicted,
        confidence: Math.round(confidence * 100) / 100,
        lowerBound: Math.max(0, predicted - Math.round(20 * (1 - confidence))),
        upperBound: Math.min(100, predicted + Math.round(20 * (1 - confidence))),
      });
    }

    // ─── Trend Analysis ───────────────────────────────────────
    const recentScores = scores.slice(-5);
    const olderScores = scores.slice(-10, -5);
    const trend = analyzeTrend(recentScores, olderScores, slope);

    // ─── Momentum Score (-100 to 100) ─────────────────────────
    const momentum = calculateMomentum(scores);

    // ─── Weekly Aggregated Trend ──────────────────────────────
    const weeklyTrend = getWeeklyTrend(quizzes);

    // ─── Predicted Level-Up Date ──────────────────────────────
    const gamification = await Gamification.findOne({ studentId }).lean();
    const currentLevel = gamification?.currentLevel || 1;
    const levelUpPrediction = predictLevelUp(scores, slope, currentLevel);

    return {
      hasSufficientData: true,
      predictions,
      trend: trend.direction,
      trendStrength: trend.strength,
      trendDescription: getTrendDescription(trend.direction, trend.strength),
      momentum: Math.round(momentum),
      weeklyTrend,
      currentAverage: Math.round(average(recentScores)),
      overallAverage: Math.round(average(scores)),
      r2: Math.round(r2 * 100) / 100, // Model fit quality
      slope: Math.round(slope * 100) / 100,
      totalSessions: scores.length,
      levelUpPrediction,
    };
  } catch (err) {
    console.error('Error forecasting performance:', err.message);
    return { hasSufficientData: false, predictions: [], trend: 'error', message: err.message };
  }
}

/**
 * Forecast per-topic performance
 */
async function forecastTopicPerformance(studentId) {
  try {
    const quizzes = await QuizHistory.find({ studentId }).sort({ date: 1 }).lean();
    
    // Group by topic
    const topicQuizzes = {};
    quizzes.forEach(q => {
      if (!topicQuizzes[q.topic]) topicQuizzes[q.topic] = [];
      topicQuizzes[q.topic].push(q);
    });

    const topicForecasts = {};
    for (const [topic, tQuizzes] of Object.entries(topicQuizzes)) {
      if (tQuizzes.length < 2) {
        topicForecasts[topic] = { trend: 'insufficient_data', avgScore: tQuizzes[0]?.score || 0 };
        continue;
      }

      const scores = tQuizzes.map(q => q.score || 0);
      const { slope } = linearRegression(scores);
      const recentAvg = average(scores.slice(-3));
      const nextPredicted = Math.max(0, Math.min(100, Math.round(recentAvg + slope)));

      topicForecasts[topic] = {
        avgScore: Math.round(average(scores)),
        recentAvg: Math.round(recentAvg),
        nextPredicted,
        trend: slope > 2 ? 'improving' : slope < -2 ? 'declining' : 'stable',
        quizCount: scores.length,
        slope: Math.round(slope * 100) / 100,
      };
    }

    return topicForecasts;
  } catch (err) {
    console.error('Error forecasting topic performance:', err.message);
    return {};
  }
}

// ─── Mathematical Functions ───────────────────────────────────

function linearRegression(y) {
  const n = y.length;
  if (n < 2) return { slope: 0, intercept: y[0] || 0, r2: 0 };

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += y[i];
    sumXY += i * y[i];
    sumX2 += i * i;
    sumY2 += y[i] * y[i];
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // R² (coefficient of determination)
  const yMean = sumY / n;
  let ssRes = 0, ssTot = 0;
  for (let i = 0; i < n; i++) {
    const predicted = slope * i + intercept;
    ssRes += Math.pow(y[i] - predicted, 2);
    ssTot += Math.pow(y[i] - yMean, 2);
  }
  const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;

  return { slope, intercept, r2 };
}

function exponentialSmoothing(data, alpha = 0.3) {
  if (data.length === 0) return [];
  const smoothed = [data[0]];
  for (let i = 1; i < data.length; i++) {
    smoothed.push(alpha * data[i] + (1 - alpha) * smoothed[i - 1]);
  }
  return smoothed;
}

function analyzeTrend(recent, older, slope) {
  const recentAvg = average(recent);
  const olderAvg = older.length > 0 ? average(older) : recentAvg;
  const stdDev = standardDeviation(recent);

  let direction, strength;

  if (stdDev > 25) {
    direction = 'volatile';
    strength = 'high';
  } else if (slope > 3) {
    direction = 'improving';
    strength = slope > 6 ? 'strong' : 'moderate';
  } else if (slope < -3) {
    direction = 'declining';
    strength = slope < -6 ? 'strong' : 'moderate';
  } else {
    direction = 'stable';
    strength = 'steady';
  }

  return { direction, strength, recentAvg, olderAvg };
}

function calculateMomentum(scores) {
  if (scores.length < 3) return 0;
  
  const recent3 = average(scores.slice(-3));
  const prev3 = scores.length >= 6 ? average(scores.slice(-6, -3)) : average(scores.slice(0, -3));
  
  // Momentum ranges from -100 to 100
  return Math.max(-100, Math.min(100, (recent3 - prev3) * 2));
}

function getWeeklyTrend(quizzes) {
  const weeks = {};
  quizzes.forEach(q => {
    const date = new Date(q.date);
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    const key = weekStart.toISOString().split('T')[0];
    if (!weeks[key]) weeks[key] = [];
    weeks[key].push(q.score || 0);
  });

  return Object.entries(weeks)
    .map(([week, scores]) => ({
      week,
      avgScore: Math.round(average(scores)),
      quizCount: scores.length,
    }))
    .slice(-8); // Last 8 weeks
}

function predictLevelUp(scores, slope, currentLevel) {
  // Score thresholds for level-up (need consistent 80+)
  const targetScore = 80;
  const currentAvg = average(scores.slice(-5));

  if (currentLevel >= 5) return { message: 'Already at max level!', daysEstimate: null };
  if (currentAvg >= targetScore) return { message: 'Level up is imminent with continued performance!', daysEstimate: 3 };
  
  if (slope <= 0) {
    return { message: 'Focus on improving scores to progress to the next level', daysEstimate: null };
  }

  // Estimate sessions needed to reach target
  const scoreDelta = targetScore - currentAvg;
  const sessionsNeeded = Math.ceil(scoreDelta / slope) + 3; // +3 for consistency requirement
  const daysEstimate = Math.ceil(sessionsNeeded * 2); // Assume ~1 quiz every 2 days

  return {
    message: `At your current pace, you could level up in approximately ${daysEstimate} days`,
    daysEstimate,
    sessionsNeeded,
  };
}

function getTrendDescription(direction, strength) {
  const descriptions = {
    improving: {
      strong: 'Excellent progress! Your scores are rising rapidly. Keep pushing!',
      moderate: 'Good improvement trend. You\'re steadily getting better.',
    },
    declining: {
      strong: 'Your scores have dropped significantly. Consider reviewing fundamentals.',
      moderate: 'Slight decline in performance. A focused review session could help.',
    },
    stable: {
      steady: 'Your performance is consistent. Challenge yourself with harder questions to grow.',
    },
    volatile: {
      high: 'Your scores vary a lot. Try to build more consistent study habits.',
    },
    insufficient_data: { '': 'Take a few more quizzes to unlock performance predictions.' },
  };

  return descriptions[direction]?.[strength] || 'Keep practicing to build your learning profile.';
}

// ─── Helpers ──────────────────────────────────────────────────

function average(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function standardDeviation(arr) {
  if (arr.length < 2) return 0;
  const avg = average(arr);
  return Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / arr.length);
}

module.exports = {
  forecastPerformance,
  forecastTopicPerformance,
};
