const express = require('express');
const router = express.Router();
const Certificate = require('../models/Certificate');
const ProgressReport = require('../models/ProgressReport');
const QuizHistory = require('../models/QuizHistory');
const LearningPath = require('../models/LearningPath');
const Gamification = require('../models/Gamification');
const { getGeminiResponse } = require('../services/gemini');

// GET /api/certificates/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const certs = await Certificate.find({ studentId: req.params.studentId }).lean();
    res.json({
      ok: true,
      certificates: certs.map((c) => ({
        certificateId: c.certificateId, certificateType: c.certificateType,
        title: c.title, description: c.description, dateEarned: c.dateEarned,
        verificationCode: c.verificationCode,
      })),
    });
  } catch (err) {
    console.error('âŒ Error fetching certificates:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/certificates/award
router.post('/award', async (req, res) => {
  try {
    const { studentId, certificateType, title, description } = req.body;
    if (!studentId || !certificateType || !title) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }

    const cert = await Certificate.create({ studentId, certificateType, title, description: description || '' });
    res.json({ ok: true, certificateId: cert.certificateId, verificationCode: cert.verificationCode, message: 'Certificate awarded successfully' });
  } catch (err) {
    console.error('âŒ Error awarding certificate:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/certificates/verify/:verificationCode
router.get('/verify/:verificationCode', async (req, res) => {
  try {
    const cert = await Certificate.findOne({ verificationCode: req.params.verificationCode }).lean();
    if (!cert) return res.status(404).json({ ok: false, error: 'Certificate not found' });

    res.json({
      ok: true,
      certificate: { ...cert, verified: true },
    });
  } catch (err) {
    console.error('âŒ Error verifying certificate:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/certificates/report/generate
router.post('/report/generate', async (req, res) => {
  try {
    const { studentId, period } = req.body;
    if (!studentId) return res.status(400).json({ ok: false, error: 'studentId is required' });

    const [quizzes, paths, gam] = await Promise.all([
      QuizHistory.find({ studentId }).lean(),
      LearningPath.find({ studentId }).lean(),
      Gamification.findOne({ studentId }).lean(),
    ]);

    const totalQuizzes = quizzes.length;
    const avgScore = totalQuizzes > 0
      ? Math.round(quizzes.reduce((s, q) => s + (q.score || 0), 0) / totalQuizzes) : 0;
    const completedTopics = paths.reduce((sum, p) => sum + p.completedTopics.length, 0);
    const totalXP = gam?.totalXP || 0;
    const currentLevel = gam?.currentLevel || 1;

    const reportData = { totalQuizzes, avgScore, completedTopics, totalXP, currentLevel };

    let insights = {
      summary: 'Keep up the great work!',
      strengths: ['Consistent practice'],
      areasForImprovement: ['Continue learning'],
      recommendations: ['Practice daily'],
      nextMilestone: 'Complete more quizzes',
      motivationalMessage: "You're doing great!",
    };

    try {
      const prompt = `Analyze this student's progress and return JSON insights:
{
  "summary": "2-3 sentences",
  "strengths": ["str1", "str2"],
  "areasForImprovement": ["area1"],
  "recommendations": ["rec1", "rec2"],
  "nextMilestone": "string",
  "motivationalMessage": "string"
}
Stats: quizzes=${totalQuizzes}, avgScore=${avgScore}%, XP=${totalXP}, level=${currentLevel}`;
      const raw = await getGeminiResponse(prompt);
      insights = JSON.parse(raw.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {}

    const report = await ProgressReport.create({
      reportId: `rpt_${Date.now()}`, studentId,
      reportType: period || 'weekly',
      period: `${new Date().getFullYear()}-W${Math.ceil(new Date().getDate() / 7)}`,
      data: reportData, insights,
      recommendations: insights.recommendations || [],
    });

    res.json({ ok: true, reportId: report.reportId, data: reportData, insights, message: 'Progress report generated' });
  } catch (err) {
    console.error('âŒ Error generating report:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/certificates/reports/:studentId
router.get('/reports/:studentId', async (req, res) => {
  try {
    const reports = await ProgressReport.find({ studentId: req.params.studentId }).sort({ generatedDate: -1 }).lean();
    res.json({ ok: true, reports });
  } catch (err) {
    console.error('âŒ Error fetching reports:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/certificates/check-milestones
router.post('/check-milestones', async (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return res.status(400).json({ ok: false, error: 'studentId is required' });

    const [quizzes, paths, gam, existingCerts] = await Promise.all([
      QuizHistory.find({ studentId }).lean(),
      LearningPath.find({ studentId }).lean(),
      Gamification.findOne({ studentId }).lean(),
      Certificate.find({ studentId }).lean(),
    ]);

    const completedTopics = paths.reduce((acc, p) => [...acc, ...p.completedTopics], []);
    const totalXP = gam?.totalXP || 0;
    const currentLevel = gam?.currentLevel || 1;
    const existingTypes = new Set(existingCerts.map((c) => c.certificateType));

    const newCerts = [];
    const milestones = [
      { type: 'first_quiz', check: quizzes.length >= 1, title: 'First Steps', desc: 'Completed your first quiz!' },
      { type: 'quiz_master_10', check: quizzes.length >= 10, title: 'Quiz Enthusiast', desc: 'Completed 10 quizzes' },
      { type: 'topic_complete', check: completedTopics.length >= 1, title: 'Topic Master', desc: `Mastered ${completedTopics[0] || 'a topic'}` },
      { type: 'level_5', check: currentLevel >= 5, title: 'Rising Star', desc: 'Reached Level 5' },
      { type: 'xp_1000', check: totalXP >= 1000, title: 'XP Collector', desc: 'Earned 1000 XP' },
    ];

    for (const m of milestones) {
      if (m.check && !existingTypes.has(m.type)) {
        const cert = await Certificate.create({ studentId, certificateType: m.type, title: m.title, description: m.desc });
        newCerts.push(cert.certificateId);
      }
    }

    res.json({
      ok: true, newCertificates: newCerts,
      message: newCerts.length > 0 ? `${newCerts.length} new certificate(s) earned!` : 'No new milestones reached',
    });
  } catch (err) {
    console.error('âŒ Error checking milestones:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
