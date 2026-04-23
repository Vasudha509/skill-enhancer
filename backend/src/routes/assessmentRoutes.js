const express = require('express');
const router = express.Router();
const InitialAssessment = require('../models/InitialAssessment');
const Gamification = require('../models/Gamification');

const LEVEL_DEFINITIONS = {
  1: { name: 'Beginner', minScore: 0, maxScore: 40, description: 'Just starting out' },
  2: { name: 'Elementary', minScore: 41, maxScore: 55, description: 'Basic concepts understood' },
  3: { name: 'Intermediate', minScore: 56, maxScore: 70, description: 'Solid foundation' },
  4: { name: 'Advanced', minScore: 71, maxScore: 85, description: 'Strong skills' },
  5: { name: 'Expert', minScore: 86, maxScore: 100, description: 'Mastery level' },
};

function calculateInitialLevel(averageScore) {
  for (let level = 5; level >= 1; level--) {
    const def = LEVEL_DEFINITIONS[level];
    if (averageScore >= def.minScore && averageScore <= def.maxScore) return level;
  }
  return 2;
}

// POST /api/assessment/start
router.post('/start', async (req, res) => {
  try {
    const { studentId, subjects } = req.body;
    if (!studentId) return res.status(400).json({ ok: false, error: 'studentId is required' });

    const existing = await InitialAssessment.findOne({ studentId, completed: true }).lean();
    if (existing) {
      return res.json({ ok: false, error: 'Assessment already completed', currentLevel: existing.initialLevel });
    }

    const questions = generateSubjectBasedQuestions(subjects || ['python', 'javascript']);
    res.json({ ok: true, questions, message: 'Complete this assessment to determine your starting level' });
  } catch (err) {
    console.error('âŒ Error starting assessment:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/assessment/submit
router.post('/submit', async (req, res) => {
  try {
    const { studentId, answers, questions, subjects } = req.body;
    if (!studentId || !Array.isArray(answers) || !Array.isArray(questions)) {
      return res.status(400).json({ ok: false, error: 'studentId, answers, and questions are required' });
    }

    let correctCount = 0;
    const topicScores = {};

    questions.forEach((question, index) => {
      const topic = question.topic || 'General';
      if (!topicScores[topic]) topicScores[topic] = { correct: 0, total: 0 };
      topicScores[topic].total++;
      if (answers[index] === question.correctAnswer) {
        correctCount++;
        topicScores[topic].correct++;
      }
    });

    const totalScore = Math.round((correctCount / questions.length) * 100);
    const initialLevel = calculateInitialLevel(totalScore);
    const today = new Date().toISOString().split('T')[0];

    // Upsert assessment record
    await InitialAssessment.findOneAndUpdate(
      { studentId },
      { studentId, date: today, totalScore, initialLevel, topicScores, completed: true, subjects: subjects || [] },
      { upsert: true, new: true }
    );

    // Initialize or reset gamification
    const initialXP = initialLevel * 100;
    const performanceHistory = [{ date: today, score: totalScore, topic: 'Initial Assessment', level: initialLevel }];

    await Gamification.findOneAndUpdate(
      { studentId },
      {
        studentId, totalXP: initialXP, currentLevel: initialLevel, initialLevel,
        lastLevelChange: today, lastActivityDate: today, currentStreak: 0,
        badges: [`Level ${initialLevel} Student`],
        performanceHistory,
      },
      { upsert: true, new: true }
    );

    res.json({
      ok: true,
      assessment: {
        totalScore, correctCount, totalQuestions: questions.length, initialLevel,
        levelName: LEVEL_DEFINITIONS[initialLevel].name,
        description: LEVEL_DEFINITIONS[initialLevel].description,
        topicScores, subjects,
      },
    });
  } catch (err) {
    console.error('âŒ Error submitting assessment:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/assessment/check/:studentId
router.get('/check/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const assessment = await InitialAssessment.findOne({ studentId, completed: true }).lean();
    res.json({
      ok: true,
      needsAssessment: !assessment,
      completedDate: assessment?.date || null,
      level: assessment?.initialLevel || null,
    });
  } catch (err) {
    console.error('âŒ Error checking assessment:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// â”€â”€â”€ Question bank helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function generateSubjectBasedQuestions(subjects) {
  const questionBank = {
    python: [
      { topic: 'Python Basics', difficulty: 'easy', question: 'What is a variable in Python?', options: ['A container for data', 'A function', 'A loop', 'A class'], correctAnswer: 0 },
      { topic: 'Python Basics', difficulty: 'medium', question: 'What will print(type([])) output?', options: ['<class "list">', '<class "dict">', '<class "tuple">', '<class "set">'], correctAnswer: 0 },
      { topic: 'Python Advanced', difficulty: 'hard', question: 'What is a decorator in Python?', options: ['Modifies functions without changing code', 'A class', 'A variable', 'A module'], correctAnswer: 0 },
    ],
    javascript: [
      { topic: 'JavaScript', difficulty: 'easy', question: 'How do you declare a variable in JavaScript?', options: ['let x = 5', 'variable x', 'x := 5', 'declare x'], correctAnswer: 0 },
      { topic: 'JavaScript', difficulty: 'medium', question: 'What is a closure?', options: ['Function preserving outer scope', 'A loop', 'An object', 'An array'], correctAnswer: 0 },
      { topic: 'JavaScript', difficulty: 'hard', question: 'What is event delegation?', options: ['Parent handling child events', 'A promise', 'A callback', 'Async function'], correctAnswer: 0 },
    ],
    'data-structures': [
      { topic: 'Data Structures', difficulty: 'easy', question: 'Which data structure uses LIFO?', options: ['Stack', 'Queue', 'Array', 'List'], correctAnswer: 0 },
      { topic: 'Data Structures', difficulty: 'medium', question: 'Time complexity of binary search?', options: ['O(log n)', 'O(n)', 'O(nÂ²)', 'O(1)'], correctAnswer: 0 },
    ],
    algorithms: [
      { topic: 'Algorithms', difficulty: 'medium', question: 'Best sorting algorithm for small datasets?', options: ['Insertion Sort', 'Quick Sort', 'Merge Sort', 'Heap Sort'], correctAnswer: 0 },
    ],
  };

  let selected = [];
  subjects.forEach((s) => { selected = [...selected, ...(questionBank[s] || [])]; });
  if (!selected.length) selected = [...questionBank.python, ...questionBank.javascript];
  return selected.sort(() => Math.random() - 0.5).slice(0, 8);
}

module.exports = router;
