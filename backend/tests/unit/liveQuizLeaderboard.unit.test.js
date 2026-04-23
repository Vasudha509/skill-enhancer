const test = require('node:test');
const assert = require('node:assert/strict');

const { buildRankedLeaderboard } = require('../../src/services/liveQuizLeaderboardService');

test('buildRankedLeaderboard sorts by score, then lower time, then higher accuracy', () => {
  const attempts = [
    {
      studentId: 'A',
      studentName: 'A',
      marksObtained: 9,
      totalMarks: 10,
      timeSpent: 60,
      correctCount: 9,
      totalQuestions: 10,
      submittedAt: '2026-04-03T10:00:00.000Z',
    },
    {
      studentId: 'B',
      studentName: 'B',
      marksObtained: 10,
      totalMarks: 10,
      timeSpent: 80,
      correctCount: 10,
      totalQuestions: 10,
      submittedAt: '2026-04-03T10:02:00.000Z',
    },
    {
      studentId: 'C',
      studentName: 'C',
      marksObtained: 10,
      totalMarks: 10,
      timeSpent: 75,
      correctCount: 9,
      totalQuestions: 10,
      submittedAt: '2026-04-03T10:01:00.000Z',
    },
  ];

  const ranked = buildRankedLeaderboard(attempts);

  assert.equal(ranked[0].studentId, 'C');
  assert.equal(ranked[1].studentId, 'B');
  assert.equal(ranked[2].studentId, 'A');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].rank, 3);
});
