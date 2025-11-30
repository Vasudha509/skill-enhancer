const express = require('express');
const router = express.Router();
const { getGeminiResponse } = require('../services/gemini');
const { appendRow, readRange } = require('../services/googleSheets');
const { getStudentXP } = require('../services/gamificationService');
require('dotenv').config();

// Get chat history for student
router.get('/history/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const limit = parseInt(req.query.limit) || 50;
    
    console.log('💬 Fetching chat history for:', studentId);
    
    let chatHistory = [];
    try {
      const allChats = await readRange('ChatHistory!A2:F');
      chatHistory = allChats
        .filter(row => row[1] === studentId)
        .map(row => ({
          chatId: row[0],
          message: row[2],
          sender: row[3],
          timestamp: row[4],
          context: row[5]
        }))
        .slice(-limit); // Get last N messages
    } catch (err) {
      console.log('⚠️ ChatHistory sheet not found or empty');
    }
    
    res.json({
      ok: true,
      history: chatHistory
    });
  } catch (err) {
    console.error('❌ Error fetching chat history:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Send message to chatbot
router.post('/message', async (req, res) => {
  try {
    const { studentId, message, context } = req.body;
    
    if (!studentId || !message) {
      return res.status(400).json({ 
        ok: false, 
        error: 'studentId and message are required' 
      });
    }
    
    console.log('💬 Processing message from:', studentId);
    
    // Save student message
    const studentChatId = `chat_${Date.now()}_student`;
    const timestamp = new Date().toISOString();
    
    await appendRow('ChatHistory', [
      studentChatId,
      studentId,
      message,
      'student',
      timestamp,
      context || 'general'
    ]);
    
    // Get student's context for personalized responses
    let studentContext = '';
    try {
      const xpData = await getStudentXP(studentId);
      studentContext = `Student Level: ${xpData.level}, Rank: ${xpData.rank}, Total XP: ${xpData.totalXP}. `;
      
      // Get learning path if exists
      const learningPaths = await readRange('LearningPaths!A2:G');
      const studentPath = learningPaths.find(row => row[1] === studentId);
      if (studentPath) {
        studentContext += `Current learning goal: ${studentPath[2]}. `;
      }
    } catch (err) {
      console.log('⚠️ Could not fetch student context');
    }
    
    // Build AI prompt
    const prompt = buildChatbotPrompt(message, studentContext, context);
    
    // Get AI response
    const aiResponse = await getGeminiResponse(prompt);
    
    // Save AI response
    const aiChatId = `chat_${Date.now()}_ai`;
    await appendRow('ChatHistory', [
      aiChatId,
      studentId,
      aiResponse,
      'ai',
      new Date().toISOString(),
      context || 'general'
    ]);
    
    console.log('✅ AI response generated');
    
    res.json({
      ok: true,
      response: aiResponse,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('❌ Error processing message:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get suggested questions
router.get('/suggestions/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Get student's learning path to suggest relevant questions
    let suggestions = [
      "How can I improve my learning efficiency?",
      "What should I study next?",
      "Explain the last topic I learned",
      "Give me study tips for better retention",
      "How do I prepare for my next quiz?"
    ];
    
    try {
      const learningPaths = await readRange('LearningPaths!A2:G');
      const studentPath = learningPaths.find(row => row[1] === studentId);
      
      if (studentPath) {
        const goal = studentPath[2];
        suggestions.unshift(`How do I get started with ${goal}?`);
        suggestions.push(`What are the best resources for ${goal}?`);
      }
    } catch (err) {
      console.log('⚠️ Could not fetch learning path for suggestions');
    }
    
    res.json({
      ok: true,
      suggestions: suggestions.slice(0, 6)
    });
  } catch (err) {
    console.error('❌ Error getting suggestions:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Build chatbot prompt with context
function buildChatbotPrompt(userMessage, studentContext, messageContext) {
  let systemPrompt = `You are an AI learning assistant helping students with their studies. 
You are friendly, encouraging, and provide clear explanations.

${studentContext}

Guidelines:
- Keep responses concise (2-3 paragraphs max)
- Use simple language and examples
- Encourage the student
- If explaining code, use proper formatting
- If the student seems stuck, offer step-by-step guidance
- Relate answers to their current learning level

`;

  if (messageContext === 'code') {
    systemPrompt += `The student is asking about code. Provide:
1. A clear explanation
2. A simple example
3. Common mistakes to avoid
`;
  } else if (messageContext === 'quiz') {
    systemPrompt += `The student is preparing for a quiz. Help them:
1. Review key concepts
2. Suggest practice areas
3. Give confidence-building tips
`;
  } else if (messageContext === 'learning') {
    systemPrompt += `The student is learning a new topic. Provide:
1. A beginner-friendly explanation
2. Real-world applications
3. Next steps for deeper learning
`;
  }

  return `${systemPrompt}

Student's question: ${userMessage}

Provide a helpful, encouraging response:`;
}

module.exports = router;