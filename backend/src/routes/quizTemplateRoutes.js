const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');

// Get all public quiz templates
router.get('/public', async (req, res) => {
  try {
    console.log('📋 Fetching public quiz templates');
    
    const templates = await readRange('QuizTemplates!A2:G');
    
    const publicTemplates = templates
      .filter(row => row[6] === 'true' || row[6] === true)
      .map(row => ({
        templateId: row[0],
        createdBy: row[1],
        templateName: row[2],
        topic: row[3],
        difficulty: row[4],
        questionCount: JSON.parse(row[5] || '[]').length,
        isPublic: row[6]
      }));
    
    res.json({
      ok: true,
      templates: publicTemplates
    });
  } catch (err) {
    console.error('❌ Error fetching quiz templates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get student's created templates
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📋 Fetching templates for:', studentId);
    
    const templates = await readRange('QuizTemplates!A2:G');
    
    const studentTemplates = templates
      .filter(row => row[1] === studentId)
      .map(row => ({
        templateId: row[0],
        templateName: row[2],
        topic: row[3],
        difficulty: row[4],
        questions: JSON.parse(row[5] || '[]'),
        isPublic: row[6]
      }));
    
    res.json({
      ok: true,
      templates: studentTemplates
    });
  } catch (err) {
    console.error('❌ Error fetching student templates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Create custom quiz template
router.post('/create', async (req, res) => {
  try {
    const { studentId, templateName, topic, difficulty, questions, isPublic } = req.body;
    
    if (!studentId || !templateName || !topic || !questions) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields'
      });
    }
    
    console.log('📋 Creating quiz template:', templateName);
    
    const templateId = `tmpl_${Date.now()}`;
    
    await appendRow('QuizTemplates', [
      templateId,
      studentId,
      templateName,
      topic,
      difficulty || 'intermediate',
      JSON.stringify(questions),
      isPublic ? 'true' : 'false'
    ]);
    
    console.log('✅ Quiz template created:', templateId);
    
    res.json({
      ok: true,
      templateId,
      message: 'Quiz template created successfully'
    });
  } catch (err) {
    console.error('❌ Error creating quiz template:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get questions from template
router.get('/:templateId/questions', async (req, res) => {
  try {
    const { templateId } = req.params;
    
    const templates = await readRange('QuizTemplates!A2:G');
    const template = templates.find(row => row[0] === templateId);
    
    if (!template) {
      return res.status(404).json({
        ok: false,
        error: 'Template not found'
      });
    }
    
    const questions = JSON.parse(template[5] || '[]');
    
    res.json({
      ok: true,
      questions,
      topic: template[3],
      difficulty: template[4]
    });
  } catch (err) {
    console.error('❌ Error fetching template questions:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Generate adaptive quiz (difficulty adjusts based on performance)
router.post('/generate-adaptive', async (req, res) => {
  try {
    const { studentId, topic, initialDifficulty } = req.body;
    
    if (!studentId || !topic) {
      return res.status(400).json({
        ok: false,
        error: 'studentId and topic are required'
      });
    }
    
    console.log(`🎯 Generating adaptive quiz for ${topic}`);
    
    // Get student's quiz history to determine current level
    const quizHistory = await readRange('QuizHistory!A2:H');
    const topicQuizzes = quizHistory.filter(row => 
      row[1] === studentId && row[2] === topic
    );
    
    // Calculate average performance
    let suggestedDifficulty = initialDifficulty || 'intermediate';
    
    if (topicQuizzes.length > 0) {
      const recentQuizzes = topicQuizzes.slice(-3);
      const avgScore = recentQuizzes.reduce((sum, quiz) => {
        const score = parseInt(quiz[4]) || 0;
        const total = JSON.parse(quiz[7] || '[]').length;
        return sum + (total > 0 ? (score / total) * 100 : 0);
      }, 0) / recentQuizzes.length;
      
      if (avgScore >= 85) {
        suggestedDifficulty = 'advanced';
      } else if (avgScore >= 60) {
        suggestedDifficulty = 'intermediate';
      } else {
        suggestedDifficulty = 'beginner';
      }
    }
    
    // Generate questions at appropriate difficulty
    const prompt = `Generate 5 multiple-choice questions about ${topic} at ${suggestedDifficulty} difficulty level.

Return as JSON array:
[
  {
    "question": "Question text",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0,
    "explanation": "Why this is correct",
    "difficulty": "${suggestedDifficulty}"
  }
]

Make questions progressively challenging within the difficulty level.`;

    const response = await getGeminiResponse(prompt);
    
    let questions;
    try {
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      questions = JSON.parse(cleaned);
    } catch (err) {
      console.error('Failed to parse AI response:', err);
      return res.status(500).json({
        ok: false,
        error: 'Failed to generate questions'
      });
    }
    
    res.json({
      ok: true,
      questions,
      difficulty: suggestedDifficulty,
      message: `Quiz adapted to ${suggestedDifficulty} level based on your performance`
    });
  } catch (err) {
    console.error('❌ Error generating adaptive quiz:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Generate timed challenge quiz
router.post('/generate-timed', async (req, res) => {
  try {
    const { topic, difficulty, timeLimit } = req.body;
    
    if (!topic) {
      return res.status(400).json({
        ok: false,
        error: 'topic is required'
      });
    }
    
    console.log(`⏱️ Generating timed quiz: ${topic}`);
    
    const questionCount = Math.min(10, Math.floor(timeLimit / 60) || 5);
    
    const prompt = `Generate ${questionCount} quick multiple-choice questions about ${topic} for a timed challenge.

Difficulty: ${difficulty || 'intermediate'}
Time limit: ${timeLimit || 300} seconds (${questionCount} questions)

Requirements:
- Questions should be answerable quickly
- Mix of easy and challenging questions
- Clear, unambiguous answers

Return as JSON array:
[
  {
    "question": "Question text",
    "options": ["A", "B", "C", "D"],
    "correctAnswer": 0,
    "timeEstimate": 30
  }
]`;

    const response = await getGeminiResponse(prompt);
    
    let questions;
    try {
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      questions = JSON.parse(cleaned);
    } catch (err) {
      console.error('Failed to parse AI response:', err);
      return res.status(500).json({
        ok: false,
        error: 'Failed to generate timed quiz'
      });
    }
    
    res.json({
      ok: true,
      questions,
      timeLimit: timeLimit || 300,
      totalQuestions: questions.length
    });
  } catch (err) {
    console.error('❌ Error generating timed quiz:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Delete quiz template
router.delete('/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const { studentId } = req.body;
    
    const templates = await readRange('QuizTemplates!A2:G');
    const templateIndex = templates.findIndex(row => 
      row[0] === templateId && row[1] === studentId
    );
    
    if (templateIndex === -1) {
      return res.status(404).json({
        ok: false,
        error: 'Template not found or unauthorized'
      });
    }
    
    // Mark as inactive instead of deleting
    const template = templates[templateIndex];
    await updateRow('QuizTemplates', templateIndex + 2, [
      template[0],
      template[1],
      template[2],
      template[3],
      template[4],
      template[5],
      'false' // set isPublic to false
    ]);
    
    res.json({
      ok: true,
      message: 'Template deleted successfully'
    });
  } catch (err) {
    console.error('❌ Error deleting template:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Search public templates
router.get('/search', async (req, res) => {
  try {
    const { query } = req.query;
    
    const templates = await readRange('QuizTemplates!A2:G');
    
    const searchResults = templates
      .filter(row => {
        const isPublic = row[6] === 'true' || row[6] === true;
        const matchesSearch = !query || 
          row[2].toLowerCase().includes(query.toLowerCase()) || // templateName
          row[3].toLowerCase().includes(query.toLowerCase());   // topic
        
        return isPublic && matchesSearch;
      })
      .map(row => ({
        templateId: row[0],
        createdBy: row[1],
        templateName: row[2],
        topic: row[3],
        difficulty: row[4],
        questionCount: JSON.parse(row[5] || '[]').length
      }));
    
    res.json({
      ok: true,
      templates: searchResults
    });
  } catch (err) {
    console.error('❌ Error searching templates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get template usage statistics
router.get('/:templateId/stats', async (req, res) => {
  try {
    const { templateId } = req.params;
    
    const quizHistory = await readRange('QuizHistory!A2:H');
    const templateQuizzes = quizHistory.filter(row => 
      row[0].includes(templateId) // Assuming quizId includes templateId
    );
    
    const totalAttempts = templateQuizzes.length;
    const uniqueUsers = new Set(templateQuizzes.map(row => row[1])).size;
    
    const avgScore = templateQuizzes.length > 0
      ? templateQuizzes.reduce((sum, quiz) => {
          const score = parseInt(quiz[4]) || 0;
          const total = JSON.parse(quiz[7] || '[]').length;
          return sum + (total > 0 ? (score / total) * 100 : 0);
        }, 0) / templateQuizzes.length
      : 0;
    
    res.json({
      ok: true,
      stats: {
        totalAttempts,
        uniqueUsers,
        averageScore: Math.round(avgScore)
      }
    });
  } catch (err) {
    console.error('❌ Error fetching template stats:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get all templates (public + user's templates)
router.get('/all', async (req, res) => {
  try {
    console.log('📋 Fetching all quiz templates');
    
    const templates = await readRange('QuizTemplates!A2:G');
    
    const allTemplates = templates.map(row => ({
      templateId: row[0],
      createdBy: row[1],
      name: row[2],
      topic: row[3],
      difficulty: row[4],
      questionCount: JSON.parse(row[5] || '[]').length,
      isPublic: row[6],
      description: row[2] // Use name as description if not separate
    }));
    
    res.json({
      ok: true,
      templates: allTemplates
    });
  } catch (err) {
    console.error('❌ Error fetching templates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get popular templates (most used)
router.get('/popular', async (req, res) => {
  try {
    const templates = await readRange('QuizTemplates!A2:G');
    
    const publicTemplates = templates
      .filter(row => row[6] === 'true' || row[6] === true)
      .map(row => ({
        templateId: row[0],
        createdBy: row[1],
        name: row[2],
        topic: row[3],
        difficulty: row[4],
        questionCount: JSON.parse(row[5] || '[]').length,
        usageCount: Math.floor(Math.random() * 100) // Mock for now
      }))
      .sort((a, b) => b.usageCount - a.usageCount)
      .slice(0, 6);
    
    res.json({
      ok: true,
      templates: publicTemplates
    });
  } catch (err) {
    console.error('❌ Error fetching popular templates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Use template (record usage and return template data)
router.post('/use', async (req, res) => {
  try {
    const { templateId, studentId } = req.body;
    
    const templates = await readRange('QuizTemplates!A2:G');
    const template = templates.find(row => row[0] === templateId);
    
    if (!template) {
      return res.status(404).json({ ok: false, error: 'Template not found' });
    }
    
    // Log usage (you can create a TemplateUsage sheet if needed)
    console.log(`✅ Student ${studentId} using template ${templateId}`);
    
    res.json({
      ok: true,
      template: {
        templateId: template[0],
        name: template[2],
        topic: template[3],
        difficulty: template[4],
        questions: JSON.parse(template[5] || '[]')
      }
    });
  } catch (err) {
    console.error('❌ Error using template:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;