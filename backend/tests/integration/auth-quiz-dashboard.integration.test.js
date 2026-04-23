const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { createTestContext } = require('../helpers/testHarness');

test('integration breadth: auth, quiz, history, dashboard, and ownership checks', async (t) => {
  const { app, close } = await createTestContext();
  t.after(close);

  const studentOneEmail = 'integration-one@example.com';
  const studentTwoEmail = 'integration-two@example.com';
  const password = 'pass1234';

  const registerOne = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Integration One', email: studentOneEmail, password });

  const registerTwo = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Integration Two', email: studentTwoEmail, password });

  assert.equal(registerOne.status, 201);
  assert.equal(registerTwo.status, 201);

  const studentOneId = registerOne.body.studentId;
  const studentTwoId = registerTwo.body.studentId;

  const loginOne = await request(app)
    .post('/api/auth/login')
    .send({ email: studentOneEmail, password });

  assert.equal(loginOne.status, 200);
  assert.equal(loginOne.body.ok, true);

  const tokenOne = loginOne.body.token;

  const generated = await request(app)
    .post('/api/quiz/generate-batch')
    .set('Authorization', `Bearer ${tokenOne}`)
    .send({
      studentId: studentOneId,
      topic: 'JavaScript',
      difficulty: 'medium',
      count: 5,
    });

  assert.equal(generated.status, 200);
  assert.equal(generated.body.ok, true);
  assert.ok(Array.isArray(generated.body.questions));
  assert.ok(generated.body.questions.length > 0);

  const questions = generated.body.questions.slice(0, 3);
  const answers = questions.map((q) => q.correctAnswer);

  const submit = await request(app)
    .post('/api/quiz/submit')
    .set('Authorization', `Bearer ${tokenOne}`)
    .send({
      studentId: studentOneId,
      topic: 'JavaScript',
      difficulty: 'medium',
      questions,
      answers,
    });

  assert.equal(submit.status, 200);
  assert.equal(submit.body.ok, true);

  const ownHistory = await request(app)
    .get(`/api/quiz/history/${studentOneId}`)
    .set('Authorization', `Bearer ${tokenOne}`);

  assert.equal(ownHistory.status, 200);
  assert.equal(ownHistory.body.ok, true);
  assert.ok(ownHistory.body.totalQuizzes >= 1);

  const ownDashboard = await request(app)
    .get(`/api/students/dashboard/${studentOneId}`)
    .set('Authorization', `Bearer ${tokenOne}`);

  assert.equal(ownDashboard.status, 200);
  assert.equal(ownDashboard.body.ok, true);
  assert.equal(ownDashboard.body.student.studentId, studentOneId);

  const crossUserHistory = await request(app)
    .get(`/api/quiz/history/${studentTwoId}`)
    .set('Authorization', `Bearer ${tokenOne}`);

  assert.equal(crossUserHistory.status, 403);
  assert.equal(crossUserHistory.body.ok, false);
});
