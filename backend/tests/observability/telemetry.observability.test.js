const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const EventLog = require('../../src/models/EventLog');
const { createTestContext, createStudentWithToken } = require('../helpers/testHarness');

async function waitFor(conditionFn, options = {}) {
  const timeoutMs = options.timeoutMs || 2500;
  const intervalMs = options.intervalMs || 100;
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const result = await conditionFn();
    if (result) {
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return null;
}

test('observability: telemetry ingestion and auto event logging', async (t) => {
  const { app, close } = await createTestContext({ includeTelemetry: true });
  t.after(close);

  const { student, token } = await createStudentWithToken({
    name: 'Telemetry Student',
    email: 'telemetry@example.com',
  });

  const submitResponse = await request(app)
    .post('/api/quiz/submit')
    .set('Authorization', `Bearer ${token}`)
    .send({
      studentId: student.studentId,
      topic: 'JavaScript',
      difficulty: 'medium',
      questions: [
        {
          question: 'Which method appends an element to an array?',
          options: ['push()', 'pop()', 'shift()', 'slice()'],
          correctAnswer: 0,
          explanation: 'push() appends an element.',
        },
      ],
      answers: [0],
    });

  assert.equal(submitResponse.status, 200);
  assert.equal(submitResponse.body.ok, true);

  const autoLoggedEvent = await waitFor(async () => {
    return EventLog.findOne({
      studentId: student.studentId,
      eventType: 'quiz.question.answered',
    }).lean();
  });

  assert.ok(autoLoggedEvent);

  const trackResponse = await request(app)
    .post('/api/telemetry/track')
    .set('Authorization', `Bearer ${token}`)
    .send({
      studentId: student.studentId,
      events: [
        {
          eventType: 'page.viewed',
          payload: { page: 'dashboard' },
        },
      ],
    });

  assert.equal(trackResponse.status, 200);
  assert.equal(trackResponse.body.tracked, 1);

  const eventsResponse = await request(app)
    .get(`/api/telemetry/events/${student.studentId}?limit=10`)
    .set('Authorization', `Bearer ${token}`);

  assert.equal(eventsResponse.status, 200);
  assert.ok(Array.isArray(eventsResponse.body));
  assert.ok(eventsResponse.body.some((event) => event.eventType === 'page.viewed'));
  assert.ok(eventsResponse.body.some((event) => event.eventType === 'quiz.question.answered'));
});
