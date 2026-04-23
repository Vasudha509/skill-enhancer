const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const Admin = require('../models/Admin');
const { logAdminAction } = require('../services/auditLogger');

function generateTokens(admin) {
  const accessToken = jwt.sign(
    { adminId: admin.adminId, email: admin.email, name: admin.name, role: admin.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
  const refreshToken = crypto.randomBytes(40).toString('hex');
  return { accessToken, refreshToken };
}

// ─── POST /api/admin/auth/register ────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, secretKey } = req.body;

    if (!secretKey || secretKey !== process.env.ADMIN_SECRET_KEY) {
      return res.status(403).json({
        ok: false,
        message: 'Invalid admin secret key. Contact the system administrator.',
      });
    }
    if (!name || !email || !password) {
      return res.status(400).json({ ok: false, message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await Admin.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ ok: false, message: 'Admin email already registered.' });
    }

    const admin = await Admin.create({ name, email, password, role: 'admin' });
    const { accessToken, refreshToken } = generateTokens(admin);

    admin.refreshToken = refreshToken;
    admin.lastLoginAt = new Date();
    await admin.save();

    logAdminAction({
      adminId: admin.adminId,
      adminName: admin.name,
      action: 'ADMIN_REGISTERED',
      targetType: 'admin',
      targetId: admin.adminId,
      description: `New admin registered: ${admin.email}`,
      ipAddress: req.ip,
    });

    console.log(`✅ New admin registered: ${email}`);
    res.status(201).json({
      ok: true,
      message: 'Admin registration successful!',
      accessToken,
      refreshToken,
      adminId: admin.adminId,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    });
  } catch (err) {
    console.error('❌ Admin registration error:', err.message);
    res.status(500).json({ ok: false, message: 'Registration failed. Please try again.' });
  }
});

// ─── POST /api/admin/auth/login ───────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ ok: false, message: 'Email and password are required.' });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+password +refreshToken');
    if (!admin || !(await admin.comparePassword(password))) {
      return res.status(401).json({ ok: false, message: 'Invalid email or password.' });
    }
    if (!admin.isActive) {
      return res.status(403).json({ ok: false, message: 'Admin account is deactivated.' });
    }

    const { accessToken, refreshToken } = generateTokens(admin);
    admin.refreshToken = refreshToken;
    admin.lastLoginAt = new Date();
    await admin.save();

    logAdminAction({
      adminId: admin.adminId,
      adminName: admin.name,
      action: 'LOGIN',
      targetType: 'admin',
      targetId: admin.adminId,
      description: `Admin logged in`,
      ipAddress: req.ip,
    });

    console.log(`✅ Admin logged in: ${email}`);
    res.json({
      ok: true,
      message: 'Admin login successful!',
      accessToken,
      refreshToken,
      adminId: admin.adminId,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    });
  } catch (err) {
    console.error('❌ Admin login error:', err.message);
    res.status(500).json({ ok: false, message: 'Login failed. Please try again.' });
  }
});

// ─── POST /api/admin/auth/refresh — Refresh access token ─────
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ ok: false, message: 'Refresh token is required.' });
    }

    const admin = await Admin.findOne({ refreshToken }).select('+refreshToken');
    if (!admin) {
      return res.status(401).json({ ok: false, message: 'Invalid refresh token.' });
    }
    if (!admin.isActive) {
      return res.status(403).json({ ok: false, message: 'Admin account is deactivated.' });
    }

    const tokens = generateTokens(admin);
    admin.refreshToken = tokens.refreshToken;
    await admin.save();

    res.json({
      ok: true,
      accessToken: tokens.accessToken,
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (err) {
    console.error('❌ Token refresh error:', err.message);
    res.status(500).json({ ok: false, message: 'Token refresh failed.' });
  }
});

// ─── POST /api/admin/auth/logout ──────────────────────────────
router.post('/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        await Admin.findOneAndUpdate(
          { adminId: decoded.adminId },
          { $set: { refreshToken: null } }
        );
        logAdminAction({
          adminId: decoded.adminId,
          adminName: decoded.name,
          action: 'LOGOUT',
          targetType: 'admin',
          targetId: decoded.adminId,
          description: 'Admin logged out',
          ipAddress: req.ip,
        });
      } catch {
        // token invalid/expired — still clear on their end
      }
    }
    res.json({ ok: true, message: 'Logged out successfully.' });
  } catch (err) {
    res.json({ ok: true, message: 'Logged out.' });
  }
});

// ─── GET /api/admin/auth/me  (requires admin token) ──────────
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.role || (decoded.role !== 'admin' && decoded.role !== 'superadmin')) {
      return res.status(403).json({ ok: false, error: 'Not an admin token.' });
    }

    const admin = await Admin.findOne({ adminId: decoded.adminId });
    if (!admin) {
      return res.status(404).json({ ok: false, error: 'Admin not found.' });
    }

    res.json({
      ok: true,
      admin: {
        adminId: admin.adminId,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
        createdAt: admin.createdAt,
      },
    });
  } catch (err) {
    return res.status(401).json({ ok: false, error: 'Invalid or expired token.' });
  }
});

module.exports = router;
