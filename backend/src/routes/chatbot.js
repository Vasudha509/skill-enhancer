const express = require('express')
const router = express.Router()
const axios = require('axios')
require('dotenv').config()

// Check if API key exists
if (!process.env.GEMINI_API_KEY) {
  console.error('❌ GEMINI_API_KEY not found in environment variables')
}

// Helper function to call Gemini API
async function callGeminiAPI(prompt) {
  const apiKey = process.env.GEMINI_API_KEY
  
  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`,
    {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 500
      }
    },
    {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000
    }
  )
  
  return response.data.candidates[0].content.parts[0].text
}

// POST /api/chatbot/ask - Chat with AI tutor
router.post('/ask', async (req, res) => {
  try {
    const { studentId, question } = req.body

    console.log('🤖 Chatbot request received')
    console.log('📝 Student ID:', studentId)
    console.log('❓ Question:', question)

    if (!question || !question.trim()) {
      return res.status(400).json({
        ok: false,
        error: 'Question is required'
      })
    }

    if (!process.env.GEMINI_API_KEY) {
      console.error('❌ GEMINI_API_KEY not configured')
      return res.status(500).json({
        ok: false,
        error: 'AI service not configured',
        answer: 'Sorry, the AI service is not available right now. Please try again later.'
      })
    }

    // Create educational context prompt
    const prompt = `You are an expert AI tutor helping students learn programming and computer science.
    
Student's question: ${question}

Provide a clear, concise, and helpful answer that:
1. Directly answers their question
2. Uses simple language and examples
3. Encourages learning and understanding
4. Is encouraging and supportive
5. Includes practical tips if relevant

Keep your response under 200 words.`

    console.log('🔄 Calling Gemini API...')

    // Call Gemini API
    const answer = await callGeminiAPI(prompt)

    console.log('✅ AI response generated successfully')
    console.log('📤 Response length:', answer.length)

    res.json({
      ok: true,
      answer: answer.trim(),
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ Error in chatbot:', error)
    console.error('❌ Error details:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    })

    // Send a friendly error response
    res.status(500).json({
      ok: false,
      error: 'Failed to generate response',
      answer: 'I apologize, but I encountered an error. Please try asking your question in a different way, or try again in a moment.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
})

// POST /api/chatbot/conversation - Multi-turn conversation
router.post('/conversation', async (req, res) => {
  try {
    const { studentId, messages } = req.body

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Messages array is required'
      })
    }

    console.log(`💬 Conversation request from: ${studentId}`)
    console.log(`📝 Message count: ${messages.length}`)

    // Build conversation history
    const conversationHistory = messages
      .map(msg => `${msg.sender === 'user' ? 'Student' : 'Tutor'}: ${msg.text}`)
      .join('\n')

    const prompt = `You are an expert AI tutor. Continue this conversation naturally:

${conversationHistory}

Tutor:`

    const answer = await callGeminiAPI(prompt)

    console.log('✅ Conversation response generated')

    res.json({
      ok: true,
      answer: answer.trim(),
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ Error in conversation:', error)
    res.status(500).json({
      ok: false,
      error: 'Failed to continue conversation',
      answer: 'I apologize for the interruption. Could you please repeat your last question?',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
})

// GET /api/chatbot/quick-tips/:topic - Get quick learning tips
router.get('/quick-tips/:topic', async (req, res) => {
  try {
    const { topic } = req.params

    console.log(`💡 Quick tips requested for: ${topic}`)

    const prompt = `Provide 5 quick, practical tips for learning ${topic}. 
    
Each tip should be:
- One sentence long
- Actionable
- Beginner-friendly

Format as a numbered list.`

    const tips = await callGeminiAPI(prompt)

    console.log('✅ Quick tips generated')

    res.json({
      ok: true,
      topic,
      tips: tips.trim().split('\n').filter(t => t.trim()),
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ Error generating tips:', error)
    res.status(500).json({
      ok: false,
      error: 'Failed to generate tips',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
})

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'chatbot',
    model: 'gemini-2.0-flash-exp',
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString()
  })
})

module.exports = router