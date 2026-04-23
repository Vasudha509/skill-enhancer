const AdminQuiz = require('../models/AdminQuiz');
const LiveQuizParticipation = require('../models/LiveQuizParticipation');
const { getIO } = require('../socket');
const { awardTopBadgesForQuiz } = require('./liveQuizLeaderboardService');

/**
 * Quiz Lifecycle Scheduler
 * Runs periodically to auto-activate and auto-close quizzes based on timestamps.
 *
 * Logic:
 *   - If status=scheduled AND now >= startTime → set status=active
 *   - If status=active   AND endTime != null AND now >= endTime → set status=closed
 */
async function runQuizScheduler() {
  const now = new Date();

  try {
    const io = getIO();

    const toActivate = await AdminQuiz.find({
      status: 'scheduled',
      startTime: { $lte: now },
      isDeleted: false,
    });

    let activatedCount = 0;
    for (const quiz of toActivate) {
      quiz.status = 'active';
      quiz.activatedAt = quiz.startTime || now;
      await quiz.save();
      activatedCount++;

      if (io) {
        io.to(`live-quiz:${quiz.quizCode}`).emit('live_quiz_started', {
          quizCode: quiz.quizCode,
          title: quiz.title,
          startedAt: quiz.activatedAt,
          durationSeconds: quiz.timeLimit * 60,
        });

        const joined = await LiveQuizParticipation.find({ quizCode: quiz.quizCode })
          .select('studentId')
          .lean();
        joined.forEach((p) => {
          io.to(`student:${p.studentId}`).emit('live_quiz_started', {
            quizCode: quiz.quizCode,
            title: quiz.title,
            redirectPath: `/live-quiz/${quiz.quizCode}`,
            startedAt: quiz.activatedAt,
            durationSeconds: quiz.timeLimit * 60,
          });
        });
      }
    }

    const toClose = await AdminQuiz.find({
      status: 'active',
      endTime: { $ne: null, $lte: now },
      isDeleted: false,
    });

    let closedCount = 0;
    for (const quiz of toClose) {
      quiz.status = 'closed';
      quiz.closedAt = now;
      await quiz.save();
      closedCount++;

      const { leaderboard, top3 } = await awardTopBadgesForQuiz(quiz.quizCode, quiz.title);
      if (io) {
        io.to(`live-quiz:${quiz.quizCode}`).emit('live_quiz_ended', {
          quizCode: quiz.quizCode,
          title: quiz.title,
          endedAt: quiz.closedAt,
          leaderboard,
          top3,
        });
      }
    }

    if (activatedCount > 0 || closedCount > 0) {
      console.log(`⏰ Quiz Scheduler: Activated ${activatedCount}, Closed ${closedCount}`);
    }
  } catch (err) {
    console.error('❌ Quiz scheduler error:', err.message);
  }
}

/**
 * Start the scheduler interval (runs every 30 seconds).
 */
let intervalId = null;

function startQuizScheduler() {
  if (intervalId) return;
  console.log('⏰ Quiz scheduler started (30s interval)');
  // Run once immediately, then every 30 seconds
  runQuizScheduler();
  intervalId = setInterval(runQuizScheduler, 30 * 1000);
}

function stopQuizScheduler() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('⏰ Quiz scheduler stopped');
  }
}

module.exports = { startQuizScheduler, stopQuizScheduler, runQuizScheduler };
