const express = require('express');
const router = express.Router();
const QuizHistory = require('../models/QuizHistory');
const ProgressReport = require('../models/ProgressReport');
const { getGeminiResponse } = require('../services/gemini');
const { forecastPerformance, forecastTopicPerformance } = require('../services/performanceForecaster');
const { profileStudent } = require('../services/studentProfiler');
const { detectWeakTopics } = require('../services/weakTopicDetector');

// GET /api/analytics/:studentId
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const range = req.query.range || 'all';

    // Fetch all quizzes for this student from MongoDB
    const allQuizzes = await QuizHistory.find({ studentId }).sort({ date: 1 }).lean();

    const filteredQuizzes = filterByDateRange(allQuizzes, range);
    const previousQuizzes = getPreviousPeriodQuizzes(allQuizzes, range);

    const totalQuizzes = filteredQuizzes.length;
    const averageScore = calcAvg(filteredQuizzes);
    const studyHours = Math.round(totalQuizzes * 0.5);

    const performanceData = getPerformanceTrend(filteredQuizzes);
    const topicData = getTopicDistribution(filteredQuizzes);
    const topics = getTopicMastery(filteredQuizzes);
    const activityData = getActivityHeatmap(allQuizzes);
    const masteredTopics = topics.filter((t) => t.mastery >= 80).length;

    const quizTrend = calculateTrend(totalQuizzes, previousQuizzes.length);
    const scoreTrend = calculateTrend(averageScore, calcAvg(previousQuizzes));

    let insights = [];
    try {
      insights = await generateInsights(studentId, { totalQuizzes, averageScore, topics, range });
    } catch (_) {
      insights = [
        'Keep practicing regularly to maintain your learning momentum.',
        'Focus on understanding concepts rather than memorizing answers.',
        'Review your weak areas to build a stronger foundation.',
      ];
    }

    // ─── AI Enhancement: Fetch ML-powered predictions (non-blocking) ───
    let forecast = null, studentProfile = null, mlWeakTopics = null;
    try {
      const [f, p, w] = await Promise.all([
        forecastPerformance(studentId, 5).catch(() => null),
        profileStudent(studentId).catch(() => null),
        detectWeakTopics(studentId).catch(() => null),
      ]);
      forecast = f;
      studentProfile = p;
      mlWeakTopics = w;
    } catch (_mlErr) {
      // ML features are enhancement only — never break base analytics
    }

    res.json({
      ok: true,
      totalQuizzes,
      averageScore,
      studyHours,
      masteredTopics,
      quizTrend,
      scoreTrend,
      hoursTrend: quizTrend,
      masteryTrend: 0,
      performanceData,
      topicData,
      topics,
      activityData,
      insights,
      // ML-enhanced fields (null if not available)
      forecast,
      studentProfile,
      mlWeakTopics,
    });
  } catch (err) {
    console.error('âŒ Error generating analytics:', err);
    res.status(500).json({
      ok: false,
      error: 'Internal server error',
      totalQuizzes: 0, averageScore: 0, studyHours: 0, masteredTopics: 0,
      quizTrend: 0, scoreTrend: 0, hoursTrend: 0, masteryTrend: 0,
      performanceData: [], topicData: [], topics: [], activityData: [],
      insights: ['No analytics available. Please take some quizzes to see your progress.'],
    });
  }
});

// â”€â”€â”€ Helper functions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function filterByDateRange(quizzes, range) {
  if (range === 'all') return quizzes;
  const cutoff = new Date();
  if (range === 'week') cutoff.setDate(cutoff.getDate() - 7);
  else if (range === 'month') cutoff.setMonth(cutoff.getMonth() - 1);
  return quizzes.filter((q) => new Date(q.date) >= cutoff);
}

function getPreviousPeriodQuizzes(quizzes, range) {
  if (range === 'all') return [];
  const now = Date.now();
  const ms = range === 'week' ? 7 * 86400000 : 30 * 86400000;
  return quizzes.filter((q) => {
    const t = new Date(q.date).getTime();
    return t >= now - 2 * ms && t < now - ms;
  });
}

function calculateTrend(current, previous) {
  if (!previous) return 0;
  return Math.round(((current - previous) / previous) * 100);
}

function calcAvg(quizzes) {
  if (!quizzes.length) return 0;
  return Math.round(quizzes.reduce((s, q) => s + (q.score || 0), 0) / quizzes.length);
}

function getPerformanceTrend(quizzes) {
  return quizzes.slice(-7).map((q) => ({
    date: new Date(q.date).toLocaleDateString(),
    score: q.score || 0,
  }));
}

function getTopicDistribution(quizzes) {
  const counts = {};
  quizzes.forEach((q) => {
    counts[q.topic] = (counts[q.topic] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

function getTopicMastery(quizzes) {
  const stats = {};
  quizzes.forEach((q) => {
    if (!stats[q.topic]) stats[q.topic] = { scores: [], attempts: 0 };
    stats[q.topic].scores.push(q.score || 0);
    stats[q.topic].attempts++;
  });
  return Object.entries(stats)
    .map(([topic, s]) => ({
      name: topic,
      mastery: Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length),
      attempts: s.attempts,
    }))
    .sort((a, b) => b.mastery - a.mastery);
}

function getActivityHeatmap(quizzes) {
  const result = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().split('T')[0];
    result.push({ date: ds, count: quizzes.filter((q) => q.date === ds).length });
  }
  return result;
}

async function generateInsights(studentId, data) {
  const prompt = `Based on this student's learning data, provide 3 personalized insights:
- Total quizzes: ${data.totalQuizzes}
- Average score: ${data.averageScore}%
- Topics: ${data.topics.map((t) => `${t.name} (${t.mastery}%)`).join(', ')}
- Time period: ${data.range}
Return as a JSON array of 3 short strings.`;

  const response = await getGeminiResponse(prompt);
  let cleaned = response.trim().replace(/```json\n?|```\n?/g, '');
  return JSON.parse(cleaned);
}

// â”€â”€â”€ Progress Reports â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// GET /api/analytics/reports/:studentId
router.get('/reports/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const reports = await ProgressReport.find({ studentId }).sort({ generatedAt: -1 }).lean();
    res.json({ ok: true, reports });
  } catch (err) {
    console.error('âŒ Error fetching reports:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/analytics/generate-report
router.post('/generate-report', async (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return res.status(400).json({ ok: false, error: 'studentId required' });

    const quizzes = await QuizHistory.find({ studentId }).sort({ date: -1 }).lean();
    const topics = getTopicMastery(quizzes);
    const avgScore = calcAvg(quizzes);

    // ─── AI Enhancement: Include ML data in report prompt ────
    let mlContext = '';
    try {
      const [forecast, profile] = await Promise.all([
        forecastPerformance(studentId, 3).catch(() => null),
        profileStudent(studentId).catch(() => null),
      ]);
      const parts = [];
      if (profile?.persona) parts.push(`Student persona: ${profile.persona}`);
      if (profile?.engagementState) parts.push(`Engagement: ${profile.engagementState}`);
      if (profile?.riskScore > 50) parts.push(`At-risk score: ${profile.riskScore}%`);
      if (forecast?.trend) parts.push(`Performance trend: ${forecast.trend} (${forecast.trendDescription})`);
      if (forecast?.momentum) parts.push(`Momentum: ${forecast.momentum}`);
      if (parts.length > 0) mlContext = `\nML Insights: ${parts.join('. ')}`;
    } catch (_) {}

    const prompt = `Generate a detailed learning progress report for a student:
- Total quizzes taken: ${quizzes.length}
- Average score: ${avgScore}%
- Top topics: ${topics.slice(0, 5).map((t) => `${t.name} (${t.mastery}%)`).join(', ')}${mlContext}
Return a JSON object with fields: summary (string), strengths (array), improvements (array), recommendations (array).`;

    let reportData;
    try {
      const raw = await getGeminiResponse(prompt);
      reportData = JSON.parse(raw.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {
      reportData = {
        summary: `You have completed ${quizzes.length} quizzes with an average score of ${avgScore}%.`,
        strengths: topics.slice(0, 3).map((t) => t.name),
        improvements: topics.slice(-3).map((t) => t.name),
        recommendations: ['Practice consistently', 'Review weak topics', 'Take timed quizzes'],
      };
    }

    const report = await ProgressReport.create({
      studentId,
      data: { totalQuizzes: quizzes.length, averageScore: avgScore, topics },
      insights: reportData,
    });

    res.json({ ok: true, report });
  } catch (err) {
    console.error('âŒ Error generating report:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// â”€â”€â”€ Performance Analytics (Advanced) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// GET /api/performance-analytics/comprehensive/:studentId
router.get('/comprehensive/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const { timeframe = '30' } = req.query;
    const days = parseInt(timeframe) || 30;
    const cutoff = new Date(Date.now() - days * 86400000);

    const allQuizzes = await QuizHistory.find({ studentId }).sort({ date: 1 }).lean();
    const recent = allQuizzes.filter((q) => new Date(q.date) >= cutoff);

    const analytics = {
      totalQuizzes: recent.length,
      averageScore: calcAvg(recent),
      studyHours: Math.round(recent.length * 0.5),
      masteredTopics: getTopicMastery(recent).filter((t) => t.mastery >= 80).length,
      performanceData: getPerformanceTrend(recent),
      topicData: getTopicDistribution(recent),
      topics: getTopicMastery(recent),
      activityData: getActivityHeatmap(allQuizzes),
    };

    res.json({ ok: true, analytics });
  } catch (err) {
    console.error('âŒ Error fetching comprehensive analytics:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/performance-analytics/trends/:studentId
router.get('/trends/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const { period = 'weekly' } = req.query;
    const days = period === 'weekly' ? 7 : 30;

    const quizzes = await QuizHistory.find({ studentId })
      .sort({ date: -1 })
      .limit(days * 3)
      .lean();

    const trends = getPerformanceTrend(quizzes.reverse());
    res.json({ ok: true, trends });
  } catch (err) {
    console.error('âŒ Error fetching trends:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/performance-analytics/topics/:studentId
router.get('/topics/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const quizzes = await QuizHistory.find({ studentId }).lean();
    const topicPerformance = getTopicMastery(quizzes);
    res.json({ ok: true, topicPerformance });
  } catch (err) {
    console.error('âŒ Error fetching topic performance:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/performance-analytics/ai-insights
router.post('/ai-insights', async (req, res) => {
  try {
    const { studentId, analyticsData } = req.body;
    if (!studentId) return res.status(400).json({ ok: false, error: 'studentId required' });

    const prompt = `You are an educational AI. Based on this student's analytics data, provide 5 personalized insights:
${JSON.stringify(analyticsData, null, 2)}
Return a JSON array of 5 insight strings (each 1-2 sentences, actionable).`;

    let insights;
    try {
      const raw = await getGeminiResponse(prompt);
      insights = JSON.parse(raw.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {
      insights = [
        'Keep practicing regularly to strengthen your knowledge.',
        'Focus on topics where you scored below 70% to improve your foundation.',
        'Try quizzing yourself on past topics to reinforce memory.',
        'Consider creating a study schedule to stay consistent.',
        'Challenge yourself with harder difficulty levels as you improve.',
      ];
    }

    res.json({ ok: true, insights });
  } catch (err) {
    console.error('âŒ Error generating AI insights:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
