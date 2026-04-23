const express = require('express')
const router = express.Router()
const { getGeminiResponse } = require('../services/gemini')
const ChatMessage = require('../models/ChatMessage')
const ConceptMastery = require('../models/ConceptMastery')
const StudentProfile = require('../models/StudentProfile')
const QuizHistory = require('../models/QuizHistory')

// POST /api/chatbot/ask
router.post('/ask', async (req, res) => {
  try {
    const { studentId, question } = req.body

    if (!question || !question.trim()) {
      return res.status(400).json({ ok: false, error: 'Question is required' })
    }

    // ─── AI Enhancement: Build student knowledge context ─────
    let studentContext = ''
    if (studentId) {
      try {
        const [profile, weakConcepts, recentQuizzes] = await Promise.all([
          StudentProfile.findOne({ studentId }).lean().catch(() => null),
          ConceptMastery.find({ studentId, pMastered: { $lt: 0.5 } })
            .sort({ pMastered: 1 }).limit(5).lean().catch(() => []),
          QuizHistory.find({ studentId }).sort({ date: -1 }).limit(3).lean().catch(() => []),
        ])

        const parts = []
        if (profile?.persona) parts.push(`Learning persona: ${profile.persona}`)
        if (profile?.engagementState) parts.push(`Engagement: ${profile.engagementState}`)
        if (weakConcepts.length > 0) {
          const weak = weakConcepts.map(c => `${c.concept} (${Math.round(c.pMastered * 100)}%)`).join(', ')
          parts.push(`Struggling with: ${weak}`)
        }
        if (recentQuizzes.length > 0) {
          const avgScore = Math.round(recentQuizzes.reduce((s, q) => s + (q.score || 0), 0) / recentQuizzes.length)
          const topics = [...new Set(recentQuizzes.map(q => q.topic))].join(', ')
          parts.push(`Recent avg score: ${avgScore}% in ${topics}`)
        }
        if (parts.length > 0) {
          studentContext = `\n\nSTUDENT PROFILE (use this to personalize your response):\n${parts.join('\n')}\nAdapt your explanation to this student's level and focus areas.`
        }
      } catch (ctxErr) {
        // Non-blocking: chatbot works fine without context
      }
    }

    const prompt = `You are an expert AI tutor helping students learn programming and computer science.

Student's question: ${question}${studentContext}

Provide a clear, concise, and helpful answer that:
1. Directly answers their question
2. Uses simple language and examples
3. Is encouraging and supportive
4. Keeps the response under 200 words.`

    let answer
    try {
      answer = await getGeminiResponse(prompt)
    } catch {
      answer = getFallbackAnswer(question)
    }

    // Save to chat history if studentId provided
    if (studentId) {
      await ChatMessage.create({ studentId, sender: 'ai', message: question.trim().substring(0, 2000) }).catch(() => {})
      await ChatMessage.create({ studentId, sender: 'ai', message: answer.trim().substring(0, 2000) }).catch(() => {})
    }

    res.json({ ok: true, answer: answer.trim(), timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Error in chatbot:', error.message)
    res.json({
      ok: true,
      answer: 'I\'m having a brief connection issue. Please try again in a moment, or check out the quiz section to practice your skills!',
      timestamp: new Date().toISOString(),
    })
  }
})

// POST /api/chatbot/conversation
router.post('/conversation', async (req, res) => {
  try {
    const { studentId, messages } = req.body

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ ok: false, error: 'Messages array is required' })
    }

    const conversationHistory = messages
      .map(msg => `${msg.sender === 'user' ? 'Student' : 'Tutor'}: ${msg.text}`)
      .join('\n')

    const prompt = `You are an expert AI tutor. Continue this educational conversation:\n\n${conversationHistory}\n\nTutor:`

    let answer
    try {
      answer = await getGeminiResponse(prompt)
    } catch {
      const lastMsg = messages[messages.length - 1]?.text || ''
      answer = getFallbackAnswer(lastMsg)
    }

    res.json({ ok: true, answer: answer.trim(), timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Error in conversation:', error.message)
    res.json({
      ok: true,
      answer: 'I\'m experiencing a brief hiccup. Could you please repeat your last question?',
      timestamp: new Date().toISOString(),
    })
  }
})

// GET /api/chatbot/quick-tips/:topic
router.get('/quick-tips/:topic', async (req, res) => {
  try {
    const { topic } = req.params

    const prompt = `Provide 5 quick, practical, one-sentence tips for learning ${topic}. Format as a numbered list.`

    let tipsList
    try {
      const tips = await getGeminiResponse(prompt)
      tipsList = tips.trim().split('\n').filter(t => t.trim())
    } catch {
      tipsList = getFallbackTips(topic)
    }

    res.json({
      ok: true, topic,
      tips: tipsList,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Error generating tips:', error.message)
    res.json({ ok: true, topic: req.params.topic, tips: getFallbackTips(req.params.topic) })
  }
})

// GET /api/chatbot/history/:studentId
router.get('/history/:studentId', async (req, res) => {
  try {
    const msgs = await ChatMessage.find({ studentId: req.params.studentId })
      .sort({ createdAt: 1 }).limit(100).lean()
    res.json({ ok: true, messages: msgs })
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Internal server error' })
  }
})

// GET /api/chatbot/health
router.get('/health', (req, res) => {
  res.json({ ok: true, service: 'chatbot', geminiConfigured: !!process.env.GEMINI_API_KEY })
})

// -- FALLBACK HELPERS -------------------------------------------------------
function getFallbackAnswer(question) {
  const q = (question || '').toLowerCase()
  if (q.includes('python')) return 'Python is a versatile programming language known for its clean syntax. Start with variables, data types, and control flow. Practice on sites like HackerRank or LeetCode. Try taking a Python quiz in the Quiz section to test your knowledge!'
  if (q.includes('javascript') || q.includes('js')) return 'JavaScript powers the web! It runs in browsers and on servers (Node.js). Key concepts: variables (let/const), functions, DOM manipulation, and async/await. Practice in the Quiz section!'
  if (q.includes('react')) return 'React is a popular UI library by Meta. Core concepts: components, JSX, state (useState), effects (useEffect), and props. Start by building small components and composing them together.'
  if (q.includes('html') || q.includes('css')) return 'HTML provides structure and CSS provides styling for web pages. Learn semantic HTML tags, CSS flexbox/grid for layouts, and responsive design with media queries.'
  if (q.includes('sql') || q.includes('database')) return 'SQL is the standard language for relational databases. Key commands: SELECT, INSERT, UPDATE, DELETE. Learn JOINs, GROUP BY, and indexing for better performance.'
  if (q.includes('data structure')) return 'Key data structures: Arrays, Linked Lists, Stacks, Queues, Trees, Graphs, Hash Tables. Understanding when to use each one is crucial for writing efficient code.'
  if (q.includes('algorithm')) return 'Start with sorting (bubble, merge, quick) and searching (binary search). Learn Big O notation to analyze time/space complexity. Practice with easy problems on LeetCode.'
  return 'Great question! While I\'m briefly offline, here are some tips: 1) Break problems into smaller parts, 2) Practice coding daily, 3) Read documentation, 4) Try the Quiz section to test your knowledge. I\'ll be back with a detailed answer shortly!'
}

function getFallbackTips(topic) {
  const t = (topic || '').toLowerCase()
  const genericTips = [
    `1. Start with the fundamentals of ${topic} before moving to advanced concepts.`,
    `2. Practice ${topic} daily, even if just for 15-20 minutes.`,
    `3. Build small projects to apply your ${topic} knowledge practically.`,
    `4. Join online communities and forums to discuss ${topic} with peers.`,
    `5. Take quizzes regularly to identify your weak areas in ${topic}.`,
  ]
  if (t.includes('python')) return [
    '1. Use Python\'s interactive REPL to experiment with code quickly.',
    '2. Master list comprehensions - they make your code more Pythonic.',
    '3. Learn to use virtual environments (venv) for each project.',
    '4. Practice with built-in data structures: lists, dicts, sets, tuples.',
    '5. Read the official Python docs - they\'re some of the best out there.',
  ]
  if (t.includes('javascript') || t.includes('js')) return [
    '1. Understand var vs let vs const and when to use each.',
    '2. Master array methods: map, filter, reduce, forEach.',
    '3. Learn promises and async/await for handling asynchronous code.',
    '4. Practice DOM manipulation before jumping into frameworks.',
    '5. Use browser DevTools (F12) to debug and experiment.',
  ]
  if (t.includes('react')) return [
    '1. Understand component lifecycle and the useState/useEffect hooks.',
    '2. Think in components - break your UI into small, reusable pieces.',
    '3. Learn React DevTools browser extension for debugging.',
    '4. Practice props drilling, then learn Context API for state management.',
    '5. Build a project from scratch rather than just following tutorials.',
  ]
  return genericTips
}

module.exports = router
