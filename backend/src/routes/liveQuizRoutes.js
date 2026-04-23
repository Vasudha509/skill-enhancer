const express = require('express');
const router = express.Router();
const AdminQuiz = require('../models/AdminQuiz');
const QuizAttempt = require('../models/QuizAttempt');
const LiveQuizParticipation = require('../models/LiveQuizParticipation');
const { getIO } = require('../socket');
const { buildRankedLeaderboard, awardTopBadgesForQuiz } = require('../services/liveQuizLeaderboardService');

function getQuizPhase(quiz) {
  if (!quiz) return 'unavailable';

  const now = Date.now();
  const startMs = quiz.startTime ? new Date(quiz.startTime).getTime() : null;
  const endMs = quiz.endTime ? new Date(quiz.endTime).getTime() : null;
  const closedMs = quiz.closedAt ? new Date(quiz.closedAt).getTime() : null;

  // Closed is terminal and should always win over stale schedule timestamps.
  if (quiz.status === 'closed' || (closedMs && now >= closedMs)) return 'ended';

  // Active status should allow immediate participation even if startTime was in the future.
  if (quiz.status === 'active') {
    // Guard against accidental early activation: selected startTime remains authoritative.
    if (startMs && now < startMs) return 'waiting';
    if (endMs && now >= endMs) return 'ended';
    return 'started';
  }

  // Scheduled quizzes fall back to timestamp checks so scheduler lag does not block students.
  if (quiz.status === 'scheduled') {
    if (endMs && now >= endMs) return 'ended';
    if (startMs && now < startMs) return 'waiting';
    if (startMs && now >= startMs) return 'started';
    return 'waiting';
  }

  if (endMs && now >= endMs) return 'ended';
  if (startMs && now < startMs) return 'waiting';
  if (startMs && now >= startMs) return 'started';
  return 'unavailable';
}

function getStartTimestamp(quiz) {
  const activatedAtMs = quiz.activatedAt ? new Date(quiz.activatedAt).getTime() : null;
  const startTimeMs = quiz.startTime ? new Date(quiz.startTime).getTime() : null;

  if (activatedAtMs && startTimeMs) {
    return new Date(Math.max(activatedAtMs, startTimeMs));
  }

  return new Date(activatedAtMs || startTimeMs || quiz.createdAt);
}

function sanitizeQuestions(quiz) {
  return quiz.questions.map((q, index) => ({
    _id: q._id,
    questionNumber: index + 1,
    question: q.question,
    options: q.options,
    marks: q.marks || 1,
  }));
}

async function emitParticipantUpdate(quizCode) {
  const io = getIO();
  if (!io) return;

  const [participantCount, submittedCount] = await Promise.all([
    LiveQuizParticipation.countDocuments({ quizCode }),
    LiveQuizParticipation.countDocuments({ quizCode, status: 'submitted' }),
  ]);

  io.to(`live-quiz:${quizCode}`).emit('live_quiz_participants_updated', {
    quizCode,
    participantCount,
    submittedCount,
  });
}

// GET /api/live-quizzes/my/attempts
router.get('/my/attempts', async (req, res) => {
  try {
    const attempts = await QuizAttempt.find({ studentId: req.user.studentId })
      .sort({ submittedAt: -1 })
      .lean();
    res.json({ ok: true, attempts });
  } catch (err) {
    console.error('Error fetching attempts:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch attempts.' });
  }
});

// GET /api/live-quizzes
router.get('/', async (req, res) => {
  try {
    const { topic } = req.query;
    const studentId = req.user.studentId;

    const filter = {
      status: { $in: ['scheduled', 'active', 'closed'] },
      isVisible: { $ne: false },
    };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };

    const quizzes = await AdminQuiz.find(filter)
      .select('quizCode title subject topic difficulty totalQuestions totalMarks timeLimit instructions startTime activatedAt status')
      .sort({ startTime: 1, createdAt: -1 })
      .lean();

    let quizzesWithState = await Promise.all(
      quizzes.map(async (quiz) => {
        const [attempt, joined, participantCount] = await Promise.all([
          QuizAttempt.findOne({ quizCode: quiz.quizCode, studentId }).lean(),
          LiveQuizParticipation.findOne({ quizCode: quiz.quizCode, studentId }).lean(),
          LiveQuizParticipation.countDocuments({ quizCode: quiz.quizCode }),
        ]);

        const quizPhase = getQuizPhase(quiz);
        const canJoin = quizPhase === 'waiting' && !joined && !attempt;

        return {
          ...quiz,
          quizPhase,
          participantCount,
          joined: !!joined,
          canJoin,
          hasAttempted: !!attempt,
          joinDisabledReason:
            quizPhase === 'started' && !joined
              ? 'Quiz already started. Join is now closed.'
              : quizPhase !== 'waiting' && !joined
                ? 'Quiz is not accepting new participants.'
                : '',
          attemptResult: attempt
            ? {
                percentage: attempt.percentage,
                marksObtained: attempt.marksObtained,
                totalMarks: attempt.totalMarks,
                submittedAt: attempt.submittedAt,
              }
            : null,
        };
      })
    );

    // Keep list focused on quizzes that can still be joined/attempted now.
    quizzesWithState = quizzesWithState.filter((q) => q.quizPhase !== 'ended');

    res.json({ ok: true, quizzes: quizzesWithState });
  } catch (err) {
    console.error('Error fetching live quizzes:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch quizzes.' });
  }
});

// POST /api/live-quizzes/:quizCode/join
router.post('/:quizCode/join', async (req, res) => {
  try {
    const { quizCode } = req.params;
    const studentId = req.user.studentId;
    const studentName = req.user.name || '';

    const quiz = await AdminQuiz.findOne({
      quizCode,
      status: { $in: ['scheduled', 'active', 'closed'] },
      isVisible: { $ne: false },
    }).lean();

    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found or unavailable.' });
    }

    const phase = getQuizPhase(quiz);
    if (phase !== 'waiting') {
      return res.status(403).json({
        ok: false,
        message: 'Quiz already started. You can no longer join this quiz.',
      });
    }

    const existingAttempt = await QuizAttempt.findOne({ quizCode, studentId }).lean();
    if (existingAttempt) {
      return res.status(400).json({ ok: false, message: 'You have already attempted this quiz.' });
    }

    const participation = await LiveQuizParticipation.findOneAndUpdate(
      { quizCode, studentId },
      {
        $setOnInsert: {
          quizCode,
          studentId,
          studentName,
          joinedAt: new Date(),
        },
      },
      { new: true, upsert: true }
    );

    await emitParticipantUpdate(quizCode);

    res.json({
      ok: true,
      joined: true,
      message: 'Joined successfully. Quiz will begin shortly.',
      waitingForStart: true,
      startTime: quiz.startTime,
      participantCount: await LiveQuizParticipation.countDocuments({ quizCode }),
      joinedAt: participation.joinedAt,
    });
  } catch (err) {
    console.error('Error joining quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to join quiz.' });
  }
});

// GET /api/live-quizzes/:quizCode
router.get('/:quizCode', async (req, res) => {
  try {
    const { quizCode } = req.params;
    const studentId = req.user.studentId;

    const quiz = await AdminQuiz.findOne({
      quizCode,
      status: { $in: ['scheduled', 'active', 'closed'] },
      isVisible: { $ne: false },
    }).lean();

    if (!quiz) {
      return res.status(404).json({
        ok: false,
        message: 'Quiz not found or is no longer available.',
      });
    }

    const [existingAttempt, joined, participantCount] = await Promise.all([
      QuizAttempt.findOne({ quizCode, studentId }).lean(),
      LiveQuizParticipation.findOne({ quizCode, studentId }).lean(),
      LiveQuizParticipation.countDocuments({ quizCode }),
    ]);

    const quizPhase = getQuizPhase(quiz);

    if (quizPhase === 'ended') {
      const { leaderboard, top3 } = await awardTopBadgesForQuiz(quiz.quizCode, quiz.title);
      return res.status(410).json({
        ok: false,
        message: 'This quiz has ended.',
        quizPhase,
        leaderboard,
        top3,
        attemptResult: existingAttempt
          ? {
              attemptId: existingAttempt.attemptId,
              quizCode: existingAttempt.quizCode,
              title: existingAttempt.quizTitle,
              correctCount: existingAttempt.correctCount,
              totalQuestions: existingAttempt.totalQuestions,
              marksObtained: existingAttempt.marksObtained,
              totalMarks: existingAttempt.totalMarks,
              percentage: existingAttempt.percentage,
              timeSpent: existingAttempt.timeSpent,
              answers: existingAttempt.answers || [],
            }
          : null,
      });
    }

    if (existingAttempt) {
      return res.status(400).json({
        ok: false,
        message: 'You have already attempted this quiz.',
        attempt: {
          percentage: existingAttempt.percentage,
          marksObtained: existingAttempt.marksObtained,
          totalMarks: existingAttempt.totalMarks,
        },
      });
    }

    if (quizPhase === 'waiting') {
      if (!joined) {
        return res.status(403).json({
          ok: false,
          message: 'Please join before the quiz starts.',
          quizPhase,
        });
      }

      return res.json({
        ok: true,
        quizPhase,
        waitingForStart: true,
        message: 'Quiz will begin shortly.',
        quiz: {
          quizCode: quiz.quizCode,
          title: quiz.title,
          topic: quiz.topic,
          difficulty: quiz.difficulty,
          totalQuestions: quiz.totalQuestions,
          totalMarks: quiz.totalMarks,
          timeLimit: quiz.timeLimit,
          startTime: quiz.startTime,
          participantCount,
          joined: true,
        },
      });
    }

    if (quizPhase === 'started' && !joined) {
      return res.status(403).json({
        ok: false,
        message: 'Quiz already started. Only users who joined before start can participate.',
        quizPhase,
      });
    }

    const startAt = getStartTimestamp(quiz);
    const endAt = new Date(startAt.getTime() + quiz.timeLimit * 60 * 1000);

    res.json({
      ok: true,
      quizPhase,
      quiz: {
        quizCode: quiz.quizCode,
        title: quiz.title,
        topic: quiz.topic,
        difficulty: quiz.difficulty,
        totalQuestions: quiz.totalQuestions,
        totalMarks: quiz.totalMarks,
        timeLimit: quiz.timeLimit,
        instructions: quiz.instructions,
        participantCount,
        startTime: startAt,
        endTime: endAt,
        questions: sanitizeQuestions(quiz),
      },
    });
  } catch (err) {
    console.error('Error fetching quiz for attempt:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch quiz.' });
  }
});

// POST /api/live-quizzes/:quizCode/submit
router.post('/:quizCode/submit', async (req, res) => {
  try {
    const { answers, timeSpent } = req.body;
    const { quizCode } = req.params;
    const studentId = req.user.studentId;
    const studentName = req.user.name || '';

    const quiz = await AdminQuiz.findOne({
      quizCode,
      status: { $in: ['scheduled', 'active', 'closed'] },
      isVisible: { $ne: false },
    });

    if (!quiz) {
      return res.status(404).json({
        ok: false,
        message: 'Quiz not found or is no longer active.',
      });
    }

    const phase = getQuizPhase(quiz);
    if (phase !== 'started') {
      return res.status(400).json({
        ok: false,
        message: phase === 'waiting'
          ? 'Quiz has not started yet.'
          : 'Quiz time is over. Submission window has closed.',
      });
    }

    const joined = await LiveQuizParticipation.findOne({ quizCode, studentId });
    if (!joined) {
      return res.status(403).json({
        ok: false,
        message: 'Only pre-joined participants can attempt this quiz.',
      });
    }

    const existingAttempt = await QuizAttempt.findOne({ quizCode, studentId });
    if (existingAttempt) {
      return res.status(400).json({
        ok: false,
        message: 'You have already submitted this quiz.',
      });
    }

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({
        ok: false,
        message: 'Answers array is required.',
      });
    }

    const startAt = getStartTimestamp(quiz);
    const maxDurationSeconds = quiz.timeLimit * 60;
    const elapsedSeconds = Math.floor((Date.now() - startAt.getTime()) / 1000);
    if (elapsedSeconds > maxDurationSeconds) {
      return res.status(400).json({
        ok: false,
        message: 'Quiz time is over. Submission window has closed.',
      });
    }

    let correctCount = 0;
    let marksObtained = 0;
    const answerDetails = [];

    for (let i = 0; i < quiz.questions.length; i++) {
      const q = quiz.questions[i];
      const studentAnswer = answers[i] !== undefined ? answers[i] : -1;
      const isCorrect = studentAnswer === q.correctAnswer;

      if (isCorrect) {
        correctCount++;
        marksObtained += q.marks || 1;
      }

      answerDetails.push({
        questionId: q._id ? q._id.toString() : `q_${i}`,
        question: q.question,
        selectedAnswer: studentAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        marks: isCorrect ? (q.marks || 1) : 0,
      });
    }

    const percentage = quiz.totalMarks > 0
      ? Math.round((marksObtained / quiz.totalMarks) * 100)
      : 0;

    const attempt = await QuizAttempt.create({
      quizCode: quiz.quizCode,
      quizTitle: quiz.title,
      studentId,
      studentName,
      topic: quiz.topic,
      difficulty: quiz.difficulty,
      answers: answerDetails,
      correctCount,
      totalQuestions: quiz.totalQuestions,
      marksObtained,
      totalMarks: quiz.totalMarks,
      percentage,
      timeSpent: Math.min(timeSpent || 0, maxDurationSeconds),
      timeLimit: quiz.timeLimit,
    });

    const accuracy = quiz.totalQuestions > 0
      ? Math.round((correctCount / quiz.totalQuestions) * 100)
      : 0;

    await Promise.all([
      AdminQuiz.updateOne({ quizCode: quiz.quizCode }, { $inc: { attemptCount: 1 } }),
      LiveQuizParticipation.updateOne(
        { quizCode, studentId },
        {
          $set: {
            status: 'submitted',
            submittedAt: new Date(),
            score: marksObtained,
            timeSpent: Math.min(timeSpent || 0, maxDurationSeconds),
            accuracy,
          },
        }
      ),
    ]);

    await emitParticipantUpdate(quizCode);

    const io = getIO();
    if (io) {
      const attempts = await QuizAttempt.find({ quizCode }).lean();
      const liveLeaderboard = buildRankedLeaderboard(attempts).slice(0, 10);
      io.to(`live-quiz:${quizCode}`).emit('live_quiz_leaderboard_updated', {
        quizCode,
        leaderboard: liveLeaderboard,
      });
    }

    res.json({
      ok: true,
      message: 'Quiz submitted successfully!',
      result: {
        attemptId: attempt.attemptId,
        quizCode: quiz.quizCode,
        title: quiz.title,
        correctCount,
        totalQuestions: quiz.totalQuestions,
        marksObtained,
        totalMarks: quiz.totalMarks,
        percentage,
        timeSpent: Math.min(timeSpent || 0, maxDurationSeconds),
        answers: answerDetails,
      },
    });
  } catch (err) {
    console.error('Error submitting quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to submit quiz.' });
  }
});

// GET /api/live-quizzes/:quizCode/leaderboard
router.get('/:quizCode/leaderboard', async (req, res) => {
  try {
    const { quizCode } = req.params;

    const quiz = await AdminQuiz.findOne({ quizCode }).lean();
    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }

    const attempts = await QuizAttempt.find({ quizCode }).lean();
    const leaderboard = buildRankedLeaderboard(attempts);
    let top3 = leaderboard.slice(0, 3).map((row, index) => ({
      ...row,
      badgeType: ['gold', 'silver', 'bronze'][index],
      xpBonus: 0,
    }));

    if (quiz.status === 'closed') {
      const awarded = await awardTopBadgesForQuiz(quiz.quizCode, quiz.title);
      if (awarded.top3?.length) {
        top3 = awarded.top3;
      }
    }

    res.json({
      ok: true,
      quizCode,
      quizStatus: quiz.status,
      leaderboard,
      top3,
    });
  } catch (err) {
    console.error('Error fetching live quiz leaderboard:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch leaderboard.' });
  }
});

module.exports = router;
