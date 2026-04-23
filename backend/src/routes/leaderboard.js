const express = require('express');
const router = express.Router();
const Gamification = require('../models/Gamification');
const Student = require('../models/Student');
const QuizHistory = require('../models/QuizHistory');

// GET /api/leaderboard/global
router.get('/global', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;

    const gamDocs = await Gamification.find().sort({ totalXP: -1 }).limit(limit).lean();
    const studentIds = gamDocs.map((g) => g.studentId);
    const students = await Student.find({ studentId: { $in: studentIds } }).lean();
    const studentMap = Object.fromEntries(students.map((s) => [s.studentId, s]));

    const leaderboard = gamDocs.map((g, i) => ({
      rank: i + 1,
      studentId: g.studentId,
      name: studentMap[g.studentId]?.name || 'Unknown',
      totalXP: g.totalXP,
      currentLevel: g.currentLevel,
      currentStreak: g.currentStreak || 0,
      badges: g.badges || [],
      badgeCount: (g.badges || []).length,
    }));

    res.json({ ok: true, leaderboard, total: leaderboard.length });
  } catch (err) {
    console.error('Error fetching global leaderboard:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/leaderboard/topic/:topic
router.get('/topic/:topic', async (req, res) => {
  try {
    const { topic } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const quizzes = await QuizHistory.find({ topic }).lean();
    const perf = {};

    quizzes.forEach((q) => {
      if (!perf[q.studentId]) perf[q.studentId] = { totalScore: 0, totalQ: 0, quizzes: 0, bestScore: 0 };
      perf[q.studentId].totalScore += q.score || 0;
      perf[q.studentId].totalQ++;
      perf[q.studentId].quizzes++;
      perf[q.studentId].bestScore = Math.max(perf[q.studentId].bestScore, q.score || 0);
    });

    const studentIds = Object.keys(perf);
    const students = await Student.find({ studentId: { $in: studentIds } }).lean();
    const studentMap = Object.fromEntries(students.map((s) => [s.studentId, s]));

    const leaderboard = Object.entries(perf)
      .map(([studentId, data]) => ({
        studentId,
        name: studentMap[studentId]?.name || 'Unknown',
        avgPercentage: Math.round(data.totalScore / data.totalQ),
        totalQuizzes: data.quizzes,
        bestScore: data.bestScore,
      }))
      .sort((a, b) => b.avgPercentage - a.avgPercentage)
      .slice(0, limit)
      .map((e, i) => ({ ...e, rank: i + 1 }));

    res.json({ ok: true, topic, leaderboard, total: leaderboard.length });
  } catch (err) {
    console.error('Error fetching topic leaderboard:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/leaderboard/weekly
router.get('/weekly', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const quizzes = await QuizHistory.find({ date: { $gte: weekStart.toISOString().split('T')[0] } }).lean();
    const perf = {};

    quizzes.forEach((q) => {
      if (!perf[q.studentId]) perf[q.studentId] = { weeklyXP: 0, weeklyQuizzes: 0, weeklyScore: 0, weeklyTotal: 0 };
      perf[q.studentId].weeklyQuizzes++;
      perf[q.studentId].weeklyXP += (q.score || 0) * 10;
      perf[q.studentId].weeklyScore += q.score || 0;
      perf[q.studentId].weeklyTotal++;
    });

    const studentIds = Object.keys(perf);
    const students = await Student.find({ studentId: { $in: studentIds } }).lean();
    const studentMap = Object.fromEntries(students.map((s) => [s.studentId, s]));

    const leaderboard = Object.entries(perf)
      .map(([studentId, data]) => ({
        studentId, name: studentMap[studentId]?.name || 'Unknown',
        weeklyXP: data.weeklyXP, weeklyQuizzes: data.weeklyQuizzes,
        avgPercentage: data.weeklyTotal > 0 ? Math.round(data.weeklyScore / data.weeklyTotal) : 0,
      }))
      .sort((a, b) => b.weeklyXP - a.weeklyXP)
      .slice(0, limit)
      .map((e, i) => ({ ...e, rank: i + 1 }));

    res.json({ ok: true, leaderboard, weekStart: weekStart.toISOString(), total: leaderboard.length });
  } catch (err) {
    console.error('Error fetching weekly leaderboard:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/leaderboard/rank/:studentId
router.get('/rank/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const allGam = await Gamification.find().sort({ totalXP: -1 }).lean();
    const rank = allGam.findIndex((g) => g.studentId === studentId) + 1;
    const user = allGam.find((g) => g.studentId === studentId);

    res.json({
      ok: true,
      rank: rank || null,
      totalUsers: allGam.length,
      xp: user?.totalXP || 0,
      percentile: rank > 0 ? Math.round(((allGam.length - rank + 1) / allGam.length) * 100) : 0,
    });
  } catch (err) {
    console.error('Error fetching student rank:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/leaderboard/challenges
router.get('/challenges', async (req, res) => {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);

  res.json({
    ok: true,
    challenges: [
      { id: 'quiz-master', name: 'Quiz Master', description: 'Complete 10 quizzes this week', icon: 'ðŸŽ¯', target: 10, reward: 500, type: 'weekly', startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() },
      { id: 'perfect-score', name: 'Perfect Score', description: 'Get 100% on any quiz', icon: 'ðŸ’¯', target: 1, reward: 300, type: 'weekly', startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() },
      { id: 'streak-builder', name: 'Streak Builder', description: 'Maintain a 7-day study streak', icon: 'ðŸ”¥', target: 7, reward: 700, type: 'weekly', startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() },
      { id: 'topic-explorer', name: 'Topic Explorer', description: 'Study 5 different topics', icon: 'ðŸŒŸ', target: 5, reward: 400, type: 'weekly', startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() },
      { id: 'speed-demon', name: 'Speed Demon', description: 'Complete a timed quiz with 90%+ score', icon: 'âš¡', target: 1, reward: 250, type: 'weekly', startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() },
    ],
  });
});

// GET /api/leaderboard/challenges/:studentId
router.get('/challenges/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const [weeklyQ, gam] = await Promise.all([
      QuizHistory.find({ studentId, date: { $gte: weekStart.toISOString().split('T')[0] } }).lean(),
      Gamification.findOne({ studentId }).lean(),
    ]);

    const uniqueTopics = new Set(weeklyQ.map((q) => q.topic)).size;
    const perfectScores = weeklyQ.filter((q) => q.score >= 100).length;
    const currentStreak = gam?.currentStreak || 0;

    res.json({
      ok: true,
      progress: [
        { id: 'quiz-master', progress: weeklyQ.length, completed: weeklyQ.length >= 10 },
        { id: 'perfect-score', progress: perfectScores, completed: perfectScores >= 1 },
        { id: 'streak-builder', progress: currentStreak, completed: currentStreak >= 7 },
        { id: 'topic-explorer', progress: uniqueTopics, completed: uniqueTopics >= 5 },
        { id: 'speed-demon', progress: 0, completed: false },
      ],
    });
  } catch (err) {
    console.error('Error fetching challenge progress:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
