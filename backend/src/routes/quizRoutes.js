const express = require('express');
const router = express.Router();
const { getGeminiResponse } = require('../services/gemini');
const { appendRow, readRange } = require('../services/googleSheets');

// ✅ COMPREHENSIVE FALLBACK QUESTIONS
const FALLBACK_QUESTIONS = {
  Python: [
    {
      question: "Which of the following is the correct way to print 'Hello, World!' in Python?",
      options: ["print('Hello, World!')", "echo('Hello, World!')", "console.log('Hello, World!')", "printf('Hello, World!')"],
      correctAnswer: 0,
      explanation: "In Python, the print() function is used to output text to the console.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "What is the correct file extension for Python files?",
      options: [".py", ".python", ".pt", ".pyt"],
      correctAnswer: 0,
      explanation: "Python files use the .py extension.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "Which keyword is used to create a function in Python?",
      options: ["def", "function", "func", "define"],
      correctAnswer: 0,
      explanation: "The 'def' keyword is used to define a function in Python.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "What data type is the object below?\nL = [1, 23, 'hello', 1]",
      options: ["List", "Dictionary", "Tuple", "Array"],
      correctAnswer: 0,
      explanation: "Square brackets [] define a list in Python. Lists can contain mixed data types.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "Which operator is used for exponentiation in Python?",
      options: ["**", "^", "exp()", "pow()"],
      correctAnswer: 0,
      explanation: "The ** operator is used for exponentiation (power) in Python. For example, 2**3 = 8",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "How do you create a variable with the string value 'Hello World'?",
      options: ["x = 'Hello World'", "x = string('Hello World')", "x := 'Hello World'", "var x = 'Hello World'"],
      correctAnswer: 0,
      explanation: "In Python, variables are created by assignment without declaring the type.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "Which method can be used to remove whitespace from the start and end of a string?",
      options: ["strip()", "trim()", "clean()", "remove()"],
      correctAnswer: 0,
      explanation: "The strip() method removes whitespace from both ends of a string.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "What is the output of: print(type([]))?",
      options: ["<class 'list'>", "<class 'array'>", "<class 'dict'>", "<class 'tuple'>"],
      correctAnswer: 0,
      explanation: "Empty square brackets [] create an empty list, so type([]) returns <class 'list'>",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "Which of these is NOT a valid Python data type?",
      options: ["real", "int", "float", "str"],
      correctAnswer: 0,
      explanation: "Python has int, float, and str as basic numeric types, but 'real' is not a Python data type.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "What does the len() function do?",
      options: ["Returns the length of an object", "Returns the type of an object", "Returns the value of an object", "Returns the memory address"],
      correctAnswer: 0,
      explanation: "The len() function returns the number of items in an object (string length, list size, etc.)",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "Which keyword is used to handle exceptions in Python?",
      options: ["try", "catch", "handle", "error"],
      correctAnswer: 0,
      explanation: "Python uses 'try' to wrap code that might raise an exception, paired with 'except' to handle it.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "What is the output of: print(3 + 2 * 2)?",
      options: ["7", "10", "8", "9"],
      correctAnswer: 0,
      explanation: "Following order of operations (PEMDAS), multiplication happens first: 2*2=4, then 3+4=7",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "Which of the following is used to create a comment in Python?",
      options: ["#", "//", "/*", "<!--"],
      correctAnswer: 0,
      explanation: "Python uses # for single-line comments and triple quotes for multi-line comments.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "What is the correct way to create a dictionary in Python?",
      options: ["{key: value}", "[key: value]", "(key: value)", "<key: value>"],
      correctAnswer: 0,
      explanation: "Dictionaries are created using curly braces {} with key:value pairs.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "Which loop is used when you don't know how many iterations are needed?",
      options: ["while", "for", "do-while", "repeat"],
      correctAnswer: 0,
      explanation: "A while loop continues as long as a condition is true, useful when iterations aren't predetermined.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "What does 'import math' do?",
      options: ["Imports the math module", "Creates a math variable", "Defines math functions", "Installs math package"],
      correctAnswer: 0,
      explanation: "The 'import' statement brings external modules/libraries into your program for use.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "What is the output of: bool(0)?",
      options: ["False", "True", "0", "None"],
      correctAnswer: 0,
      explanation: "In Python, 0 is considered False when converted to boolean. Any non-zero number is True.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "Which method is used to add an element at the end of a list?",
      options: ["append()", "add()", "push()", "insert()"],
      correctAnswer: 0,
      explanation: "The append() method adds an element to the end of a list.",
      topic: "Python",
      difficulty: "medium"
    },
    {
      question: "What does '==' operator do?",
      options: ["Compares two values", "Assigns a value", "Adds two values", "Multiplies two values"],
      correctAnswer: 0,
      explanation: "The == operator checks if two values are equal (comparison), while = is for assignment.",
      topic: "Python",
      difficulty: "easy"
    },
    {
      question: "What is a lambda function?",
      options: ["An anonymous function", "A named function", "A class method", "A built-in function"],
      correctAnswer: 0,
      explanation: "Lambda functions are small anonymous functions defined with the lambda keyword.",
      topic: "Python",
      difficulty: "hard"
    }
  ],
  JavaScript: [
    {
      question: "Which symbol is used for single line comments in JavaScript?",
      options: ["//", "#", "/*", "<!--"],
      correctAnswer: 0,
      explanation: "// is used for single-line comments in JavaScript.",
      topic: "JavaScript",
      difficulty: "easy"
    },
    {
      question: "Which method is used to parse a string to an integer?",
      options: ["parseInt()", "parseInteger()", "toInt()", "convertInt()"],
      correctAnswer: 0,
      explanation: "parseInt() converts a string to an integer in JavaScript.",
      topic: "JavaScript",
      difficulty: "medium"
    },
    {
      question: "What does 'let' keyword do?",
      options: ["Declares a block-scoped variable", "Declares a global variable", "Declares a constant", "Declares a function"],
      correctAnswer: 0,
      explanation: "The 'let' keyword declares a block-scoped variable that can be reassigned.",
      topic: "JavaScript",
      difficulty: "medium"
    },
    {
      question: "Which of these is NOT a JavaScript data type?",
      options: ["character", "string", "number", "boolean"],
      correctAnswer: 0,
      explanation: "JavaScript doesn't have a 'character' type. Single characters are just strings of length 1.",
      topic: "JavaScript",
      difficulty: "medium"
    },
    {
      question: "What is the output of: typeof []?",
      options: ["object", "array", "list", "collection"],
      correctAnswer: 0,
      explanation: "In JavaScript, arrays are technically objects, so typeof [] returns 'object'.",
      topic: "JavaScript",
      difficulty: "medium"
    },
    {
      question: "Which method adds an element to the end of an array?",
      options: ["push()", "append()", "add()", "insert()"],
      correctAnswer: 0,
      explanation: "The push() method adds one or more elements to the end of an array.",
      topic: "JavaScript",
      difficulty: "easy"
    },
    {
      question: "What does '===' operator do?",
      options: ["Strict equality (type and value)", "Assignment", "Loose equality", "Comparison"],
      correctAnswer: 0,
      explanation: "The === operator checks for strict equality, comparing both type and value.",
      topic: "JavaScript",
      difficulty: "medium"
    },
    {
      question: "Which keyword is used to define a constant?",
      options: ["const", "let", "var", "final"],
      correctAnswer: 0,
      explanation: "The 'const' keyword declares a constant that cannot be reassigned.",
      topic: "JavaScript",
      difficulty: "easy"
    },
    {
      question: "What is the correct way to create a function?",
      options: ["function myFunc() {}", "def myFunc() {}", "func myFunc() {}", "create myFunc() {}"],
      correctAnswer: 0,
      explanation: "Functions in JavaScript are declared using the 'function' keyword.",
      topic: "JavaScript",
      difficulty: "easy"
    },
    {
      question: "What is a closure in JavaScript?",
      options: ["Function with access to outer scope", "Ending a function", "Type of loop", "Method to close files"],
      correctAnswer: 0,
      explanation: "A closure is a function that has access to variables in its outer (enclosing) scope.",
      topic: "JavaScript",
      difficulty: "hard"
    }
  ],
  React: [
    {
      question: "What is React?",
      options: ["A JavaScript library for building UIs", "A database", "A server framework", "A CSS framework"],
      correctAnswer: 0,
      explanation: "React is a JavaScript library developed by Facebook for building user interfaces.",
      topic: "React",
      difficulty: "easy"
    },
    {
      question: "What is JSX?",
      options: ["JavaScript XML", "Java Syntax Extension", "JavaScript Extension", "JSON XML"],
      correctAnswer: 0,
      explanation: "JSX stands for JavaScript XML, allowing us to write HTML-like code in JavaScript.",
      topic: "React",
      difficulty: "medium"
    },
    {
      question: "Which method is used to update state in React?",
      options: ["setState()", "updateState()", "changeState()", "modifyState()"],
      correctAnswer: 0,
      explanation: "setState() is used to update component state in class components.",
      topic: "React",
      difficulty: "medium"
    },
    {
      question: "What are React Hooks?",
      options: ["Functions to use state and lifecycle in functional components", "Class methods", "External libraries", "CSS modules"],
      correctAnswer: 0,
      explanation: "Hooks like useState and useEffect let you use state and lifecycle features in functional components.",
      topic: "React",
      difficulty: "medium"
    },
    {
      question: "What is the purpose of useEffect?",
      options: ["Handle side effects", "Update state", "Create components", "Style components"],
      correctAnswer: 0,
      explanation: "useEffect is used to perform side effects like data fetching, subscriptions, or DOM manipulation.",
      topic: "React",
      difficulty: "medium"
    }
  ]
};

// Helper function to get fallback questions
function getFallbackQuestions(topic, difficulty, count) {
  const topicQuestions = FALLBACK_QUESTIONS[topic] || FALLBACK_QUESTIONS['Python'];
  
  // Filter by difficulty if possible
  let filtered = topicQuestions.filter(q => 
    !difficulty || q.difficulty === difficulty || difficulty === 'medium'
  );
  
  if (filtered.length === 0) {
    filtered = topicQuestions;
  }
  
  // Shuffle and repeat if needed
  const shuffled = [...filtered].sort(() => 0.5 - Math.random());
  const result = [];
  
  while (result.length < count) {
    result.push(...shuffled);
  }
  
  return result.slice(0, count);
}

// POST /api/quiz/generate-batch - Generate multiple quiz questions
router.post('/generate-batch', async (req, res) => {
  try {
    const { topic, difficulty, count = 50, studentLevel = 3 } = req.body;

    console.log('🎯 Generating quiz batch:');
    console.log(`   Topic: ${topic}`);
    console.log(`   Difficulty: ${difficulty}`);
    console.log(`   Count: ${count}`);
    console.log(`   Student Level: ${studentLevel}`);

    // Validate inputs
    if (!topic || !difficulty) {
      return res.status(400).json({
        ok: false,
        error: 'Topic and difficulty are required'
      });
    }

    let questions = [];
    let usingFallback = false;

    try {
      // ✅ TRY AI GENERATION FIRST
      const prompt = `Generate exactly ${count} multiple-choice quiz questions about "${topic}" at ${difficulty} difficulty level.

IMPORTANT: Return ONLY valid JSON array, no markdown, no explanations.

Format:
[
  {
    "question": "Question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0,
    "explanation": "Brief explanation"
  }
]

Generate ${count} questions now:`;

      console.log('📤 Calling Gemini API...');
      const response = await getGeminiResponse(prompt);
      
      console.log('📥 Received response from Gemini');
      
      // Parse response
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      // Extract JSON
      const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        cleaned = jsonMatch[0];
      }
      
      const parsedQuestions = JSON.parse(cleaned);
      
      // Validate and format
      questions = parsedQuestions.map((q, index) => {
        if (!q.question || !q.options || q.correctAnswer === undefined) {
          throw new Error(`Question ${index + 1} invalid`);
        }
        
        return {
          question: q.question,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation || 'No explanation provided.',
          topic,
          difficulty
        };
      });
      
      console.log(`✅ Generated ${questions.length} AI questions`);

    } catch (aiError) {
      // ✅ FALLBACK TO PRE-MADE QUESTIONS
      console.log('⚠️ AI generation failed, using fallback questions');
      console.log('Error:', aiError.message);
      
      questions = getFallbackQuestions(topic, difficulty, count);
      usingFallback = true;
      
      console.log(`✅ Using ${questions.length} fallback questions`);
    }

    res.json({
      ok: true,
      questions,
      count: questions.length,
      usingFallback,
      message: usingFallback 
        ? `Using pre-made questions (API limit reached). ${questions.length} questions ready!`
        : `${questions.length} AI-generated questions ready!`
    });

  } catch (err) {
    console.error('❌ Error in generate-batch:', err);
    
    // ✅ EMERGENCY FALLBACK
    const emergencyQuestions = getFallbackQuestions('Python', 'medium', Math.min(req.body.count || 50, 20));
    
    res.json({
      ok: true,
      questions: emergencyQuestions,
      count: emergencyQuestions.length,
      usingFallback: true,
      warning: 'Using emergency fallback questions'
    });
  }
});

// POST /api/quiz/submit - Submit quiz answers
router.post('/submit', async (req, res) => {
  try {
    const { studentId, topic, questions, answers, difficulty } = req.body;

    console.log('📝 Quiz submission:');
    console.log(`   Student: ${studentId}`);
    console.log(`   Topic: ${topic}`);
    console.log(`   Questions: ${questions.length}`);

    // Calculate score
    let correctCount = 0;
    const results = questions.map((question, index) => {
      const isCorrect = answers[index] === question.correctAnswer;
      if (isCorrect) correctCount++;
      
      return {
        question: question.question,
        userAnswer: answers[index],
        correctAnswer: question.correctAnswer,
        isCorrect,
        explanation: question.explanation
      };
    });

    const score = Math.round((correctCount / questions.length) * 100);
    const today = new Date().toISOString().split('T')[0];

    console.log(`📊 Score: ${score}% (${correctCount}/${questions.length})`);

    // Save to QuizHistory
    await appendRow('QuizHistory', [
      `quiz_${Date.now()}`,
      studentId,
      topic,
      difficulty || 'medium',
      correctCount,
      questions.length,
      score,
      today,
      JSON.stringify(questions),
      JSON.stringify(answers)
    ]);

    console.log('✅ Quiz saved to history');

    // Update gamification level
    try {
      const axios = require('axios');
      const levelResponse = await axios.post(
        'http://localhost:3001/api/gamification/update-level',
        {
          studentId,
          score,
          topic
        }
      );
      console.log('✅ Level updated:', levelResponse.data.levelInfo);
    } catch (levelErr) {
      console.error('⚠️ Failed to update level:', levelErr.message);
      // Don't fail the whole request if level update fails
    }

    res.json({
      ok: true,
      score,
      correctCount,
      totalQuestions: questions.length,
      percentage: score,
      results,
      message: score >= 80 
        ? '🎉 Excellent work!' 
        : score >= 60 
        ? '👍 Good job!' 
        : '💪 Keep practicing!'
    });

  } catch (err) {
    console.error('❌ Error submitting quiz:', err);
    res.status(500).json({
      ok: false,
      error: err.message || 'Failed to submit quiz',
      details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

// POST /api/quiz/submit-session - Submit entire quiz session
router.post('/submit-session', async (req, res) => {
  try {
    const { 
      studentId, 
      topic, 
      totalAnswered, 
      totalCorrect, 
      finalScore, 
      difficulty,
      timeSpent,
      maxStreak,
      questionHistory 
    } = req.body;

    console.log('🛑 Quiz session ended:');
    console.log(`   Student: ${studentId}`);
    console.log(`   Topic: ${topic}`);
    console.log(`   Answered: ${totalAnswered}`);
    console.log(`   Correct: ${totalCorrect}`);
    console.log(`   Final Score: ${finalScore}%`);
    console.log(`   Time Spent: ${timeSpent} minutes`);
    console.log(`   Max Streak: ${maxStreak}`);

    const today = new Date().toISOString().split('T')[0];

    // Save session to QuizHistory with detailed info
    await appendRow('QuizHistory', [
      `session_${Date.now()}`,
      studentId,
      topic,
      difficulty || 'medium',
      totalCorrect,
      totalAnswered,
      finalScore,
      today,
      JSON.stringify({ 
        sessionType: 'completed',
        totalAnswered, 
        totalCorrect,
        timeSpent,
        maxStreak,
        questionCount: questionHistory?.length || 0
      }),
      JSON.stringify(questionHistory || [])
    ]);

    console.log('✅ Session saved to history');

    // Update gamification level
    let levelInfo = null;
    try {
      const axios = require('axios');
      const levelResponse = await axios.post(
        'http://localhost:3001/api/gamification/update-level',
        {
          studentId,
          score: finalScore,
          topic
        }
      );
      
      if (levelResponse.data.ok) {
        levelInfo = levelResponse.data.levelInfo;
        console.log('✅ Level updated:', levelInfo);
      }
    } catch (levelErr) {
      console.error('⚠️ Failed to update level:', levelErr.message);
    }

    res.json({
      ok: true,
      message: 'Quiz session saved successfully',
      finalScore,
      totalCorrect,
      totalAnswered,
      timeSpent,
      maxStreak,
      levelInfo
    });

  } catch (err) {
    console.error('❌ Error saving session:', err);
    res.status(500).json({
      ok: false,
      error: err.message || 'Failed to save quiz session'
    });
  }
});

// GET /api/quiz/history/:studentId - Get quiz history
router.get('/history/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    console.log('📚 Fetching quiz history for:', studentId);

    const quizData = await readRange('QuizHistory!A2:J');
    const studentQuizzes = quizData
      .filter(row => row[1] === studentId)
      .map(row => ({
        quizId: row[0],
        topic: row[2],
        difficulty: row[3],
        correctCount: parseInt(row[4]),
        totalQuestions: parseInt(row[5]),
        score: parseInt(row[6]),
        date: row[7]
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    console.log(`✅ Found ${studentQuizzes.length} quizzes`);

    res.json({
      ok: true,
      history: studentQuizzes,
      totalQuizzes: studentQuizzes.length
    });

  } catch (err) {
    console.error('❌ Error fetching quiz history:', err);
    res.status(500).json({
      ok: false,
      error: err.message || 'Failed to fetch quiz history'
    });
  }
});

module.exports = router;