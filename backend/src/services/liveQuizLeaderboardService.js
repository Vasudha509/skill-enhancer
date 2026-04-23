const QuizAttempt = require('../models/QuizAttempt');
const StudentProfile = require('../models/StudentProfile');
const Gamification = require('../models/Gamification');

const TOP3_BADGES = ['gold', 'silver', 'bronze'];
const TOP3_XP_BONUS = {
  gold: 150,
  silver: 100,
  bronze: 75,
};

function buildRankedLeaderboard(attempts) {
  const ranked = attempts
    .map((a) => {
      const accuracy = a.totalQuestions > 0
        ? Math.round((a.correctCount / a.totalQuestions) * 100)
        : 0;
      return {
        studentId: a.studentId,
        studentName: a.studentName || 'Student',
        score: a.marksObtained || 0,
        totalMarks: a.totalMarks || 0,
        timeSpent: a.timeSpent || 0,
        accuracy,
        submittedAt: a.submittedAt,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.timeSpent !== b.timeSpent) return a.timeSpent - b.timeSpent;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return new Date(a.submittedAt) - new Date(b.submittedAt);
    })
    .map((row, idx) => ({ ...row, rank: idx + 1 }));

  return ranked;
}

async function awardTopBadgesForQuiz(quizCode, quizTitle) {
  const attempts = await QuizAttempt.find({ quizCode }).lean();
  if (!attempts.length) return { leaderboard: [], top3: [] };

  const leaderboard = buildRankedLeaderboard(attempts);
  const top3 = leaderboard.slice(0, 3);
  const enrichedTop3 = [];

  for (let i = 0; i < top3.length; i++) {
    const student = top3[i];
    const badgeType = TOP3_BADGES[i];
    const xpBonus = TOP3_XP_BONUS[badgeType] || 0;

    const existingProfile = await StudentProfile.findOne({ studentId: student.studentId })
      .select('liveQuizBadges')
      .lean();

    const existingReward = existingProfile?.liveQuizBadges?.find((b) => b.quizCode === quizCode);
    const xpAlreadyAwarded = !!existingReward?.xpBonusAwarded;

    let totalXPAfterAward = null;
    if (!xpAlreadyAwarded && xpBonus > 0) {
      const updatedGamification = await Gamification.findOneAndUpdate(
        { studentId: student.studentId },
        {
          $inc: { totalXP: xpBonus },
          $setOnInsert: {
            studentId: student.studentId,
            currentLevel: 1,
            initialLevel: 1,
            currentStreak: 0,
            longestStreak: 0,
            badges: [],
            performanceHistory: [],
            lastActivityDate: new Date(),
          },
        },
        { upsert: true, new: true }
      ).lean();

      totalXPAfterAward = updatedGamification?.totalXP ?? null;
    }

    await StudentProfile.findOneAndUpdate(
      { studentId: student.studentId },
      {
        $pull: {
          liveQuizBadges: { quizCode },
        },
      },
      { upsert: true }
    );

    await StudentProfile.findOneAndUpdate(
      { studentId: student.studentId },
      {
        $push: {
          liveQuizBadges: {
            quizCode,
            quizTitle,
            badgeType,
            rank: student.rank,
            score: student.score,
            totalMarks: student.totalMarks,
            timeTaken: student.timeSpent,
            accuracy: student.accuracy,
            xpBonus,
            xpBonusAwarded: true,
            awardedAt: new Date(),
          },
        },
      },
      { upsert: true }
    );

    enrichedTop3.push({
      ...student,
      badgeType,
      xpBonus,
      totalXPAfterAward,
    });
  }

  return { leaderboard, top3: enrichedTop3 };
}

module.exports = {
  buildRankedLeaderboard,
  awardTopBadgesForQuiz,
};
