const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calculateSM2,
  scoreToQuality,
  getReviewPriority,
  estimateRetention,
} = require('../../src/services/spacedRepetition');

test('scoreToQuality maps score bands correctly', () => {
  assert.equal(scoreToQuality(100), 5);
  assert.equal(scoreToQuality(85), 5);
  assert.equal(scoreToQuality(70), 4);
  assert.equal(scoreToQuality(55), 3);
  assert.equal(scoreToQuality(40), 2);
  assert.equal(scoreToQuality(20), 1);
  assert.equal(scoreToQuality(19), 0);
});

test('calculateSM2 increases interval and repetition on successful recall', () => {
  const first = calculateSM2({ repetition: 0, easinessFactor: 2.5, interval: 1 }, 4);
  assert.equal(first.repetition, 1);
  assert.equal(first.interval, 1);
  assert.ok(first.easinessFactor >= 1.3);

  const second = calculateSM2(first, 5);
  assert.equal(second.repetition, 2);
  assert.equal(second.interval, 6);
  assert.ok(second.easinessFactor >= first.easinessFactor);
});

test('calculateSM2 resets repetition on failed recall and respects EF floor', () => {
  const result = calculateSM2({ repetition: 5, easinessFactor: 1.35, interval: 30 }, 0);
  assert.equal(result.repetition, 0);
  assert.equal(result.interval, 1);
  assert.ok(result.easinessFactor >= 1.3);
});

test('priority and retention helpers return bounded values', () => {
  const now = new Date();
  const review = {
    nextReview: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    lastReviewed: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    easinessFactor: 2.0,
    repetition: 2,
    interval: 4,
  };

  const priority = getReviewPriority(review);
  const retention = estimateRetention(review);

  assert.ok(priority > 0);
  assert.ok(retention >= 0 && retention <= 100);
});
