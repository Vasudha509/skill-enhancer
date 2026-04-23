const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const authMiddleware = require('../src/middleware/authMiddleware');
const quizRoutes = require('../src/routes/quizRoutes');
const studentRoutes = require('../src/routes/registeredStudentRoutes');
const Student = require('../src/models/Student');
const QuizHistory = require('../src/models/QuizHistory');

function makeToken(student) {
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

test('security API ownership protections', async (t) => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';

  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), { dbName: 'security-api-tests' });

  t.after(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  const app = express();
  app.use(express.json());
  app.use('/api/quiz', authMiddleware, quizRoutes);
  app.use('/api/students', authMiddleware, studentRoutes);

  const studentA = await Student.create({
    name: 'Student One',
    email: 'student-one@example.com',
    password: 'pass1234',
  });

  const studentB = await Student.create({
    name: 'Student Two',
    email: 'student-two@example.com',
    password: 'pass1234',
  });

  const tokenA = makeToken(studentA);

  await QuizHistory.create({
    quizId: 'seed_quiz_1',
    studentId: studentA.studentId,
    topic: 'JavaScript',
    difficulty: 'medium',
    correctCount: 1,
    totalQuestions: 1,
    score: 100,
  });

  await t.test('blocks cross-user history read attempts', async () => {
    const response = await request(app)
      .get(`/api/quiz/history/${studentB.studentId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.ok, false);
  });

  await t.test('blocks cross-user dashboard read attempts', async () => {
    const response = await request(app)
      .get(`/api/students/dashboard/${studentB.studentId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.ok, false);
  });

  await t.test('blocks cross-user submit spoof attempts', async () => {
    const response = await request(app)
      .post('/api/quiz/submit')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        studentId: studentB.studentId,
        topic: 'JavaScript',
        difficulty: 'medium',
        questions: [
          {
            question: 'Which operator is used for strict equality in JavaScript?',
            options: ['===', '==', '=', '!='],
            correctAnswer: 0,
            explanation: '=== checks both type and value.',
          },
        ],
        answers: [0],
      });

    assert.equal(response.status, 403);
    assert.equal(response.body.ok, false);
  });

  await t.test('allows valid own-user submit and history access', async () => {
    const submitResponse = await request(app)
      .post('/api/quiz/submit')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        studentId: studentA.studentId,
        topic: 'JavaScript',
        difficulty: 'medium',
        questions: [
          {
            question: 'Which method adds an item to the end of an array?',
            options: ['push()', 'pop()', 'shift()', 'unshift()'],
            correctAnswer: 0,
            explanation: 'push() appends an item to the end of the array.',
          },
        ],
        answers: [0],
      });

    assert.equal(submitResponse.status, 200);
    assert.equal(submitResponse.body.ok, true);

    const historyResponse = await request(app)
      .get(`/api/quiz/history/${studentA.studentId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    assert.equal(historyResponse.status, 200);
    assert.equal(historyResponse.body.ok, true);
    assert.ok(Array.isArray(historyResponse.body.history));
    assert.ok(historyResponse.body.history.length >= 2);
  });
});