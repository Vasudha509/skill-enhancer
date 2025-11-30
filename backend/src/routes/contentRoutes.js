const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');

// Get personalized recommendations for student
router.get('/recommendations/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📚 Fetching recommendations for:', studentId);
    
    // Get student's learning topics
    const learningPaths = await readRange('LearningPaths!A2:F');
    const studentPaths = learningPaths.filter(row => row[1] === studentId);
    
    if (studentPaths.length === 0) {
      return res.json({
        ok: true,
        recommendations: [],
        message: 'Start a learning path to get personalized recommendations'
      });
    }
    
    // Get existing recommendations
    const recommendations = await readRange('ContentRecommendations!A2:H');
    const studentRecs = recommendations
      .filter(row => row[1] === studentId)
      .map(row => ({
        recommendationId: row[0],
        topic: row[2],
        contentType: row[3],
        title: row[4],
        url: row[5],
        thumbnail: row[6],
        dateRecommended: row[7]
      }));
    
    res.json({
      ok: true,
      recommendations: studentRecs
    });
  } catch (err) {
    console.error('❌ Error fetching recommendations:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Generate AI-powered content recommendations
router.post('/generate-recommendations', async (req, res) => {
  try {
    const { studentId, topic, difficulty, limit = 5 } = req.body;
    
    if (!studentId || !topic) {
      return res.status(400).json({
        ok: false,
        error: 'studentId and topic are required'
      });
    }
    
    console.log(`🤖 Generating AI recommendations for ${topic}`);
    
    const prompt = `Generate ${limit} high-quality learning resource recommendations for the topic: ${topic} at ${difficulty || 'intermediate'} level.

Include a mix of:
- YouTube video tutorials
- Blog articles/tutorials
- Online courses
- Documentation

Return as JSON array:
[
  {
    "contentType": "youtube|article|course|documentation",
    "title": "Resource title",
    "description": "Brief description of what this teaches",
    "url": "https://example.com",
    "estimatedTime": "30 mins"
  }
]

Focus on popular, well-reviewed, and free resources when possible.`;

    const response = await getGeminiResponse(prompt);
    
    let recommendations;
    try {
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      recommendations = JSON.parse(cleaned);
    } catch (err) {
      console.error('Failed to parse AI response:', err);
      return res.status(500).json({
        ok: false,
        error: 'Failed to generate recommendations'
      });
    }
    
    // Save recommendations to sheet
    const today = new Date().toISOString().split('T')[0];
    
    for (const rec of recommendations) {
      const recommendationId = `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      await appendRow('ContentRecommendations', [
        recommendationId,
        studentId,
        topic,
        rec.contentType,
        rec.title,
        rec.url,
        rec.thumbnail || '',
        today
      ]);
    }
    
    console.log(`✅ Generated ${recommendations.length} recommendations`);
    
    res.json({
      ok: true,
      recommendations,
      message: `Generated ${recommendations.length} recommendations for ${topic}`
    });
  } catch (err) {
    console.error('❌ Error generating recommendations:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get content library
router.get('/library', async (req, res) => {
  try {
    const { topic, contentType, difficulty } = req.query;
    
    console.log('📚 Fetching content library');
    
    const library = await readRange('ContentLibrary!A2:G');
    
    let filteredContent = library.map(row => ({
      contentId: row[0],
      topic: row[1],
      contentType: row[2],
      title: row[3],
      url: row[4],
      description: row[5],
      difficulty: row[6]
    }));
    
    // Apply filters
    if (topic) {
      filteredContent = filteredContent.filter(c => 
        c.topic.toLowerCase().includes(topic.toLowerCase())
      );
    }
    
    if (contentType) {
      filteredContent = filteredContent.filter(c => c.contentType === contentType);
    }
    
    if (difficulty) {
      filteredContent = filteredContent.filter(c => c.difficulty === difficulty);
    }
    
    res.json({
      ok: true,
      content: filteredContent
    });
  } catch (err) {
    console.error('❌ Error fetching content library:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Add content to library
router.post('/library/add', async (req, res) => {
  try {
    const { topic, contentType, title, url, description, difficulty } = req.body;
    
    if (!topic || !contentType || !title || !url) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields'
      });
    }
    
    const contentId = `cnt_${Date.now()}`;
    
    await appendRow('ContentLibrary', [
      contentId,
      topic,
      contentType,
      title,
      url,
      description || '',
      difficulty || 'intermediate'
    ]);
    
    res.json({
      ok: true,
      contentId,
      message: 'Content added to library'
    });
  } catch (err) {
    console.error('❌ Error adding content:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Bookmark content
router.post('/bookmark', async (req, res) => {
  try {
    const { studentId, contentId } = req.body;
    
    if (!studentId || !contentId) {
      return res.status(400).json({
        ok: false,
        error: 'studentId and contentId are required'
      });
    }
    
    // Check if already bookmarked
    const bookmarks = await readRange('BookmarkedContent!A2:E');
    const existing = bookmarks.find(row => 
      row[1] === studentId && row[2] === contentId
    );
    
    if (existing) {
      return res.status(400).json({
        ok: false,
        error: 'Content already bookmarked'
      });
    }
    
    const bookmarkId = `bkm_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    
    await appendRow('BookmarkedContent', [
      bookmarkId,
      studentId,
      contentId,
      today,
      'saved'
    ]);
    
    res.json({
      ok: true,
      bookmarkId,
      message: 'Content bookmarked successfully'
    });
  } catch (err) {
    console.error('❌ Error bookmarking content:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get student's bookmarks
router.get('/bookmarks/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const bookmarks = await readRange('BookmarkedContent!A2:E');
    const library = await readRange('ContentLibrary!A2:G');
    
    const studentBookmarks = bookmarks
      .filter(row => row[1] === studentId)
      .map(bookmarkRow => {
        const content = library.find(c => c[0] === bookmarkRow[2]);
        
        if (!content) return null;
        
        return {
          bookmarkId: bookmarkRow[0],
          contentId: content[0],
          topic: content[1],
          contentType: content[2],
          title: content[3],
          url: content[4],
          description: content[5],
          difficulty: content[6],
          bookmarkedDate: bookmarkRow[3],
          status: bookmarkRow[4]
        };
      })
      .filter(b => b !== null);
    
    res.json({
      ok: true,
      bookmarks: studentBookmarks
    });
  } catch (err) {
    console.error('❌ Error fetching bookmarks:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Mark content as completed
router.put('/bookmark/complete', async (req, res) => {
  try {
    const { studentId, contentId } = req.body;
    
    const bookmarks = await readRange('BookmarkedContent!A2:E');
    const bookmarkIndex = bookmarks.findIndex(row => 
      row[1] === studentId && row[2] === contentId
    );
    
    if (bookmarkIndex === -1) {
      return res.status(404).json({
        ok: false,
        error: 'Bookmark not found'
      });
    }
    
    const bookmark = bookmarks[bookmarkIndex];
    
    await updateRow('BookmarkedContent', bookmarkIndex + 2, [
      bookmark[0],
      bookmark[1],
      bookmark[2],
      bookmark[3],
      'completed'
    ]);
    
    // Award XP for completing content
    await axios.post('http://localhost:3001/api/gamification/award-xp', {
      studentId,
      xpAmount: 20,
      reason: 'Completed learning resource',
      category: 'learning'
    });
    
    res.json({
      ok: true,
      message: 'Content marked as completed'
    });
  } catch (err) {
    console.error('❌ Error marking content complete:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Search YouTube videos (using AI to generate recommendations)
router.get('/search/youtube', async (req, res) => {
  try {
    const { query, limit = 5 } = req.query;
    
    if (!query) {
      return res.status(400).json({
        ok: false,
        error: 'query is required'
      });
    }
    
    console.log(`🔍 Searching YouTube for: ${query}`);
    
    const prompt = `Recommend ${limit} popular YouTube video tutorials for: "${query}"

Return as JSON array with real, popular YouTube videos:
[
  {
    "title": "Video title",
    "channel": "Channel name",
    "description": "What this video teaches",
    "estimatedDuration": "15 mins",
    "difficulty": "beginner|intermediate|advanced"
  }
]

Focus on well-known educational channels like freeCodeCamp, Traversy Media, Corey Schafer, etc.`;

    const response = await getGeminiResponse(prompt);
    
    let videos;
    try {
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      videos = JSON.parse(cleaned);
    } catch (err) {
      console.error('Failed to parse AI response:', err);
      return res.status(500).json({
        ok: false,
        error: 'Failed to search videos'
      });
    }
    
    res.json({
      ok: true,
      videos
    });
  } catch (err) {
    console.error('❌ Error searching YouTube:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get trending topics
router.get('/trending', async (req, res) => {
  try {
    console.log('📈 Fetching trending topics');
    
    const recommendations = await readRange('ContentRecommendations!A2:H');
    
    // Count topics
    const topicCounts = {};
    recommendations.forEach(row => {
      const topic = row[2];
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;
    });
    
    // Sort by count
    const trending = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([topic, count]) => ({
        topic,
        count,
        trending: count > 5
      }));
    
    res.json({
      ok: true,
      trending
    });
  } catch (err) {
    console.error('❌ Error fetching trending topics:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;