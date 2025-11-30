const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { appendRow, readRange, updateStudentPassword } = require('../services/googleSheets');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
require('dotenv').config();

const SALT_ROUNDS = 10;

// ✅ Test route
router.get('/test', (req, res) => {
  res.json({ 
    ok: true, 
    message: 'Routes are working!',
    timestamp: new Date().toISOString()
  });
});

// ✅ Register a new student
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    console.log('📝 Registration attempt:', { name, email });
    
    if (!name || !email || !password) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Name, email, and password are required'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Please enter a valid email address' 
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Password must be at least 6 characters long' 
      });
    }

    // Check if email already exists
    const rows = await readRange('RegisteredStudents!A2:E');
    const existingStudent = rows && rows.find(row => row[2] === email);
    
    if (existingStudent) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Email already registered. Please login instead.'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const studentId = `STU${Date.now()}`;
    const registrationDate = new Date().toISOString().split('T')[0];
    
    // Append to Google Sheets
    await appendRow('RegisteredStudents', [
      studentId,
      name,
      email,
      hashedPassword,
      registrationDate
    ]);

    console.log(`✅ New student registered: ${email} (${studentId})`);
    
    res.json({ 
      ok: true, 
      message: 'Registration successful!',
      studentId,
      name,
      email
    });
  } catch (err) {
    console.error('❌ Registration error:', err);
    res.status(500).json({ 
      ok: false, 
      message: 'Registration failed. Please try again later.'
    });
  }
});

// ✅ Login route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    console.log('🔐 Login attempt:', email);
    
    if (!email || !password) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Email and password are required'
      });
    }

    const rows = await readRange('RegisteredStudents!A2:E');
    
    if (!rows || rows.length === 0) {
      return res.status(401).json({ 
        ok: false, 
        message: 'Invalid email or password' 
      });
    }

    const student = rows.find(row => row[2] === email);
    
    if (!student) {
      return res.status(401).json({ 
        ok: false, 
        message: 'Invalid email or password'
      });
    }

    // Compare hashed password
    const isPasswordValid = await bcrypt.compare(password, student[3]);
    
    if (!isPasswordValid) {
      return res.status(401).json({ 
        ok: false, 
        message: 'Invalid email or password'
      });
    }

    console.log(`✅ Student logged in: ${email}`);

    res.json({ 
      ok: true, 
      message: 'Login successful!',
      studentId: student[0], 
      name: student[1],
      email: student[2]
    });
  } catch (err) {
    console.error('❌ Login error:', err);
    res.status(500).json({ 
      ok: false, 
      message: 'Login failed. Please try again.'
    });
  }
});

// ✅ Get student dashboard
router.get('/dashboard/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📊 Fetching dashboard for student:', studentId);
    
    const studentsData = await readRange('RegisteredStudents!A2:E');
    const student = studentsData && studentsData.find(row => row[0] === studentId);
    
    if (!student) {
      return res.status(404).json({ 
        ok: false, 
        message: 'Student not found'
      });
    }

    let quizHistory = [];
    try {
      quizHistory = await readRange('QuizHistory!A2:H') || [];
    } catch (sheetError) {
      console.log('⚠️ QuizHistory sheet not found or empty');
      quizHistory = [];
    }

    const studentQuizzes = quizHistory.filter(row => row[1] === studentId);
    const totalQuizzes = studentQuizzes.length;
    let totalScore = 0;
    let topicStats = {};

    studentQuizzes.forEach(quiz => {
      const score = parseInt(quiz[4]) || 0;
      const topic = quiz[2] || 'Unknown';
      
      totalScore += score;
      
      if (!topicStats[topic]) {
        topicStats[topic] = { count: 0, totalScore: 0 };
      }
      topicStats[topic].count++;
      topicStats[topic].totalScore += score;
    });

    const averageScore = totalQuizzes > 0 ? Math.round(totalScore / totalQuizzes) : 0;

    const recentQuizzes = studentQuizzes
      .slice(-5)
      .reverse()
      .map(quiz => ({
        quizId: quiz[0],
        topic: quiz[2],
        difficulty: quiz[3],
        score: parseInt(quiz[4]) || 0,
        date: quiz[5]
      }));

    const topicPerformance = Object.keys(topicStats).map(topic => ({
      topic,
      averageScore: Math.round(topicStats[topic].totalScore / topicStats[topic].count),
      quizCount: topicStats[topic].count
    }));

    console.log('✅ Dashboard data loaded successfully');

    res.json({
      ok: true,
      student: {
        studentId: student[0],
        name: student[1],
        email: student[2],
        registrationDate: student[4]
      },
      stats: {
        totalQuizzes,
        averageScore,
        recentQuizzes,
        topicPerformance
      }
    });
  } catch (err) {
    console.error('❌ Dashboard stats error:', err);
    res.status(500).json({ 
      ok: false, 
      message: 'Failed to load dashboard data'
    });
  }
});

const resetTokens = {};

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Email is required' 
      });
    }

    const rows = await readRange('RegisteredStudents!A2:E');
    const student = rows && rows.find(row => row[2] === email);
    
    if (!student) {
      return res.json({ 
        ok: true,
        message: 'If this email exists, a password reset link has been sent.' 
      });
    }

    const token = crypto.randomBytes(32).toString('hex');
    resetTokens[token] = { email, expires: Date.now() + 3600 * 1000 };

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    const resetLink = `http://localhost:5173/reset-password/${token}`;
    
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'SkillEnhancer - Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #6366f1;">Password Reset Request</h2>
          <p>Hello,</p>
          <p>Click the button below to reset your password:</p>
          <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 8px; margin: 20px 0;">Reset Password</a>
          <p style="color: #666; font-size: 14px;">This link will expire in 1 hour.</p>
        </div>
      `
    });

    console.log(`✅ Password reset email sent to ${email}`);
    res.json({ 
      ok: true,
      message: 'If this email exists, a password reset link has been sent.' 
    });
  } catch (err) {
    console.error('❌ Error in forgot password:', err);
    res.status(500).json({ 
      ok: false, 
      message: 'Failed to send password reset email. Please try again.' 
    });
  }
});

router.post('/reset-password/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    
    if (!password) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Password is required' 
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Password must be at least 6 characters long' 
      });
    }

    const record = resetTokens[token];
    
    if (!record || record.expires < Date.now()) {
      return res.status(400).json({ 
        ok: false, 
        message: 'Invalid or expired reset token'
      });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    await updateStudentPassword(record.email, hashedPassword);
    delete resetTokens[token];

    console.log(`✅ Password reset successful for ${record.email}`);
    
    res.json({ 
      ok: true,
      message: 'Password reset successful! You can now login with your new password.' 
    });
  } catch (err) {
    console.error('❌ Error resetting password:', err);
    res.status(500).json({ 
      ok: false, 
      message: 'Failed to reset password. Please try again.'
    });
  }
});

module.exports = router;