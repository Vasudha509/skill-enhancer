const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const authMiddleware = require('../../src/middleware/authMiddleware');
const telemetryMiddleware = require('../../src/middleware/telemetry');
const studentRoutes = require('../../src/routes/registeredStudentRoutes');
const quizRoutes = require('../../src/routes/quizRoutes');
const telemetryRoutes = require('../../src/routes/telemetryRoutes');
const Student = require('../../src/models/Student');

function ensureJwtSecret() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
}

function createStudentToken(student) {
  ensureJwtSecret();
  return jwt.sign(
    {
      studentId: student.studentId,
      email: student.email,
      name: student.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function createTestContext(options = {}) {
  const { includeTelemetry = false } = options;

  ensureJwtSecret();

  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), { dbName: 'test-matrix' });

  const app = express();
  app.use(express.json());

  if (includeTelemetry) {
    app.use(telemetryMiddleware);
  }

  app.use('/api/auth', studentRoutes);
  app.use('/api/students', authMiddleware, studentRoutes);
  app.use('/api/quiz', authMiddleware, quizRoutes);

  if (includeTelemetry) {
    app.use('/api/telemetry', authMiddleware, telemetryRoutes);
  }

  app.get('/health', (req, res) => {
    res.json({ ok: true, status: 'UP' });
  });

  return {
    app,
    mongoServer,
    close: async () => {
      await mongoose.disconnect();
      await mongoServer.stop();
    },
  };
}

async function createStudentWithToken({ name, email, password = 'pass1234' }) {
  const student = await Student.create({ name, email, password });
  return {
    student,
    token: createStudentToken(student),
  };
}

module.exports = {
  createTestContext,
  createStudentWithToken,
  createStudentToken,
};
