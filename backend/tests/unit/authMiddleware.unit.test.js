const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const authMiddleware = require('../../src/middleware/authMiddleware');

function buildApp() {
  const app = express();
  app.get('/secure', authMiddleware, (req, res) => {
    res.json({ ok: true, studentId: req.user.studentId });
  });
  return app;
}

test('authMiddleware rejects request without bearer token', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const app = buildApp();

  const response = await request(app).get('/secure');
  assert.equal(response.status, 401);
  assert.equal(response.body.ok, false);
});

test('authMiddleware rejects admin tokens for student routes', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const app = buildApp();

  const adminToken = jwt.sign(
    { adminId: 'ADM1', role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const response = await request(app)
    .get('/secure')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.ok, false);
});

test('authMiddleware accepts valid student token and attaches studentId', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const app = buildApp();

  const token = jwt.sign(
    { studentId: 'STU123', email: 'student@example.com', name: 'Student' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const response = await request(app)
    .get('/secure')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.ok, true);
  assert.equal(response.body.studentId, 'STU123');
});
