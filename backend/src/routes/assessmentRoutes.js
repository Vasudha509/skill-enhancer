const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');

// Level definitions based on score ranges
const LEVEL_DEFINITIONS = {
  1: { name: 'Beginner', minScore: 0, maxScore: 40, description: 'Just starting out' },
  2: { name: 'Elementary', minScore: 41, maxScore: 55, description: 'Basic concepts understood' },
  3: { name: 'Intermediate', minScore: 56, maxScore: 70, description: 'Solid foundation' },
  4: { name: 'Advanced', minScore: 71, maxScore: 85, description: 'Strong skills' },
  5: { name: 'Expert', minScore: 86, maxScore: 100, description: 'Mastery level' }
};

// Determine initial level based on assessment score
function calculateInitialLevel(averageScore) {
  for (let level = 5; level >= 1; level--) {
    const def = LEVEL_DEFINITIONS[level];
    if (averageScore >= def.minScore && averageScore <= def.maxScore) {
      return level;
    }
  }
  return 2; // Default to Elementary if calculation fails
}

// Helper function to generate assessment questions
function generateAssessmentQuestions() {
  return [
    // Easy questions (Level 1-2)
    {
      topic: 'Python Basics',
      difficulty: 'easy',
      question: 'What is a variable in programming?',
      options: [
        'A container that stores data values',
        'A type of loop',
        'A function that returns values',
        'A way to import modules'
      ],
      correctAnswer: 0
    },
    {
      topic: 'JavaScript',
      difficulty: 'easy',
      question: 'How do you declare a variable in JavaScript using modern syntax?',
      options: ['let x = 5', 'variable x = 5', 'x := 5', 'var x := 5'],
      correctAnswer: 0
    },
    
    // Medium questions (Level 3)
    {
      topic: 'Python Basics',
      difficulty: 'medium',
      question: 'What will print(type([])) output?',
      options: ['<class "list">', '<class "dict">', '<class "tuple">', '<class "array">'],
      correctAnswer: 0
    },
    {
      topic: 'JavaScript',
      difficulty: 'medium',
      question: 'What is the purpose of a closure in JavaScript?',
      options: [
        'To preserve variable scope in nested functions',
        'To close database connections',
        'To end program execution',
        'To create loops'
      ],
      correctAnswer: 0
    },
    
    // Hard questions (Level 4-5)
    {
      topic: 'Python Basics',
      difficulty: 'hard',
      question: 'What is a decorator in Python used for?',
      options: [
        'To modify or enhance functions without changing their code',
        'To add comments to code',
        'To create visual designs',
        'To format strings'
      ],
      correctAnswer: 0
    },
    {
      topic: 'JavaScript',
      difficulty: 'hard',
      question: 'What is event delegation in JavaScript?',
      options: [
        'Using a parent element to handle events for child elements',
        'Delaying event execution',
        'Preventing default browser behavior',
        'Creating custom events'
      ],
      correctAnswer: 0
    },
    {
      topic: 'Programming Concepts',
      difficulty: 'hard',
      question: 'What is the time complexity of binary search?',
      options: ['O(log n)', 'O(n)', 'O(n²)', 'O(1)'],
      correctAnswer: 0
    },
    {
      topic: 'Data Structures',
      difficulty: 'hard',
      question: 'Which data structure uses LIFO (Last In First Out)?',
      options: ['Stack', 'Queue', 'Array', 'Linked List'],
      correctAnswer: 0
    }
  ];
}

// POST /api/assessment/start - Start initial assessment
router.post('/start', async (req, res) => {
  try {
    const { studentId, subjects } = req.body;
    
    console.log('📝 Starting initial assessment for:', studentId);
    console.log('📚 Selected subjects:', subjects);
    
    // Check if student already has assessment
    const assessments = await readRange('InitialAssessment!A2:G'); // ✅ Extended to column G
    const existingAssessment = assessments.find(row => row[0] === studentId);
    
    if (existingAssessment && existingAssessment[5] === 'true') {
      return res.json({
        ok: false,
        error: 'Assessment already completed',
        currentLevel: parseInt(existingAssessment[3])
      });
    }
    
    // Generate assessment questions based on selected subjects
    const assessmentQuestions = generateSubjectBasedQuestions(subjects || ['python', 'javascript']);
    
    console.log(`✅ Generated ${assessmentQuestions.length} assessment questions for subjects: ${subjects?.join(', ')}`);
    
    res.json({
      ok: true,
      questions: assessmentQuestions,
      message: 'Complete this assessment to determine your starting level'
    });
    
  } catch (err) {
    console.error('❌ Error starting assessment:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/assessment/submit - Submit assessment and set initial level
router.post('/submit', async (req, res) => {
  try {
    const { studentId, answers, questions, subjects } = req.body;
    
    console.log('📊 Processing assessment for:', studentId);
    console.log('📚 Subjects:', subjects);
    
    // Calculate score
    let correctCount = 0;
    const topicScores = {};
    
    questions.forEach((question, index) => {
      const topic = question.topic || 'General';
      if (!topicScores[topic]) {
        topicScores[topic] = { correct: 0, total: 0 };
      }
      
      topicScores[topic].total++;
      
      if (answers[index] === question.correctAnswer) {
        correctCount++;
        topicScores[topic].correct++;
      }
    });
    
    const totalScore = Math.round((correctCount / questions.length) * 100);
    const initialLevel = calculateInitialLevel(totalScore);
    const today = new Date().toISOString().split('T')[0];
    
    console.log(`📈 Assessment Score: ${totalScore}% → Level ${initialLevel}`);
    
    // Save assessment results with subjects
    await appendRow('InitialAssessment', [
      studentId,
      today,
      totalScore,
      initialLevel,
      JSON.stringify(topicScores),
      'true',
      JSON.stringify(subjects || []) // ✅ Save selected subjects
    ]);
    
    // Initialize gamification with initial level
    const gamificationData = await readRange('Gamification!A2:I');
    const existingIndex = gamificationData.findIndex(row => row[0] === studentId);
    
    const initialXP = initialLevel * 100; // Start with 100 XP per level
    const performanceHistory = [{
      date: today,
      score: totalScore,
      topic: 'Initial Assessment',
      level: initialLevel
    }];
    
    if (existingIndex === -1) {
      await appendRow('Gamification', [
        studentId,
        initialXP,
        initialLevel,
        initialLevel, // initialLevel
        today,        // lastLevelChange
        today,        // lastActivityDate
        0,            // currentStreak
        JSON.stringify([`Level ${initialLevel} Student`]),
        JSON.stringify(performanceHistory)
      ]);
      console.log('✅ Created new gamification profile');
    } else {
      await updateRow('Gamification', existingIndex + 2, [
        studentId,
        initialXP,
        initialLevel,
        initialLevel,
        today,
        today,
        0,
        JSON.stringify([`Level ${initialLevel} Student`]),
        JSON.stringify(performanceHistory)
      ]);
      console.log('✅ Updated existing gamification profile');
    }
    
    console.log(`✅ Student initialized at Level ${initialLevel}`);
    
    res.json({
      ok: true,
      assessment: {
        totalScore,
        correctCount,
        totalQuestions: questions.length,
        initialLevel,
        levelName: LEVEL_DEFINITIONS[initialLevel].name,
        description: LEVEL_DEFINITIONS[initialLevel].description,
        topicScores,
        subjects // ✅ Return subjects
      }
    });
    
  } catch (err) {
    console.error('❌ Error submitting assessment:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /api/assessment/check/:studentId - Check if student needs assessment
router.get('/check/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const assessments = await readRange('InitialAssessment!A2:F');
    const hasAssessment = assessments.find(
      row => row[0] === studentId && row[5] === 'true'
    );
    
    res.json({
      ok: true,
      needsAssessment: !hasAssessment,
      completedDate: hasAssessment ? hasAssessment[1] : null,
      level: hasAssessment ? parseInt(hasAssessment[3]) : null
    });
    
  } catch (err) {
    console.error('❌ Error checking assessment:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ✅ NEW: Generate questions based on selected subjects
function generateSubjectBasedQuestions(subjects) {
  const questionBank = {
    'python': [
      {
        topic: 'Python Basics',
        difficulty: 'easy',
        question: 'What is a variable in Python?',
        options: ['A container for data', 'A function', 'A loop', 'A class'],
        correctAnswer: 0
      },
      {
        topic: 'Python Basics',
        difficulty: 'medium',
        question: 'What will print(type([])) output?',
        options: ['<class "list">', '<class "dict">', '<class "tuple">', '<class "set">'],
        correctAnswer: 0
      },
      {
        topic: 'Python Advanced',
        difficulty: 'hard',
        question: 'What is a decorator in Python?',
        options: ['Modifies functions', 'A class', 'A variable', 'A module'],
        correctAnswer: 0
      }
    ],
    'javascript': [
      {
        topic: 'JavaScript',
        difficulty: 'easy',
        question: 'How do you declare a variable in JavaScript?',
        options: ['let x = 5', 'variable x', 'x := 5', 'declare x'],
        correctAnswer: 0
      },
      {
        topic: 'JavaScript',
        difficulty: 'medium',
        question: 'What is a closure?',
        options: ['Function preserving scope', 'A loop', 'An object', 'An array'],
        correctAnswer: 0
      },
      {
        topic: 'JavaScript',
        difficulty: 'hard',
        question: 'What is event delegation?',
        options: ['Parent handling child events', 'A promise', 'A callback', 'Async function'],
        correctAnswer: 0
      }
    ],
    'data-structures': [
      {
        topic: 'Data Structures',
        difficulty: 'easy',
        question: 'Which data structure uses LIFO?',
        options: ['Stack', 'Queue', 'Array', 'List'],
        correctAnswer: 0
      },
      {
        topic: 'Data Structures',
        difficulty: 'medium',
        question: 'What is the time complexity of binary search?',
        options: ['O(log n)', 'O(n)', 'O(n²)', 'O(1)'],
        correctAnswer: 0
      }
    ],
    'algorithms': [
      {
        topic: 'Algorithms',
        difficulty: 'medium',
        question: 'What is the best sorting algorithm for small datasets?',
        options: ['Insertion Sort', 'Quick Sort', 'Merge Sort', 'Heap Sort'],
        correctAnswer: 0
      }
    ]
  };

  let selectedQuestions = [];
  
  // Get 2-3 questions per selected subject
  subjects.forEach(subject => {
    const questions = questionBank[subject] || [];
    selectedQuestions = [...selectedQuestions, ...questions];
  });

  // If no specific questions found, use general questions
  if (selectedQuestions.length === 0) {
    selectedQuestions = [
      ...questionBank['python'],
      ...questionBank['javascript']
    ];
  }

  // Shuffle and return up to 8 questions
  return selectedQuestions
    .sort(() => Math.random() - 0.5)
    .slice(0, 8);
}

module.exports = router;