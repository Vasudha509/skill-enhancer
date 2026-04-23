const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const { Readable } = require('stream');
const AdminQuiz = require('../models/AdminQuiz');
const QuizAttempt = require('../models/QuizAttempt');
const QuestionBank = require('../models/QuestionBank');
const Student = require('../models/Student');
const LiveQuizParticipation = require('../models/LiveQuizParticipation');
const { getIO } = require('../socket');
const { awardTopBadgesForQuiz } = require('../services/liveQuizLeaderboardService');
const { logAdminAction } = require('../services/auditLogger');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// ═══════════════════════════════════════════════════════════════
//  STATIC routes MUST come before /:quizCode to avoid conflicts
// ═══════════════════════════════════════════════════════════════

// ─── GET /api/admin/quizzes/stats/overview — Dashboard stats ──
router.get('/stats/overview', async (req, res) => {
  try {
    const [totalQuizzes, activeQuizzes, draftQuizzes, scheduledQuizzes, closedQuizzes, totalAttempts] =
      await Promise.all([
        AdminQuiz.countDocuments(),
        AdminQuiz.countDocuments({ status: 'active' }),
        AdminQuiz.countDocuments({ status: 'draft' }),
        AdminQuiz.countDocuments({ status: 'scheduled' }),
        AdminQuiz.countDocuments({ status: 'closed' }),
        QuizAttempt.countDocuments(),
      ]);

    const [avgScore, participationData, topicPerformance, weakestTopic] = await Promise.all([
      QuizAttempt.aggregate([
        { $group: { _id: null, avgPercentage: { $avg: '$percentage' } } },
      ]),
      QuizAttempt.aggregate([
        { $group: { _id: '$quizCode', uniqueStudents: { $addToSet: '$studentId' } } },
        { $project: { participantCount: { $size: '$uniqueStudents' } } },
        { $group: { _id: null, avgParticipation: { $avg: '$participantCount' } } },
      ]),
      QuizAttempt.aggregate([
        { $group: { _id: '$topic', avgScore: { $avg: '$percentage' }, count: { $sum: 1 } } },
        { $sort: { avgScore: 1 } },
      ]),
      QuizAttempt.aggregate([
        { $group: { _id: '$topic', avgScore: { $avg: '$percentage' }, count: { $sum: 1 } } },
        { $match: { count: { $gte: 2 } } },
        { $sort: { avgScore: 1 } },
        { $limit: 1 },
      ]),
    ]);

    // Top 5 students
    const topStudents = await QuizAttempt.aggregate([
      { $group: { _id: '$studentId', avgScore: { $avg: '$percentage' }, totalAttempts: { $sum: 1 } } },
      { $sort: { avgScore: -1 } },
      { $limit: 5 },
    ]);
    const enrichedTop = [];
    for (const s of topStudents) {
      const student = await Student.findOne({ studentId: s._id }).select('name email').lean();
      enrichedTop.push({
        studentId: s._id,
        name: student?.name || 'Unknown',
        avgScore: Math.round(s.avgScore),
        totalAttempts: s.totalAttempts,
      });
    }

    // Bottom 5 students
    const bottomStudents = await QuizAttempt.aggregate([
      { $group: { _id: '$studentId', avgScore: { $avg: '$percentage' }, totalAttempts: { $sum: 1 } } },
      { $match: { totalAttempts: { $gte: 2 } } },
      { $sort: { avgScore: 1 } },
      { $limit: 5 },
    ]);
    const enrichedBottom = [];
    for (const s of bottomStudents) {
      const student = await Student.findOne({ studentId: s._id }).select('name email').lean();
      enrichedBottom.push({
        studentId: s._id,
        name: student?.name || 'Unknown',
        avgScore: Math.round(s.avgScore),
        totalAttempts: s.totalAttempts,
      });
    }

    // Participation over time (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const participationOverTime = await QuizAttempt.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          attempts: { $sum: 1 },
          uniqueStudents: { $addToSet: '$studentId' },
        },
      },
      { $project: { date: '$_id', attempts: 1, students: { $size: '$uniqueStudents' } } },
      { $sort: { _id: 1 } },
    ]);

    // Student growth (registrations over last 30 days)
    const studentGrowth = await Student.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { date: '$_id', count: 1 } },
    ]);

    res.json({
      ok: true,
      stats: {
        totalQuizzes,
        activeQuizzes,
        draftQuizzes,
        scheduledQuizzes,
        closedQuizzes,
        totalAttempts,
        averageScore: avgScore[0]?.avgPercentage ? Math.round(avgScore[0].avgPercentage) : 0,
        avgParticipation: participationData[0]?.avgParticipation
          ? Math.round(participationData[0].avgParticipation)
          : 0,
        topStudents: enrichedTop,
        bottomStudents: enrichedBottom,
        weakestTopic: weakestTopic[0]
          ? { topic: weakestTopic[0]._id, avgScore: Math.round(weakestTopic[0].avgScore) }
          : null,
        topicPerformance: topicPerformance.map((t) => ({
          topic: t._id,
          avgScore: Math.round(t.avgScore),
          attempts: t.count,
        })),
        participationOverTime,
        studentGrowth,
      },
    });
  } catch (err) {
    console.error('❌ Error fetching stats:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch stats.' });
  }
});

// ─── POST /api/admin/quizzes — Create a new quiz ─────────────
router.post('/', async (req, res) => {
  try {
    const {
      title, subject, topic, difficulty, questions,
      timeLimit, instructions, startTime, endTime,
      passingPercentage, tags, isVisible,
    } = req.body;

    const parsedStartTime = startTime ? new Date(startTime) : null;
    const parsedEndTime = endTime ? new Date(endTime) : null;

    if (parsedStartTime && Number.isNaN(parsedStartTime.getTime())) {
      return res.status(400).json({ ok: false, message: 'Invalid start time.' });
    }
    if (parsedEndTime && Number.isNaN(parsedEndTime.getTime())) {
      return res.status(400).json({ ok: false, message: 'Invalid end time.' });
    }
    if (parsedStartTime && parsedEndTime && parsedEndTime <= parsedStartTime) {
      return res.status(400).json({
        ok: false,
        message: 'End time must be later than start time.',
      });
    }

    if (!title || !subject || !topic || !questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        ok: false,
        message: 'Title, subject, topic, and at least one question are required.',
      });
    }
    if (!timeLimit || timeLimit < 1) {
      return res.status(400).json({ ok: false, message: 'Time limit must be at least 1 minute.' });
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question || !q.options || q.options.length < 2 || q.correctAnswer === undefined) {
        return res.status(400).json({
          ok: false,
          message: `Question ${i + 1} is incomplete. Each needs text, ≥2 options, and a correct answer.`,
        });
      }
    }

    const totalQuestions = questions.length;
    const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);

    // Determine initial status based on scheduling
    let status = 'draft';
    if (parsedStartTime) {
      const start = parsedStartTime;
      if (start <= new Date()) {
        status = 'active';
      } else {
        status = 'scheduled';
      }
    }

    const quiz = await AdminQuiz.create({
      title,
      subject,
      topic,
      difficulty: difficulty || 'medium',
      questions,
      totalQuestions,
      totalMarks,
      timeLimit,
      instructions: instructions || '',
      startTime: parsedStartTime,
      endTime: parsedEndTime,
      status,
      // Use selected start instant when immediately active, so quiz timing remains consistent.
      activatedAt: status === 'active' ? parsedStartTime || new Date() : null,
      createdBy: req.admin.adminId,
      createdByName: req.admin.name,
      passingPercentage: passingPercentage || 40,
      tags: tags || [],
      isVisible: isVisible !== undefined ? isVisible : true,
    });

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'QUIZ_CREATED',
      targetType: 'quiz',
      targetId: quiz.quizCode,
      description: `Created quiz: ${quiz.title}`,
      ipAddress: req.ip,
    });

    console.log(`✅ Quiz created: ${quiz.quizCode} by ${req.admin.email}`);
    res.status(201).json({
      ok: true,
      message: 'Quiz created successfully!',
      quiz: {
        quizCode: quiz.quizCode,
        title: quiz.title,
        subject: quiz.subject,
        topic: quiz.topic,
        difficulty: quiz.difficulty,
        totalQuestions: quiz.totalQuestions,
        totalMarks: quiz.totalMarks,
        timeLimit: quiz.timeLimit,
        status: quiz.status,
        startTime: quiz.startTime,
        endTime: quiz.endTime,
        createdAt: quiz.createdAt,
      },
    });
  } catch (err) {
    console.error('❌ Error creating quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to create quiz.' });
  }
});

// ─── GET /api/admin/quizzes — List all quizzes ───────────────
router.get('/', async (req, res) => {
  try {
    const { status, topic, subject, search, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (topic) filter.topic = { $regex: topic, $options: 'i' };
    if (subject) filter.subject = { $regex: subject, $options: 'i' };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { topic: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
        { quizCode: { $regex: search, $options: 'i' } },
      ];
    }

    const [quizzes, total] = await Promise.all([
      AdminQuiz.find(filter)
        .select('-questions')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      AdminQuiz.countDocuments(filter),
    ]);

    res.json({
      ok: true,
      quizzes,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('❌ Error listing quizzes:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch quizzes.' });
  }
});

// ─── POST /api/admin/quizzes/duplicate/:quizCode — Duplicate ─
router.post('/duplicate/:quizCode', async (req, res) => {
  try {
    const original = await AdminQuiz.findOne({ quizCode: req.params.quizCode }).lean();
    if (!original) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }

    const { _id, quizCode, createdAt, updatedAt, attemptCount, activatedAt, closedAt, __v, ...quizData } = original;
    const duplicate = await AdminQuiz.create({
      ...quizData,
      title: `${original.title} (Copy)`,
      status: 'draft',
      attemptCount: 0,
      activatedAt: null,
      closedAt: null,
      startTime: null,
      endTime: null,
      createdBy: req.admin.adminId,
      createdByName: req.admin.name,
    });

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'QUIZ_DUPLICATED',
      targetType: 'quiz',
      targetId: duplicate.quizCode,
      description: `Duplicated quiz from ${req.params.quizCode} → ${duplicate.quizCode}`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      ok: true,
      message: 'Quiz duplicated successfully!',
      quiz: { quizCode: duplicate.quizCode, title: duplicate.title, status: duplicate.status },
    });
  } catch (err) {
    console.error('❌ Error duplicating quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to duplicate quiz.' });
  }
});

// ─── POST /api/admin/quizzes/bulk-upload — CSV question upload ─
router.post('/bulk-upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, message: 'CSV file is required.' });
    }

    const { subject, topic } = req.body;
    if (!subject || !topic) {
      return res.status(400).json({ ok: false, message: 'Subject and topic are required.' });
    }

    const questions = [];
    const errors = [];

    await new Promise((resolve, reject) => {
      const stream = Readable.from(req.file.buffer.toString());
      let rowIndex = 0;
      stream
        .pipe(csv())
        .on('data', (row) => {
          rowIndex++;
          try {
            const options = [row.option1, row.option2, row.option3, row.option4].filter(Boolean);
            if (!row.question || options.length < 2) {
              errors.push(`Row ${rowIndex}: Missing question or < 2 options`);
              return;
            }
            const correctAnswer = parseInt(row.correctAnswer);
            if (isNaN(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) {
              errors.push(`Row ${rowIndex}: Invalid correctAnswer index`);
              return;
            }
            questions.push({
              question: row.question.trim(),
              options,
              correctAnswer,
              explanation: (row.explanation || '').trim(),
              marks: parseInt(row.marks) || 1,
              difficulty: row.difficulty || 'medium',
            });
          } catch {
            errors.push(`Row ${rowIndex}: Parse error`);
          }
        })
        .on('end', resolve)
        .on('error', reject);
    });

    // Save to question bank
    const saved = [];
    for (const q of questions) {
      const doc = await QuestionBank.create({
        ...q,
        subject,
        topic,
        createdBy: req.admin.adminId,
      });
      saved.push(doc);
    }

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'QUIZ_BULK_UPLOAD',
      targetType: 'quiz',
      description: `Bulk uploaded ${saved.length} questions for ${subject}/${topic}`,
      metadata: { questionsAdded: saved.length, errors: errors.length },
      ipAddress: req.ip,
    });

    res.json({
      ok: true,
      message: `${saved.length} questions uploaded successfully.`,
      imported: saved.length,
      errors,
    });
  } catch (err) {
    console.error('❌ Bulk upload error:', err.message);
    res.status(500).json({ ok: false, message: 'Bulk upload failed.' });
  }
});

// ─── GET /api/admin/quizzes/export/:quizCode — Export results CSV ─
router.get('/export/:quizCode', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode }).lean();
    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }

    const attempts = await QuizAttempt.find({ quizCode: req.params.quizCode })
      .sort({ submittedAt: -1 })
      .lean();

    const headers = 'Student ID,Student Name,Score (%),Marks Obtained,Total Marks,Correct,Total Questions,Time Spent (s),Submitted At\n';
    const rows = attempts
      .map(
        (a) =>
          `${a.studentId},"${a.studentName || ''}",${a.percentage},${a.marksObtained},${a.totalMarks},${a.correctCount},${a.totalQuestions},${a.timeSpent},${a.submittedAt?.toISOString() || ''}`
      )
      .join('\n');

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'QUIZ_RESULTS_EXPORTED',
      targetType: 'quiz',
      targetId: req.params.quizCode,
      description: `Exported results for quiz ${quiz.title} (${attempts.length} attempts)`,
      ipAddress: req.ip,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${quiz.quizCode}_results.csv"`);
    res.send(headers + rows);
  } catch (err) {
    console.error('❌ Export error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to export results.' });
  }
});

// ─── GET /api/admin/quizzes/analytics/:quizCode — Per-quiz analytics ─
router.get('/analytics/:quizCode', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode }).lean();
    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }

    const attempts = await QuizAttempt.find({ quizCode: req.params.quizCode }).lean();

    if (attempts.length === 0) {
      return res.json({
        ok: true,
        analytics: {
          quizCode: quiz.quizCode, title: quiz.title,
          totalParticipants: 0, averageScore: 0, highestScore: 0, lowestScore: 0,
          completionRate: 0, passPercentage: 0, topicAccuracy: [], questionAccuracy: [],
        },
      });
    }

    const totalParticipants = new Set(attempts.map((a) => a.studentId)).size;
    const scores = attempts.map((a) => a.percentage);
    const averageScore = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    const passCount = attempts.filter((a) => a.percentage >= (quiz.passingPercentage || 40)).length;
    const passPercentage = Math.round((passCount / attempts.length) * 100);

    // Question-wise accuracy
    const questionAccuracy = quiz.questions.map((q, idx) => {
      let correct = 0;
      let total = 0;
      for (const attempt of attempts) {
        const ans = attempt.answers?.find(
          (a) => a.questionId === q._id.toString() || a.question === q.question
        );
        if (ans) {
          total++;
          if (ans.isCorrect) correct++;
        }
      }
      return {
        questionIndex: idx + 1,
        question: q.question.substring(0, 80),
        accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
        totalAnswered: total,
      };
    });

    // Topic-wise accuracy
    const topicMap = {};
    for (const attempt of attempts) {
      for (const ans of attempt.answers || []) {
        const t = quiz.topic;
        if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0 };
        topicMap[t].total++;
        if (ans.isCorrect) topicMap[t].correct++;
      }
    }
    const topicAccuracy = Object.entries(topicMap).map(([topic, d]) => ({
      topic,
      accuracy: Math.round((d.correct / d.total) * 100),
      total: d.total,
    }));

    res.json({
      ok: true,
      analytics: {
        quizCode: quiz.quizCode, title: quiz.title,
        totalParticipants, averageScore, highestScore, lowestScore,
        completionRate: Math.round((attempts.length / Math.max(quiz.attemptCount, attempts.length, 1)) * 100),
        passPercentage, topicAccuracy, questionAccuracy,
      },
    });
  } catch (err) {
    console.error('❌ Analytics error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch analytics.' });
  }
});

// ─── GET /api/admin/quizzes/question-bank — Question bank ─────
router.get('/question-bank', async (req, res) => {
  try {
    const { subject, topic, difficulty, search, page = 1, limit = 50 } = req.query;
    const filter = { isActive: true };

    if (subject) filter.subject = { $regex: subject, $options: 'i' };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };
    if (difficulty) filter.difficulty = difficulty;
    if (search) {
      filter.$or = [
        { question: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    const [questions, total] = await Promise.all([
      QuestionBank.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      QuestionBank.countDocuments(filter),
    ]);

    const [subjects, topics] = await Promise.all([
      QuestionBank.distinct('subject', { isActive: true }),
      QuestionBank.distinct('topic', { isActive: true }),
    ]);

    res.json({
      ok: true,
      questions,
      subjects,
      topics,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('❌ Question bank error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch question bank.' });
  }
});

// ─── POST /api/admin/quizzes/question-bank — Add question ─────
router.post('/question-bank', async (req, res) => {
  try {
    const { question, options, correctAnswer, explanation, subject, topic, difficulty, marks, tags } = req.body;

    if (!question || !options || options.length < 2 || correctAnswer === undefined || !subject || !topic) {
      return res.status(400).json({ ok: false, message: 'question, options (≥2), correctAnswer, subject, and topic are required.' });
    }

    const doc = await QuestionBank.create({
      question, options, correctAnswer, explanation, subject, topic,
      difficulty: difficulty || 'medium',
      marks: marks || 1,
      tags: tags || [],
      createdBy: req.admin.adminId,
    });

    res.status(201).json({ ok: true, question: doc });
  } catch (err) {
    console.error('❌ Add question error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to add question.' });
  }
});

// ─── DELETE /api/admin/quizzes/question-bank/:questionId ──────
router.delete('/question-bank/:questionId', async (req, res) => {
  try {
    const result = await QuestionBank.findOneAndUpdate(
      { questionId: req.params.questionId },
      { isActive: false },
      { new: true }
    );
    if (!result) {
      return res.status(404).json({ ok: false, message: 'Question not found.' });
    }
    res.json({ ok: true, message: 'Question removed from bank.' });
  } catch (err) {
    console.error('❌ Delete question error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to delete question.' });
  }
});

// ═══════════════════════════════════════════════════════════════
//  PARAMETERIZED routes — these come AFTER static routes
// ═══════════════════════════════════════════════════════════════

// ─── GET /api/admin/quizzes/:quizCode — Get quiz details ─────
router.get('/:quizCode', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode }).lean();
    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }
    res.json({ ok: true, quiz });
  } catch (err) {
    console.error('❌ Error fetching quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch quiz.' });
  }
});

// ─── PUT /api/admin/quizzes/:quizCode — Update a quiz ────────
router.put('/:quizCode', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode });
    if (!quiz) {
      return res.status(404).json({ ok: false, message: 'Quiz not found.' });
    }

    if (quiz.status === 'active' && req.body.questions) {
      return res.status(400).json({
        ok: false,
        message: 'Cannot edit questions of an active quiz. Close it first.',
      });
    }

    const allowedFields = [
      'title', 'subject', 'topic', 'difficulty', 'questions', 'timeLimit',
      'instructions', 'startTime', 'endTime', 'passingPercentage', 'tags', 'isVisible',
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (field === 'startTime' || field === 'endTime') {
          const parsedDate = req.body[field] ? new Date(req.body[field]) : null;
          if (parsedDate && Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({
              ok: false,
              message: `Invalid ${field}.`,
            });
          }
          quiz[field] = parsedDate;
        } else {
          quiz[field] = req.body[field];
        }
      }
    }

    if (quiz.startTime && quiz.endTime && quiz.endTime <= quiz.startTime) {
      return res.status(400).json({
        ok: false,
        message: 'End time must be later than start time.',
      });
    }

    if (req.body.questions) {
      quiz.totalQuestions = quiz.questions.length;
      quiz.totalMarks = quiz.questions.reduce((sum, q) => sum + (q.marks || 1), 0);
    }

    // Re-evaluate lifecycle if schedule fields are edited.
    // This allows closed quizzes to be rescheduled without manual DB changes.
    if (req.body.startTime !== undefined || req.body.endTime !== undefined) {
      const now = new Date();

      if (!quiz.startTime) {
        if (quiz.status === 'scheduled') {
          quiz.status = 'draft';
        }
        if (quiz.status !== 'active') {
          quiz.activatedAt = null;
        }
        if (quiz.status !== 'closed') {
          quiz.closedAt = null;
        }
      } else if (quiz.endTime && quiz.endTime <= now) {
        quiz.status = 'closed';
        quiz.closedAt = now;
        if (!quiz.activatedAt) {
          quiz.activatedAt = quiz.startTime <= now ? quiz.startTime : now;
        }
      } else if (quiz.startTime > now) {
        quiz.status = 'scheduled';
        quiz.activatedAt = null;
        quiz.closedAt = null;
      } else {
        quiz.status = 'active';
        quiz.activatedAt = (quiz.startTime && quiz.startTime <= now) ? quiz.startTime : now;
        quiz.closedAt = null;
      }
    }

    await quiz.save();

    logAdminAction({
      adminId: req.admin.adminId,
      adminName: req.admin.name,
      action: 'QUIZ_UPDATED',
      targetType: 'quiz',
      targetId: quiz.quizCode,
      description: `Updated quiz: ${quiz.title}`,
      ipAddress: req.ip,
    });

    res.json({
      ok: true,
      message: 'Quiz updated successfully!',
      quiz: {
        quizCode: quiz.quizCode, title: quiz.title, subject: quiz.subject,
        topic: quiz.topic, status: quiz.status,
        totalQuestions: quiz.totalQuestions, totalMarks: quiz.totalMarks,
      },
    });
  } catch (err) {
    console.error('❌ Error updating quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to update quiz.' });
  }
});

// ─── PATCH /api/admin/quizzes/:quizCode/activate — Manual activate ─
router.patch('/:quizCode/activate', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode });
    if (!quiz) return res.status(404).json({ ok: false, message: 'Quiz not found.' });

    if (quiz.questions.length === 0) {
      return res.status(400).json({ ok: false, message: 'Cannot activate a quiz with no questions.' });
    }

    const now = new Date();
    const hasFutureStart = quiz.startTime && quiz.startTime > now;

    quiz.closedAt = null;

    if (hasFutureStart) {
      // Keep admin-selected schedule intact so students can join the waiting room.
      quiz.status = 'scheduled';
      quiz.activatedAt = null;

      if (!quiz.endTime || quiz.endTime <= quiz.startTime) {
        quiz.endTime = new Date(quiz.startTime.getTime() + quiz.timeLimit * 60 * 1000);
      }

      await quiz.save();
    } else {
      // No future schedule: start immediately.
      quiz.status = 'active';
      if (!quiz.startTime || quiz.startTime > now) {
        quiz.startTime = now;
      }
      quiz.activatedAt = now;

      if (!quiz.endTime || quiz.endTime <= now) {
        quiz.endTime = new Date(now.getTime() + quiz.timeLimit * 60 * 1000);
      }

      await quiz.save();

      const io = getIO();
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

    logAdminAction({
      adminId: req.admin.adminId, adminName: req.admin.name,
      action: 'QUIZ_ACTIVATED', targetType: 'quiz', targetId: quiz.quizCode,
      description: `Manually activated quiz: ${quiz.title}`, ipAddress: req.ip,
    });

    res.json({
      ok: true,
      message: hasFutureStart
        ? 'Quiz published. It will start at the scheduled time.'
        : 'Quiz is now active!',
      quiz: {
        quizCode: quiz.quizCode,
        status: quiz.status,
        startTime: quiz.startTime,
        activatedAt: quiz.activatedAt,
      },
    });
  } catch (err) {
    console.error('❌ Error activating quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to activate quiz.' });
  }
});

// ─── PATCH /api/admin/quizzes/:quizCode/close — Close quiz ───
router.patch('/:quizCode/close', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode });
    if (!quiz) return res.status(404).json({ ok: false, message: 'Quiz not found.' });

    const now = new Date();
    quiz.status = 'closed';
    quiz.closedAt = now;
    // Keep endTime aligned so timestamp-based checks immediately reflect closure.
    quiz.endTime = now;
    await quiz.save();

    const { leaderboard, top3 } = await awardTopBadgesForQuiz(quiz.quizCode, quiz.title);
    const io = getIO();
    if (io) {
      io.to(`live-quiz:${quiz.quizCode}`).emit('live_quiz_ended', {
        quizCode: quiz.quizCode,
        title: quiz.title,
        endedAt: quiz.closedAt,
        leaderboard,
        top3,
      });
    }

    logAdminAction({
      adminId: req.admin.adminId, adminName: req.admin.name,
      action: 'QUIZ_CLOSED', targetType: 'quiz', targetId: quiz.quizCode,
      description: `Closed quiz: ${quiz.title}`, ipAddress: req.ip,
    });

    res.json({
      ok: true,
      message: 'Quiz has been closed.',
      quiz: { quizCode: quiz.quizCode, status: quiz.status, closedAt: quiz.closedAt },
    });
  } catch (err) {
    console.error('❌ Error closing quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to close quiz.' });
  }
});

// ─── PATCH /api/admin/quizzes/:quizCode/visibility — Toggle visibility ─
router.patch('/:quizCode/visibility', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode });
    if (!quiz) return res.status(404).json({ ok: false, message: 'Quiz not found.' });

    quiz.isVisible = !quiz.isVisible;
    await quiz.save();

    res.json({
      ok: true,
      message: `Quiz is now ${quiz.isVisible ? 'visible' : 'hidden'}.`,
      isVisible: quiz.isVisible,
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: 'Failed to toggle visibility.' });
  }
});

// ─── DELETE /api/admin/quizzes/:quizCode — Soft delete ────────
router.delete('/:quizCode', async (req, res) => {
  try {
    const quiz = await AdminQuiz.findOne({ quizCode: req.params.quizCode });
    if (!quiz) return res.status(404).json({ ok: false, message: 'Quiz not found.' });

    if (quiz.status === 'active') {
      return res.status(400).json({ ok: false, message: 'Cannot delete an active quiz. Close it first.' });
    }

    quiz.isDeleted = true;
    quiz.deletedAt = new Date();
    await quiz.save();

    logAdminAction({
      adminId: req.admin.adminId, adminName: req.admin.name,
      action: 'QUIZ_DELETED', targetType: 'quiz', targetId: quiz.quizCode,
      description: `Soft-deleted quiz: ${quiz.title}`, ipAddress: req.ip,
    });

    res.json({ ok: true, message: 'Quiz deleted successfully.' });
  } catch (err) {
    console.error('❌ Error deleting quiz:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to delete quiz.' });
  }
});

// ─── GET /api/admin/quizzes/:quizCode/attempts — View attempts ─
router.get('/:quizCode/attempts', async (req, res) => {
  try {
    const attempts = await QuizAttempt.find({ quizCode: req.params.quizCode })
      .sort({ submittedAt: -1 })
      .lean();
    res.json({ ok: true, attempts });
  } catch (err) {
    console.error('❌ Error fetching attempts:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch attempts.' });
  }
});

// ─── GET /api/admin/quizzes/:quizCode/leaderboard — Leaderboard ─
router.get('/:quizCode/leaderboard', async (req, res) => {
  try {
    const attempts = await QuizAttempt.find({ quizCode: req.params.quizCode })
      .sort({ percentage: -1, timeSpent: 1 })
      .lean();

    // Best attempt per student
    const bestMap = {};
    for (const a of attempts) {
      if (!bestMap[a.studentId] || a.percentage > bestMap[a.studentId].percentage) {
        bestMap[a.studentId] = a;
      }
    }

    const leaderboard = Object.values(bestMap)
      .sort((a, b) => b.percentage - a.percentage || a.timeSpent - b.timeSpent)
      .map((a, idx) => ({
        rank: idx + 1,
        studentId: a.studentId,
        studentName: a.studentName || 'Student',
        percentage: a.percentage,
        marksObtained: a.marksObtained,
        totalMarks: a.totalMarks,
        timeSpent: a.timeSpent,
      }));

    res.json({ ok: true, leaderboard });
  } catch (err) {
    console.error('❌ Leaderboard error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to generate leaderboard.' });
  }
});

module.exports = router;
