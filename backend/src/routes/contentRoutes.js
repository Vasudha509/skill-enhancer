const express = require('express');
const router = express.Router();
const ContentRecommendation = require('../models/ContentRecommendation');
const LearningPath = require('../models/LearningPath');
const { getGeminiResponse } = require('../services/gemini');

// GET /api/content/recommendations/:studentId
router.get('/recommendations/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const paths = await LearningPath.find({ studentId }).lean();

    if (!paths.length) {
      return res.json({ ok: true, recommendations: [], message: 'Start a learning path to get personalized recommendations' });
    }

    const recs = await ContentRecommendation.find({ studentId }).sort({ createdAt: -1 }).lean();
    res.json({
      ok: true,
      recommendations: recs.map((r) => ({
        recommendationId: r.recommendationId, topic: r.topic,
        contentType: r.contentType, title: r.title, url: r.url,
        description: r.description, estimatedTime: r.estimatedTime,
        bookmarked: r.bookmarked, completed: r.completed,
      })),
    });
  } catch (err) {
    console.error('Error fetching recommendations:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/content/generate-recommendations
router.post('/generate-recommendations', async (req, res) => {
  try {
    const { studentId, topic, difficulty, limit = 5 } = req.body;
    if (!studentId || !topic) return res.status(400).json({ ok: false, error: 'studentId and topic are required' });

    const prompt = `Generate ${limit} high-quality learning resource recommendations for: ${topic} at ${difficulty || 'intermediate'} level.
Return as JSON array (no markdown):
[{"contentType":"youtube|article|course|documentation","title":"...","description":"...","url":"https://...","estimatedTime":"..."}]`;

    let recs;
    try {
      const response = await getGeminiResponse(prompt);
      recs = JSON.parse(response.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {
      recs = getFallbackRecommendations(topic, difficulty, limit);
    }

    const saved = await ContentRecommendation.insertMany(
      recs.map((r) => ({
        recommendationId: `rec_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        studentId, topic, contentType: r.contentType, title: r.title,
        url: r.url || '#', description: r.description || '', estimatedTime: r.estimatedTime || '',
      }))
    );

    res.json({ ok: true, recommendations: recs, message: `Generated ${recs.length} recommendations for ${topic}` });
  } catch (err) {
    console.error('Error generating recommendations:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/content/bookmark
router.post('/bookmark', async (req, res) => {
  try {
    const { studentId, contentId } = req.body;
    if (!studentId || !contentId) return res.status(400).json({ ok: false, error: 'studentId and contentId are required' });

    const rec = await ContentRecommendation.findOne({ recommendationId: contentId, studentId });
    if (!rec) return res.status(404).json({ ok: false, error: 'Content not found' });

    rec.bookmarked = !rec.bookmarked;
    await rec.save();

    res.json({ ok: true, bookmarked: rec.bookmarked, message: rec.bookmarked ? 'Content bookmarked' : 'Bookmark removed' });
  } catch (err) {
    console.error('Error bookmarking:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/content/bookmarks/:studentId
router.get('/bookmarks/:studentId', async (req, res) => {
  try {
    const bookmarks = await ContentRecommendation.find({ studentId: req.params.studentId, bookmarked: true }).lean();
    res.json({ ok: true, bookmarks });
  } catch (err) {
    console.error('Error fetching bookmarks:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// PUT /api/content/bookmark/complete
router.put('/bookmark/complete', async (req, res) => {
  try {
    const { studentId, contentId } = req.body;
    const rec = await ContentRecommendation.findOne({ recommendationId: contentId, studentId });
    if (!rec) return res.status(404).json({ ok: false, error: 'Bookmark not found' });

    rec.completed = true;
    await rec.save();

    res.json({ ok: true, message: 'Content marked as completed' });
  } catch (err) {
    console.error('Error marking content complete:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/content/search/youtube
router.get('/search/youtube', async (req, res) => {
  try {
    const { query, limit = 5 } = req.query;
    if (!query) return res.status(400).json({ ok: false, error: 'query is required' });

    const prompt = `Recommend ${limit} popular YouTube tutorials for: "${query}". Return JSON array:
[{"title":"...","channel":"...","description":"...","estimatedDuration":"...","difficulty":"beginner|intermediate|advanced"}]`;

    let videos;
    try {
      const response = await getGeminiResponse(prompt);
      videos = JSON.parse(response.trim().replace(/```json\n?|```\n?/g, ''));
    } catch (_) {
      videos = getFallbackVideos(query, limit);
    }

    res.json({ ok: true, videos });
  } catch (err) {
    console.error('Error searching YouTube:', err);
    res.json({ ok: true, videos: getFallbackVideos(req.query.query, 5) });
  }
});

// GET /api/content/trending
router.get('/trending', async (req, res) => {
  try {
    const topicAgg = await ContentRecommendation.aggregate([
      { $group: { _id: '$topic', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    res.json({
      ok: true,
      trending: topicAgg.map(({ _id, count }) => ({ topic: _id, count, trending: count > 5 })),
    });
  } catch (err) {
    console.error('Error fetching trending topics:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/content/library
router.get('/library', async (req, res) => {
  res.json({ ok: true, content: [] });
});

// POST /api/content/library/add
router.post('/library/add', async (req, res) => {
  res.json({ ok: true, message: 'Content noted (library managed via recommendations)' });
});

// -- FALLBACK HELPERS -------------------------------------------------------
function getFallbackRecommendations(topic, difficulty, limit) {
  const level = difficulty || 'intermediate';
  const resources = [
    { contentType: 'documentation', title: `${topic} Official Documentation`, description: `Official docs and reference for ${topic}. Best place to learn the fundamentals.`, url: `https://www.google.com/search?q=${encodeURIComponent(topic + ' official documentation')}`, estimatedTime: '30 min' },
    { contentType: 'youtube', title: `${topic} Crash Course for ${level}`, description: `A comprehensive video tutorial covering ${topic} concepts at ${level} level.`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(topic + ' tutorial ' + level)}`, estimatedTime: '45 min' },
    { contentType: 'article', title: `${topic} - Complete Guide`, description: `In-depth article covering core ${topic} concepts with examples.`, url: `https://www.google.com/search?q=${encodeURIComponent(topic + ' complete guide tutorial')}`, estimatedTime: '20 min' },
    { contentType: 'course', title: `Learn ${topic} - FreeCodeCamp`, description: `Free interactive course on ${topic} with hands-on exercises.`, url: `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(topic)}`, estimatedTime: '2 hours' },
    { contentType: 'article', title: `${topic} Best Practices`, description: `Industry best practices and common patterns in ${topic}.`, url: `https://www.google.com/search?q=${encodeURIComponent(topic + ' best practices ' + level)}`, estimatedTime: '15 min' },
    { contentType: 'youtube', title: `${topic} Project Tutorial`, description: `Build a real project using ${topic} to solidify your understanding.`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(topic + ' project tutorial')}`, estimatedTime: '1 hour' },
  ];
  return resources.slice(0, Math.min(limit || 5, resources.length));
}

function getFallbackVideos(query, limit) {
  const q = query || 'programming';
  const count = Math.min(limit || 5, 5);
  const results = [];
  const templates = [
    { suffix: 'crash course', channel: 'Traversy Media', difficulty: 'beginner' },
    { suffix: 'tutorial for beginners', channel: 'freeCodeCamp', difficulty: 'beginner' },
    { suffix: 'full course', channel: 'Programming with Mosh', difficulty: 'intermediate' },
    { suffix: 'advanced tutorial', channel: 'Fireship', difficulty: 'intermediate' },
    { suffix: 'project tutorial', channel: 'Web Dev Simplified', difficulty: 'advanced' },
  ];
  for (let i = 0; i < count; i++) {
    const t = templates[i] || templates[0];
    results.push({
      title: `${q} ${t.suffix}`,
      channel: t.channel,
      description: `Learn ${q} with this comprehensive ${t.suffix}.`,
      estimatedDuration: `${30 + i * 15} minutes`,
      difficulty: t.difficulty,
    });
  }
  return results;
}

module.exports = router;
