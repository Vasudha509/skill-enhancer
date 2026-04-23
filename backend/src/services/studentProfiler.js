/**
 * Student Profiler Service — AI Transformation Phase 2
 * 
 * Computes behavioral features and classifies students into personas:
 *   - consistent_learner: Regular study habits, steady improvement
 *   - cramming_learner: Bursts of activity followed by inactivity
 *   - explorer: Tries many topics, doesn't go deep
 *   - topic_specialist: Deep focus on few topics
 *   - casual_learner: Low frequency, moderate engagement
 *   - at_risk: Declining engagement, low scores
 * 
 * Also detects engagement states and predicts dropout risk.
 */

const QuizHistory = require('../models/QuizHistory');
const Gamification = require('../models/Gamification');
const ChatMessage = require('../models/ChatMessage');
const ReviewSchedule = require('../models/ReviewSchedule');
const LearningPath = require('../models/LearningPath');
const ContentRecommendation = require('../models/ContentRecommendation');
const StudentProfile = require('../models/StudentProfile');
const Student = require('../models/Student');

/**
 * Compute all behavioral features for a student
 */
async function computeFeatures(studentId) {
  try {
    const [student, quizzes, gamification, chats, reviews, paths, content] = await Promise.all([
      Student.findOne({ studentId }).lean(),
      QuizHistory.find({ studentId }).sort({ date: -1 }).lean(),
      Gamification.findOne({ studentId }).lean(),
      ChatMessage.countDocuments({ studentId }),
      ReviewSchedule.find({ studentId }).lean(),
      LearningPath.find({ studentId }).lean(),
      ContentRecommendation.find({ studentId }).lean(),
    ]);

    const now = new Date();
    const regDate = student?.registrationDate || student?.createdAt || now;
    const daysSinceReg = Math.max(1, Math.floor((now - new Date(regDate)) / 86400000));

    // ─── Quiz Behavior Features ─────────────────────────────
    const scores = quizzes.map(q => q.score || 0);
    const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const scoreStdDev = standardDeviation(scores);

    // Topic diversity
    const topicSet = new Set(quizzes.map(q => q.topic));
    const topicCount = topicSet.size;

    // Improvement rate (slope of last 10 scores)
    const improvementRate = calculateSlope(scores.slice(0, 10).reverse());

    // Time per question estimate
    const avgTimePerQuestion = quizzes.length > 0
      ? quizzes.reduce((s, q) => s + (q.timeSpent || 0), 0) / Math.max(1, quizzes.reduce((s, q) => s + (q.totalQuestions || 0), 0)) * 60
      : 0;

    // Difficulty preference
    const diffCounts = { easy: 0, medium: 0, hard: 0 };
    quizzes.forEach(q => {
      const d = (q.difficulty || 'medium').toLowerCase();
      if (d.includes('easy') || d.includes('beginner')) diffCounts.easy++;
      else if (d.includes('hard') || d.includes('advanced') || d.includes('expert')) diffCounts.hard++;
      else diffCounts.medium++;
    });
    const difficultyPreference = Object.entries(diffCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'medium';

    // ─── Activity Pattern Features ──────────────────────────
    // Calculate active days from quiz dates
    const activeDaySet = new Set(quizzes.map(q => new Date(q.date).toISOString().split('T')[0]));
    const totalActiveDays = activeDaySet.length;

    // Sessions per week
    const weeksActive = Math.max(1, daysSinceReg / 7);
    const sessionsPerWeek = totalActiveDays / weeksActive;

    // Preferred time of day
    const hourCounts = { morning: 0, afternoon: 0, evening: 0, night: 0 };
    quizzes.forEach(q => {
      const hour = new Date(q.date).getHours();
      if (hour >= 5 && hour < 12) hourCounts.morning++;
      else if (hour >= 12 && hour < 17) hourCounts.afternoon++;
      else if (hour >= 17 && hour < 21) hourCounts.evening++;
      else hourCounts.night++;
    });
    const preferredTimeOfDay = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown';

    // ─── Engagement Features ────────────────────────────────
    const streak = gamification?.currentStreak || 0;
    const longestStreak = gamification?.longestStreak || 0;
    const streakConsistencyRatio = daysSinceReg > 0 ? longestStreak / daysSinceReg : 0;

    const chatbotUsageRate = totalActiveDays > 0 ? chats / totalActiveDays : 0;

    const completedContent = content.filter(c => c.completed).length;
    const contentCompletionRate = content.length > 0 ? completedContent / content.length : 0;

    const dueReviews = reviews.filter(r => new Date(r.nextReview) <= now).length;
    const completedReviews = reviews.filter(r => r.status === 'completed').length;
    const reviewAdherenceRate = reviews.length > 0 ? completedReviews / reviews.length : 0;

    // Quiz abandon rate (quizzes with very low question count relative to others)
    const avgQuestions = quizzes.length > 0
      ? quizzes.reduce((s, q) => s + (q.totalQuestions || 0), 0) / quizzes.length
      : 0;
    const abandoned = quizzes.filter(q => (q.totalQuestions || 0) < avgQuestions * 0.3).length;
    const quizAbandonRate = quizzes.length > 0 ? abandoned / quizzes.length : 0;

    return {
      totalSessions: totalActiveDays,
      avgSessionDuration: quizzes.length > 0 ? Math.round(quizzes.reduce((s, q) => s + (q.timeSpent || 0), 0) / quizzes.length) : 0,
      sessionsPerWeek: round2(sessionsPerWeek),
      preferredTimeOfDay,
      totalQuizzes: quizzes.length,
      avgScore: round2(avgScore),
      scoreStdDev: round2(scoreStdDev),
      avgTimePerQuestion: round2(avgTimePerQuestion),
      improvementRate: round2(improvementRate),
      topicCount,
      difficultyPreference,
      daysSinceRegistration: daysSinceReg,
      totalActiveDays,
      streakConsistencyRatio: round2(streakConsistencyRatio),
      chatbotUsageRate: round2(chatbotUsageRate),
      contentCompletionRate: round2(contentCompletionRate),
      reviewAdherenceRate: round2(reviewAdherenceRate),
      quizAbandonRate: round2(quizAbandonRate),
    };
  } catch (err) {
    console.error('Error computing features:', err.message);
    return null;
  }
}

/**
 * Classify student into a persona based on behavioral features
 * Uses rule-based classification (Phase 1), to be replaced by K-Means in Phase 3
 */
function classifyPersona(features) {
  if (!features) return { persona: 'unclassified', confidence: 0, description: '' };

  const {
    sessionsPerWeek, improvementRate, topicCount, totalQuizzes,
    avgScore, scoreStdDev, streakConsistencyRatio, quizAbandonRate,
    totalActiveDays, daysSinceRegistration,
  } = features;

  const scores = {};

  // ─── Consistent Learner ─────────────────────────────────
  // Regular activity, steady scores, good streak
  scores.consistent_learner = 0;
  if (sessionsPerWeek >= 3) scores.consistent_learner += 30;
  else if (sessionsPerWeek >= 1.5) scores.consistent_learner += 15;
  if (scoreStdDev < 15) scores.consistent_learner += 25;
  if (streakConsistencyRatio > 0.3) scores.consistent_learner += 25;
  if (improvementRate > 0) scores.consistent_learner += 20;

  // ─── Cramming Learner ──────────────────────────────────
  // Burst activity, high variance in session frequency
  scores.cramming_learner = 0;
  if (totalQuizzes > 5 && sessionsPerWeek < 2 && totalActiveDays < daysSinceRegistration * 0.3) scores.cramming_learner += 40;
  if (scoreStdDev > 20) scores.cramming_learner += 30;
  if (streakConsistencyRatio < 0.15) scores.cramming_learner += 30;

  // ─── Explorer ──────────────────────────────────────────
  // Many different topics, lower depth per topic
  scores.explorer = 0;
  if (topicCount >= 5) scores.explorer += 40;
  else if (topicCount >= 3) scores.explorer += 20;
  if (totalQuizzes > 0 && totalQuizzes / topicCount < 3) scores.explorer += 30;
  if (avgScore >= 40 && avgScore < 75) scores.explorer += 30;

  // ─── Topic Specialist ─────────────────────────────────
  // Few topics, high depth and scores
  scores.topic_specialist = 0;
  if (topicCount <= 2 && totalQuizzes >= 5) scores.topic_specialist += 40;
  if (totalQuizzes > 0 && totalQuizzes / Math.max(1, topicCount) >= 5) scores.topic_specialist += 30;
  if (avgScore >= 75) scores.topic_specialist += 30;

  // ─── Casual Learner ────────────────────────────────────
  // Low frequency, moderate engagement
  scores.casual_learner = 0;
  if (sessionsPerWeek < 1) scores.casual_learner += 40;
  if (totalQuizzes < 10 && daysSinceRegistration > 14) scores.casual_learner += 30;
  if (avgScore >= 40 && avgScore < 70) scores.casual_learner += 30;

  // ─── At Risk ───────────────────────────────────────────
  // Declining engagement, low scores, high abandon rate
  scores.at_risk = 0;
  if (improvementRate < -2) scores.at_risk += 30;
  if (avgScore < 40) scores.at_risk += 25;
  if (quizAbandonRate > 0.3) scores.at_risk += 25;
  if (sessionsPerWeek < 0.5 && daysSinceRegistration > 14) scores.at_risk += 20;

  // Find the highest scoring persona
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [persona, score] = sorted[0];
  const confidence = Math.min(1, score / 100);

  const descriptions = {
    consistent_learner: 'You have great study habits! You practice regularly and show steady improvement. Keep up the excellent routine.',
    cramming_learner: 'You tend to study in intense bursts. Try spreading your practice over more days for better retention.',
    explorer: 'You love exploring new topics! Consider going deeper into your favorites to build stronger expertise.',
    topic_specialist: 'You\'re building deep expertise in your chosen topics. Consider branching out occasionally to broaden your skills.',
    casual_learner: 'You learn at a relaxed pace. Setting small daily goals could help you make faster progress.',
    at_risk: 'Your engagement has been declining. Let\'s get back on track! Try starting with an easy quiz to rebuild momentum.',
  };

  return {
    persona,
    confidence: round2(confidence),
    description: descriptions[persona] || '',
  };
}

/**
 * Detect engagement state using activity patterns
 */
function detectEngagementState(features) {
  if (!features) return 'new';

  const { totalQuizzes, sessionsPerWeek, improvementRate, daysSinceRegistration } = features;

  if (totalQuizzes === 0 || daysSinceRegistration < 3) return 'new';
  if (sessionsPerWeek >= 4 && improvementRate >= 0) return 'highly_engaged';
  if (sessionsPerWeek >= 1.5) return 'engaged';
  if (sessionsPerWeek < 0.5 || improvementRate < -3) return 'disengaged';
  return 'declining';
}

/**
 * Calculate dropout risk score (0-100)
 */
function calculateRiskScore(features) {
  if (!features) return 50;

  let risk = 0;

  // Inactivity
  if (features.sessionsPerWeek < 0.5) risk += 25;
  else if (features.sessionsPerWeek < 1) risk += 15;

  // Score decline
  if (features.improvementRate < -3) risk += 20;
  else if (features.improvementRate < -1) risk += 10;

  // Low scores
  if (features.avgScore < 30) risk += 20;
  else if (features.avgScore < 50) risk += 10;

  // High abandon rate
  if (features.quizAbandonRate > 0.4) risk += 15;
  else if (features.quizAbandonRate > 0.2) risk += 8;

  // Low streak consistency
  if (features.streakConsistencyRatio < 0.05) risk += 10;

  // Low review adherence
  if (features.reviewAdherenceRate < 0.2 && features.totalQuizzes > 5) risk += 10;

  return Math.min(100, risk);
}

/**
 * Full profile computation and save
 */
async function profileStudent(studentId) {
  try {
    const features = await computeFeatures(studentId);
    if (!features) return null;

    const { persona, confidence, description } = classifyPersona(features);
    const engagementState = detectEngagementState(features);
    const riskScore = calculateRiskScore(features);

    // Determine strong and weak topics
    const quizzes = await QuizHistory.find({ studentId }).lean();
    const topicStats = {};
    quizzes.forEach(q => {
      if (!topicStats[q.topic]) topicStats[q.topic] = [];
      topicStats[q.topic].push(q.score || 0);
    });

    const strongTopics = [];
    const weakTopics = [];
    Object.entries(topicStats).forEach(([topic, scores]) => {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      if (avg >= 75) strongTopics.push(topic);
      else if (avg < 50) weakTopics.push(topic);
    });

    // Recommended topics: weak topics first, then new topics
    const allTopics = ['Python', 'JavaScript', 'React', 'Data Structures', 'Algorithms', 'HTML', 'CSS', 'SQL', 'Web Development', 'Machine Learning'];
    const attemptedTopics = new Set(Object.keys(topicStats));
    const newTopics = allTopics.filter(t => !attemptedTopics.has(t));
    const recommendedTopics = [...weakTopics, ...newTopics].slice(0, 5);

    // Predict days until dropout based on risk
    const predictedDropoffDays = riskScore > 60 ? Math.round((100 - riskScore) / 5) * 7 : null;

    // Save/update profile
    const profile = await StudentProfile.findOneAndUpdate(
      { studentId },
      {
        features,
        persona,
        personaConfidence: confidence,
        personaDescription: description,
        engagementState,
        riskScore,
        predictedDropoffDays,
        strongTopics,
        weakTopics,
        recommendedTopics,
        lastProfiledAt: new Date(),
        profileVersion: 1,
      },
      { upsert: true, new: true }
    ).lean();

    return profile;
  } catch (err) {
    console.error('Error profiling student:', err.message);
    return null;
  }
}

// ─── Helpers ──────────────────────────────────────────────────

function standardDeviation(arr) {
  if (arr.length < 2) return 0;
  const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / arr.length);
}

function calculateSlope(scores) {
  if (scores.length < 2) return 0;
  const n = scores.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i; sumY += scores[i]; sumXY += i * scores[i]; sumX2 += i * i;
  }
  return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = {
  computeFeatures,
  classifyPersona,
  detectEngagementState,
  calculateRiskScore,
  profileStudent,
};
