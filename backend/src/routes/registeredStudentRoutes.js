const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const Student = require('../models/Student');
const QuizHistory = require('../models/QuizHistory');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// In-memory reset token store — still used but now rate-limited from server.js
const resetTokens = {};

function signStudentToken(student) {
  return jwt.sign(
    { studentId: student.studentId, email: student.email, name: student.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ ok: false, message: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ ok: false, message: 'Password must be at least 6 characters' });
    }

    const existing = await Student.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ ok: false, message: 'Email already registered. Please login instead.' });
    }

    const student = await Student.create({ name, email, password });
    const token = signStudentToken(student);

    console.log(`New student registered: ${email}`);
    return res.status(201).json({
      ok: true,
      message: 'Registration successful!',
      token,
      studentId: student.studentId,
      name: student.name,
      email: student.email,
    });
  } catch (err) {
    console.error('Registration error:', err.message);
    return res.status(500).json({ ok: false, message: 'Registration failed. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ ok: false, message: 'Email and password are required' });
    }

    // +password brings the field back (it's select:false by default)
    const student = await Student.findOne({ email: email.toLowerCase() }).select('+password');
    if (!student || !(await student.comparePassword(password))) {
      return res.status(401).json({ ok: false, message: 'Invalid email or password' });
    }

    const token = signStudentToken(student);

    console.log(`Student logged in: ${email}`);
    return res.json({
      ok: true,
      message: 'Login successful!',
      token,
      studentId: student.studentId,
      name: student.name,
      email: student.email,
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ ok: false, message: 'Login failed. Please try again.' });
  }
});

// GET /api/students/dashboard/:studentId
router.get('/dashboard/:studentId', authMiddleware, async (req, res) => {
  try {
    const requestedStudentId = String(req.params.studentId || '').trim();
    const authenticatedStudentId = String(req.user?.studentId || '').trim();

    if (!authenticatedStudentId || requestedStudentId !== authenticatedStudentId) {
      return res.status(403).json({ ok: false, message: 'Forbidden: cannot access another student dashboard' });
    }

    const student = await Student.findOne({ studentId: authenticatedStudentId });
    if (!student) {
      return res.status(404).json({ ok: false, message: 'Student not found' });
    }

    const studentQuizzes = await QuizHistory.find({ studentId: authenticatedStudentId })
      .sort({ date: -1 })
      .lean();

    const totalQuizzes = studentQuizzes.length;
    const totalScore = studentQuizzes.reduce((sum, quiz) => sum + (quiz.score || 0), 0);
    const averageScore = totalQuizzes > 0 ? Math.round(totalScore / totalQuizzes) : 0;

    const topicStats = {};
    for (const quiz of studentQuizzes) {
      const topic = quiz.topic || 'Unknown';
      if (!topicStats[topic]) {
        topicStats[topic] = { count: 0, totalScore: 0 };
      }
      topicStats[topic].count += 1;
      topicStats[topic].totalScore += quiz.score || 0;
    }

    return res.json({
      ok: true,
      student: {
        studentId: student.studentId,
        name: student.name,
        email: student.email,
        registrationDate: student.registrationDate,
      },
      stats: {
        totalQuizzes,
        averageScore,
        recentQuizzes: studentQuizzes.slice(0, 5).map((quiz) => ({
          quizId: quiz.quizId,
          topic: quiz.topic,
          difficulty: quiz.difficulty,
          score: quiz.score,
          date: quiz.date,
        })),
        topicPerformance: Object.keys(topicStats).map((topic) => ({
          topic,
          averageScore: Math.round(topicStats[topic].totalScore / topicStats[topic].count),
          quizCount: topicStats[topic].count,
        })),
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err.message);
    return res.status(500).json({ ok: false, message: 'Failed to load dashboard data' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ ok: false, message: 'Email is required' });
    }

    const student = await Student.findOne({ email: email.toLowerCase() });
    const safeMessage = 'If this email exists, a password reset link has been sent.';

    // Always return the same message to prevent email enumeration
    if (!student) {
      return res.json({ ok: true, message: safeMessage });
    }

    const token = crypto.randomBytes(32).toString('hex');
    resetTokens[token] = { email: student.email, expires: Date.now() + 3600 * 1000 };

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${token}`;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: student.email,
      subject: 'SkillEnhancer - Password Reset',
      html: `<p>Click <a href="${resetLink}">here</a> to reset your password. Link expires in 1 hour.</p>`,
    });

    return res.json({ ok: true, message: safeMessage });
  } catch (err) {
    console.error('Forgot password error:', err.message);
    return res.status(500).json({ ok: false, message: 'Failed to send reset email.' });
  }
});

// POST /api/auth/reset-password/:token
router.post('/reset-password/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({ ok: false, message: 'Password must be at least 6 characters' });
    }

    const record = resetTokens[token];
    if (!record || record.expires < Date.now()) {
      return res.status(400).json({ ok: false, message: 'Invalid or expired reset token' });
    }

    const student = await Student.findOne({ email: record.email }).select('+password');
    if (!student) {
      return res.status(404).json({ ok: false, message: 'Student not found' });
    }

    student.password = password;
    await student.save();
    delete resetTokens[token];

    return res.json({ ok: true, message: 'Password reset successful! You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err.message);
    return res.status(500).json({ ok: false, message: 'Failed to reset password.' });
  }
});

// GET /api/auth/test
router.get('/test', (req, res) => {
  res.json({ ok: true, message: 'Auth routes working!', database: 'MongoDB' });
});

module.exports = router;