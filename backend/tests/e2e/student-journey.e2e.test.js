const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { createTestContext } = require('../helpers/testHarness');

test('e2e student journey: register, login, practice, submit session, and view progress', async (t) => {
  const { app, close } = await createTestContext();
  t.after(close);

  const email = 'e2e-student@example.com';
  const password = 'pass1234';

  const register = await request(app)
    .post('/api/auth/register')
    .send({ name: 'E2E Student', email, password });

  assert.equal(register.status, 201);
  assert.equal(register.body.ok, true);

  const studentId = register.body.studentId;

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  assert.equal(login.status, 200);
  assert.equal(login.body.ok, true);

  const token = login.body.token;

  const generated = await request(app)
    .post('/api/quiz/generate-batch')
    .set('Authorization', `Bearer ${token}`)
    .send({
      studentId,
      topic: 'Python',
      difficulty: 'easy',
      count: 4,
    });

  assert.equal(generated.status, 200);
  assert.equal(generated.body.ok, true);
  assert.ok(generated.body.questions.length >= 1);

  const questions = generated.body.questions.slice(0, 4);
  const answers = questions.map((q, index) => {
    if (index % 2 === 0) {
      return q.correctAnswer;
    }
    const optionsCount = Array.isArray(q.options) && q.options.length > 1 ? q.options.length : 2;
    return (q.correctAnswer + 1) % optionsCount;
  });

  const totalCorrect = questions.reduce((sum, q, index) => {
    return sum + (answers[index] === q.correctAnswer ? 1 : 0);
  }, 0);

  const finalScore = Math.round((totalCorrect / questions.length) * 100);

  const submitSession = await request(app)
    .post('/api/quiz/submit-session')
    .set('Authorization', `Bearer ${token}`)
    .send({
      studentId,
      topic: 'Python',
      totalAnswered: questions.length,
      totalCorrect,
      finalScore,
      difficulty: 'easy',
      timeSpent: 120,
      maxStreak: 2,
      questions,
      answers,
    });

  assert.equal(submitSession.status, 200);
  assert.equal(submitSession.body.ok, true);

  const history = await request(app)
    .get(`/api/quiz/history/${studentId}`)
    .set('Authorization', `Bearer ${token}`);

  assert.equal(history.status, 200);
  assert.equal(history.body.ok, true);
  assert.ok(history.body.totalQuizzes >= 1);

  const dashboard = await request(app)
    .get(`/api/students/dashboard/${studentId}`)
    .set('Authorization', `Bearer ${token}`);

  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.ok, true);
  assert.equal(dashboard.body.student.studentId, studentId);
  assert.ok(dashboard.body.stats.totalQuizzes >= 1);
});
