const express = require('express');
const router = express.Router();
const QuizTemplate = require('../models/QuizTemplate');
const QuizHistory = require('../models/QuizHistory');
const { getGeminiResponse } = require('../services/gemini');
const { estimateAbility, getDifficultyDescriptor } = require('../services/adaptiveDifficulty');

// GET /api/quiz-templates/public
router.get('/public', async (req, res) => {
  try {
    const templates = await QuizTemplate.find({ isPublic: true }).lean();
    res.json({
      ok: true,
      templates: templates.map((t) => ({
        templateId: t.templateId, createdBy: t.createdBy, templateName: t.templateName,
        topic: t.topic, difficulty: t.difficulty, questionCount: t.questions.length, isPublic: t.isPublic,
      })),
    });
  } catch (err) {
    console.error('âŒ Error fetching public templates:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/quiz-templates/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const templates = await QuizTemplate.find({ createdBy: req.params.studentId }).lean();
    res.json({ ok: true, templates });
  } catch (err) {
    console.error('âŒ Error fetching student templates:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/quiz-templates/create
router.post('/create', async (req, res) => {
  try {
    const { studentId, templateName, topic, difficulty, questions, isPublic } = req.body;
    if (!studentId || !templateName || !topic || !Array.isArray(questions)) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }

    const tmpl = await QuizTemplate.create({
      templateId: `tmpl_${Date.now()}`,
      createdBy: studentId, templateName, topic,
      difficulty: difficulty || 'intermediate',
      questions, isPublic: !!isPublic,
    });

    res.json({ ok: true, templateId: tmpl.templateId, message: 'Quiz template created successfully' });
  } catch (err) {
    console.error('âŒ Error creating template:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/quiz-templates/:templateId/questions
router.get('/:templateId/questions', async (req, res) => {
  try {
    const tmpl = await QuizTemplate.findOne({ templateId: req.params.templateId }).lean();
    if (!tmpl) return res.status(404).json({ ok: false, error: 'Template not found' });

    res.json({ ok: true, questions: tmpl.questions, topic: tmpl.topic, difficulty: tmpl.difficulty });
  } catch (err) {
    console.error('âŒ Error fetching template questions:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/quiz-templates/generate-adaptive — AI-enhanced continuous difficulty
router.post('/generate-adaptive', async (req, res) => {
  try {
    const { studentId, topic, initialDifficulty } = req.body;
    if (!studentId || !topic) return res.status(400).json({ ok: false, error: 'studentId and topic are required' });

    // ─── AI Enhancement: Use IRT-inspired continuous difficulty ───
    let suggestedDifficulty = initialDifficulty || 'intermediate';
    let adaptiveContext = '';

    try {
      const ability = await estimateAbility(studentId, topic);
      if (ability.confidence > 0.2) {
        suggestedDifficulty = ability.difficultyLabel;
        adaptiveContext = `\n\nSTUDENT ABILITY PROFILE: θ=${ability.theta.toFixed(1)}/10, confidence=${(ability.confidence*100).toFixed(0)}%, trend=${ability.trend}.\n${getDifficultyDescriptor(ability.optimalDifficulty)}`;
      }
    } catch (adaptErr) {
      // Fallback to old 3-bucket logic if IRT fails
      const recentQuizzes = await QuizHistory.find({ studentId, topic }).sort({ date: -1 }).limit(3).lean();
      if (recentQuizzes.length > 0) {
        const avg = recentQuizzes.reduce((s, q) => s + (q.score || 0), 0) / recentQuizzes.length;
        suggestedDifficulty = avg >= 85 ? 'advanced' : avg >= 60 ? 'intermediate' : 'beginner';
      }
    }

    const prompt = `Generate 5 multiple-choice questions about ${topic} at ${suggestedDifficulty} difficulty.${adaptiveContext}
Return as JSON array (no markdown):
[{"question":"...","options":["A","B","C","D"],"correctAnswer":0,"explanation":"...","difficulty":"${suggestedDifficulty}"}]`;

    let questions;
    try {
      const response = await getGeminiResponse(prompt);
      questions = JSON.parse(response.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {
      questions = getAdaptiveFallback(topic, suggestedDifficulty);
    }

    res.json({ ok: true, questions, suggestedDifficulty, message: `Adaptive quiz generated at ${suggestedDifficulty} difficulty` });
  } catch (err) {
    console.error('âŒ Error generating adaptive quiz:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// Fallback questions when Gemini is unavailable
function getAdaptiveFallback(topic, difficulty) {
  const diffSettings = {
    beginner: { complexity: 'basic', focus: 'fundamentals and definitions' },
    intermediate: { complexity: 'moderate', focus: 'application and understanding' },
    advanced: { complexity: 'complex', focus: 'analysis and problem-solving' },
  };
  const settings = diffSettings[difficulty] || diffSettings.intermediate;
  const t = topic.toLowerCase();

  const questionBanks = {
    python: [
      { question: 'What is the output of print(type([]))?', options: ["<class 'list'>", "<class 'array'>", "<class 'tuple'>", "<class 'set'>"], correctAnswer: 0, explanation: '[] creates an empty list in Python.' },
      { question: 'Which keyword is used to define a function in Python?', options: ['function', 'def', 'func', 'define'], correctAnswer: 1, explanation: 'The def keyword is used to define functions in Python.' },
      { question: 'What does the len() function return?', options: ['The data type', 'The memory size', 'The number of items', 'The index'], correctAnswer: 2, explanation: 'len() returns the number of items in an object.' },
      { question: 'Which of these is immutable in Python?', options: ['List', 'Dictionary', 'Set', 'Tuple'], correctAnswer: 3, explanation: 'Tuples are immutable sequences in Python.' },
      { question: 'What is a Python dictionary?', options: ['An ordered sequence', 'A key-value mapping', 'A fixed-size array', 'A linked list'], correctAnswer: 1, explanation: 'Dictionaries store data as key-value pairs.' },
    ],
    javascript: [
      { question: 'What does === check in JavaScript?', options: ['Value only', 'Type only', 'Value and type', 'Reference only'], correctAnswer: 2, explanation: '=== is the strict equality operator checking both value and type.' },
      { question: 'Which method adds an element to the end of an array?', options: ['unshift()', 'push()', 'pop()', 'shift()'], correctAnswer: 1, explanation: 'push() adds elements to the end of an array.' },
      { question: 'What is a closure in JavaScript?', options: ['A syntax error', 'A function with access to its outer scope', 'A loop construct', 'A data type'], correctAnswer: 1, explanation: 'A closure is a function that remembers its lexical environment.' },
      { question: 'What does JSON stand for?', options: ['JavaScript Object Notation', 'Java Standard Object Notation', 'JavaScript Oriented Namespace', 'Java Serialized Object Network'], correctAnswer: 0, explanation: 'JSON stands for JavaScript Object Notation.' },
      { question: 'Which keyword declares a block-scoped variable?', options: ['var', 'let', 'function', 'global'], correctAnswer: 1, explanation: 'let declares block-scoped variables introduced in ES6.' },
    ],
    react: [
      { question: 'What hook is used for side effects in React?', options: ['useState', 'useEffect', 'useRef', 'useMemo'], correctAnswer: 1, explanation: 'useEffect handles side effects like data fetching and subscriptions.' },
      { question: 'What is JSX?', options: ['A database query language', 'A syntax extension for JavaScript', 'A CSS framework', 'A testing library'], correctAnswer: 1, explanation: 'JSX is a syntax extension that lets you write HTML-like code in JavaScript.' },
      { question: 'How do you pass data from parent to child component?', options: ['State', 'Props', 'Context', 'Refs'], correctAnswer: 1, explanation: 'Props are used to pass data from parent to child components.' },
      { question: 'What does useState return?', options: ['A single value', 'An object', 'An array with value and setter', 'A promise'], correctAnswer: 2, explanation: 'useState returns an array with the current state value and a setter function.' },
      { question: 'What is the virtual DOM?', options: ['A browser API', 'A lightweight copy of the real DOM', 'A CSS rendering engine', 'A server-side technology'], correctAnswer: 1, explanation: 'The virtual DOM is a lightweight JavaScript representation of the real DOM.' },
    ],
  };

  // Try to match topic to a question bank
  for (const [key, questions] of Object.entries(questionBanks)) {
    if (t.includes(key)) {
      return questions.map(q => ({ ...q, difficulty }));
    }
  }

  // Generic fallback for any topic
  return [
    { question: `What is the primary purpose of ${topic}?`, options: ['Data storage', 'Problem solving', 'It depends on the context', 'None of these'], correctAnswer: 2, explanation: `The purpose of ${topic} depends on the specific context and application.`, difficulty },
    { question: `Which learning approach is most effective for ${topic}?`, options: ['Memorization only', 'Practice with projects', 'Reading documentation only', 'Watching videos only'], correctAnswer: 1, explanation: 'Hands-on practice with projects is generally the most effective learning approach.', difficulty },
    { question: `What is a ${settings.complexity} concept in ${topic}?`, options: ['Syntax basics', 'Core principles', 'Design patterns', 'All of the above'], correctAnswer: 3, explanation: `${topic} encompasses syntax, principles, and patterns at various levels.`, difficulty },
    { question: `Which resource is best for learning ${topic} ${settings.focus}?`, options: ['Official documentation', 'Community tutorials', 'Interactive platforms', 'All are valuable'], correctAnswer: 3, explanation: 'A combination of resources provides the most comprehensive learning experience.', difficulty },
    { question: `What should you focus on when studying ${topic} at ${difficulty} level?`, options: ['Advanced theory only', `${settings.focus}`, 'Unrelated topics', 'Skipping basics'], correctAnswer: 1, explanation: `At ${difficulty} level, focusing on ${settings.focus} builds a strong foundation.`, difficulty },
  ];
}

module.exports = router;
