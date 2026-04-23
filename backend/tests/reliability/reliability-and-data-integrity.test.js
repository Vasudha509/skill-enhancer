const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const QuizHistory = require('../../src/models/QuizHistory');
const { createTestContext, createStudentWithToken } = require('../helpers/testHarness');

test('reliability and data integrity under malformed and concurrent traffic', async (t) => {
  const { app, close } = await createTestContext();
  t.after(close);

  const { student, token } = await createStudentWithToken({
    name: 'Reliability Student',
    email: 'reliability@example.com',
  });

  await t.test('malformed requests are rejected without 5xx', async () => {
    const malformedCalls = Array.from({ length: 30 }, () => {
      return request(app)
        .post('/api/quiz/submit')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: student.studentId,
          topic: 'JavaScript',
          questions: 'invalid',
          answers: [],
        });
    });

    const responses = await Promise.all(malformedCalls);
    const serverErrors = responses.filter((r) => r.status >= 500);

    assert.equal(serverErrors.length, 0);
    responses.forEach((response) => {
      assert.ok([400, 403].includes(response.status));
    });
  });

  await t.test('concurrent valid submissions persist uniquely and consistently', async () => {
    const question = {
      question: 'What does strict equality compare?',
      options: ['Only value', 'Only type', 'Type and value', 'Neither'],
      correctAnswer: 2,
      explanation: 'Strict equality compares both type and value.',
    };

    const concurrentCalls = Array.from({ length: 40 }, (_, index) => {
      return request(app)
        .post('/api/quiz/submit')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: student.studentId,
          topic: `Reliability-${index % 4}`,
          difficulty: 'medium',
          questions: [question],
          answers: [2],
        });
    });

    const responses = await Promise.all(concurrentCalls);
    const successCount = responses.filter((response) => response.status === 200).length;

    assert.equal(successCount, 40);

    const stored = await QuizHistory.find({ studentId: student.studentId }).lean();
    assert.equal(stored.length, 40);

    const uniqueIds = new Set(stored.map((entry) => entry.quizId));
    assert.equal(uniqueIds.size, stored.length);
  });
});
