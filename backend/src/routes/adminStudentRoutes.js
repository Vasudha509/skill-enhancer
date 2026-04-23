const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const QuizHistory = require('../models/QuizHistory');
const QuizAttempt = require('../models/QuizAttempt');
const Gamification = require('../models/Gamification');
const Announcement = require('../models/Announcement');
const { logAdminAction } = require('../services/auditLogger');

// ═══════════════════════════════════════════════════════════════
//  ADMIN — Student Management Routes
//  All routes protected by adminAuthMiddleware in server.js
// ═══════════════════════════════════════════════════════════════

// ─── STATIC routes MUST come before /:studentId ──────────────

// ─── GET /api/admin/students/stats — Overview stats ──────────
router.get('/stats', async (req, res) => {
  try {
    const totalStudents = await Student.countDocuments();
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const newStudentsThisWeek = await Student.countDocuments({ createdAt: { $gte: weekAgo } });
    const totalQuizAttempts = await QuizHistory.countDocuments();
    const totalLiveAttempts = await QuizAttempt.countDocuments();
    const suspendedStudents = await Student.countDocuments({ isSuspended: true });

    const avgResult = await QuizAttempt.aggregate([
      { $group: { _id: null, avgScore: { $avg: '$percentage' } } },
    ]);

    const topStudents = await QuizHistory.aggregate([
      { $group: { _id: '$studentId', quizCount: { $sum: 1 }, avgScore: { $avg: '$score' } } },
      { $sort: { quizCount: -1 } },
      { $limit: 5 },
    ]);
    const enrichedTop = [];
    for (const s of topStudents) {
      const student = await Student.findOne({ studentId: s._id }).select('name email');
      enrichedTop.push({
        studentId: s._id,
        name: student?.name || 'Unknown',
        email: student?.email || '',
        quizCount: s.quizCount,
        avgScore: Math.round(s.avgScore || 0),
      });
    }

    res.json({
      ok: true,
      stats: {
        totalStudents,
        newStudentsThisWeek,
        totalQuizAttempts,
        totalLiveAttempts,
        suspendedStudents,
        averageLiveScore: avgResult[0]?.avgScore ? Math.round(avgResult[0].avgScore) : 0,
        topStudents: enrichedTop,
      },
    });
  } catch (err) {
    console.error('Admin student stats error:', err);
    res.status(500).json({ ok: false, message: 'Server error.' });
  }
});

// ─── GET /api/admin/students/announcements — List announcements ──
router.get('/announcements', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const [announcements, total] = await Promise.all([
      Announcement.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      Announcement.countDocuments(),
    ]);
    res.json({
      ok: true,
      announcements,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('Announcements list error:', err);
    res.status(500).json({ ok: false, message: 'Failed to fetch announcements.' });
  }
});

// ─── POST /api/admin/students/announcements — Create announcement ──
router.post('/announcements', async (req, res) => {
  try {
    const { title, message, type, targetAudience, targetStudentIds, relatedQuizCode } = req.body;
    if (!title || !message) {
      return res.status(400).json({ ok: false, message: 'Title and message are required.' });
    }
    const announcement = await Announcement.create({
      title,
      message,
      type: type || 'general',
      targetAudience: targetAudience || 'all',
      targetStudentIds: targetStudentIds || [],
      relatedQuizCode,
      createdBy: req.admin.adminId,
      createdByName: req.admin.name,
    });
    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'ANNOUNCEMENT_CREATED',
      targetType: 'announcement',
      targetId: announcement.announcementId,
      description: `Created announcement: ${title}`,
      ipAddress: req.ip,
    });
    res.status(201).json({ ok: true, announcement });
  } catch (err) {
    console.error('Create announcement error:', err);
    res.status(500).json({ ok: false, message: 'Failed to create announcement.' });
  }
});

// ─── DELETE /api/admin/students/announcements/:announcementId ─
router.delete('/announcements/:announcementId', async (req, res) => {
  try {
    const result = await Announcement.findOneAndUpdate(
      { announcementId: req.params.announcementId },
      { isActive: false },
      { new: true }
    );
    if (!result) return res.status(404).json({ ok: false, message: 'Announcement not found.' });
    res.json({ ok: true, message: 'Announcement deactivated.' });
  } catch (err) {
    res.status(500).json({ ok: false, message: 'Failed to delete announcement.' });
  }
});

// ─── GET /api/admin/students — List all registered students ──
router.get('/', async (req, res) => {
  try {
    const { search, sort, status, page = 1, limit = 50 } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
      ];
    }
    if (status === 'suspended') query.isSuspended = true;
    if (status === 'active') query.isSuspended = { $ne: true };

    const skip = (parseInt(page) - 1) * parseInt(limit);
    let sortOption = { createdAt: -1 };
    if (sort === 'name') sortOption = { name: 1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };

    const [students, total] = await Promise.all([
      Student.find(query)
        .select('studentId name email registrationDate createdAt isSuspended')
        .sort(sortOption)
        .skip(skip)
        .limit(parseInt(limit)),
      Student.countDocuments(query),
    ]);

    res.json({
      ok: true,
      students,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (err) {
    console.error('Admin students list error:', err);
    res.status(500).json({ ok: false, message: 'Server error.' });
  }
});

// ═══════════════════════════════════════════════════════════════
//  PARAMETERIZED routes (after static routes)
// ═══════════════════════════════════════════════════════════════

// ─── GET /api/admin/students/:studentId — Student detail ─────
router.get('/:studentId', async (req, res) => {
  try {
    const student = await Student.findOne({ studentId: req.params.studentId })
      .select('studentId name email registrationDate createdAt isSuspended');

    if (!student) {
      return res.status(404).json({ ok: false, message: 'Student not found.' });
    }

    const gamification = await Gamification.findOne({ studentId: req.params.studentId });
    const recentQuizzes = await QuizHistory.find({ studentId: req.params.studentId })
      .sort({ createdAt: -1 }).limit(20);
    const liveAttempts = await QuizAttempt.find({ studentId: req.params.studentId })
      .sort({ submittedAt: -1 }).limit(20);

    const quizStats = await QuizHistory.aggregate([
      { $match: { studentId: req.params.studentId } },
      {
        $group: {
          _id: null,
          totalQuizzes: { $sum: 1 },
          avgScore: { $avg: '$score' },
          totalCorrect: { $sum: '$correctAnswers' },
          totalQuestions: { $sum: '$totalQuestions' },
        },
      },
    ]);

    res.json({
      ok: true,
      student,
      gamification: gamification
        ? {
            level: gamification.currentLevel,
            xp: gamification.xp,
            badges: gamification.badges?.length || 0,
            streak: gamification.streaks?.current || 0,
          }
        : null,
      quizStats: quizStats[0] || { totalQuizzes: 0, avgScore: 0, totalCorrect: 0, totalQuestions: 0 },
      recentQuizzes,
      liveAttempts,
    });
  } catch (err) {
    console.error('Admin student detail error:', err);
    res.status(500).json({ ok: false, message: 'Server error.' });
  }
});

// ─── PATCH /api/admin/students/:studentId/suspend — Suspend student ──
router.patch('/:studentId/suspend', async (req, res) => {
  try {
    const student = await Student.findOne({ studentId: req.params.studentId });
    if (!student) return res.status(404).json({ ok: false, message: 'Student not found.' });

    student.isSuspended = true;
    await student.save();

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'STUDENT_SUSPENDED',
      targetType: 'student',
      targetId: student.studentId,
      description: `Suspended student: ${student.name}`,
      ipAddress: req.ip,
    });

    res.json({ ok: true, message: `${student.name} has been suspended.` });
  } catch (err) {
    console.error('Suspend error:', err);
    res.status(500).json({ ok: false, message: 'Failed to suspend student.' });
  }
});

// ─── PATCH /api/admin/students/:studentId/activate — Reactivate ──
router.patch('/:studentId/activate', async (req, res) => {
  try {
    const student = await Student.findOne({ studentId: req.params.studentId });
    if (!student) return res.status(404).json({ ok: false, message: 'Student not found.' });

    student.isSuspended = false;
    await student.save();

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'STUDENT_ACTIVATED',
      targetType: 'student',
      targetId: student.studentId,
      description: `Reactivated student: ${student.name}`,
      ipAddress: req.ip,
    });

    res.json({ ok: true, message: `${student.name} has been reactivated.` });
  } catch (err) {
    console.error('Activate error:', err);
    res.status(500).json({ ok: false, message: 'Failed to activate student.' });
  }
});

// ─── PATCH /api/admin/students/:studentId/reset-level — Reset ──
router.patch('/:studentId/reset-level', async (req, res) => {
  try {
    const student = await Student.findOne({ studentId: req.params.studentId });
    if (!student) return res.status(404).json({ ok: false, message: 'Student not found.' });

    const gamification = await Gamification.findOne({ studentId: req.params.studentId });
    if (gamification) {
      gamification.currentLevel = 1;
      gamification.xp = 0;
      await gamification.save();
    }

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'STUDENT_LEVEL_RESET',
      targetType: 'student',
      targetId: student.studentId,
      description: `Reset level for student: ${student.name}`,
      ipAddress: req.ip,
    });

    res.json({ ok: true, message: `${student.name}'s level has been reset.` });
  } catch (err) {
    console.error('Reset level error:', err);
    res.status(500).json({ ok: false, message: 'Failed to reset level.' });
  }
});

module.exports = router;
