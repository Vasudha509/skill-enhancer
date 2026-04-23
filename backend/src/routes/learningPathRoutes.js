const express = require('express');
const router = express.Router();
const LearningPath = require('../models/LearningPath');
const { getGeminiResponse } = require('../services/gemini');

// GET /api/learning-paths/path/:pathId
router.get('/path/:pathId', async (req, res) => {
  try {
    const path = await LearningPath.findOne({ pathId: req.params.pathId }).lean();
    if (!path) return res.status(404).json({ ok: false, error: 'Learning path not found' });

    const progress = path.topics.length > 0
      ? Math.round((path.completedTopics.length / path.topics.length) * 100) : 0;

    const topicDetails = path.topics.map((name) => ({
      name,
      description: `Learn about ${name}`,
      difficulty: 'beginner',
      estimatedHours: '2-3',
      completed: path.completedTopics.includes(name),
      resources: [],
    }));

    res.json({
      ok: true,
      path: {
        pathId: path.pathId, studentId: path.studentId, goal: path.goal,
        currentLevel: path.currentLevel, difficulty: path.currentLevel,
        topics: topicDetails, progress,
        completedCount: path.completedTopics.length,
        totalCount: path.topics.length,
        createdAt: path.createdAt,
      },
    });
  } catch (err) {
    console.error('âŒ Error fetching path by ID:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/learning-paths/:studentId
router.get('/:studentId', async (req, res) => {
  try {
    const path = await LearningPath.findOne({ studentId: req.params.studentId }).lean();
    if (!path) return res.json({ ok: true, hasPath: false, message: 'No learning path found. Please create one.' });

    const progress = path.topics.length > 0
      ? Math.round((path.completedTopics.length / path.topics.length) * 100) : 0;

    res.json({
      ok: true, hasPath: true,
      path: {
        pathId: path.pathId, goal: path.goal, currentLevel: path.currentLevel,
        topics: path.topics.map((name) => ({ name, completed: path.completedTopics.includes(name) })),
        progress, completedCount: path.completedTopics.length, totalCount: path.topics.length,
      },
    });
  } catch (err) {
    console.error('âŒ Error fetching learning path:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/learning-paths/student/:studentId  (alias for dashboard)
router.get('/student/:studentId', async (req, res) => {
  try {
    const paths = await LearningPath.find({ studentId: req.params.studentId }).lean();
    res.json({
      ok: true,
      paths: paths.map((p) => {
        const progress = p.topics.length > 0
          ? Math.round((p.completedTopics.length / p.topics.length) * 100) : 0;
        return {
          id: p.pathId, goal: p.goal, currentLevel: p.currentLevel,
          progress, totalSteps: p.topics.length, completedSteps: p.completedTopics.length,
          status: progress === 100 ? 'completed' : 'active', createdAt: p.createdAt,
        };
      }),
    });
  } catch (err) {
    console.error('âŒ Error fetching student paths:', err);
    res.json({ ok: true, paths: [] });
  }
});

// POST /api/learning-paths/create
router.post('/create', async (req, res) => {
  try {
    const { studentId, goal, currentLevel, interests } = req.body;
    if (!studentId || !goal) return res.status(400).json({ ok: false, error: 'studentId and goal are required' });

    const prompt = `You are an expert education consultant. Create a personalized learning path.
Goal: ${goal}
Current Level: ${currentLevel || 'beginner'}
Interests: ${interests || 'general'}
Generate a learning path with 8-12 topics in logical order.
Return ONLY a valid JSON array of topic name strings, no markdown:
["Topic 1", "Topic 2", ...]`;

    let topics;
    try {
      const aiResponse = await getGeminiResponse(prompt);
      let cleaned = aiResponse.trim().replace(/```json\n?|```\n?/g, '');
      topics = JSON.parse(cleaned);
    } catch (_) {
      topics = ['Introduction and Basics', 'Core Concepts', 'Intermediate Topics', 'Advanced Features', 'Real-World Projects', 'Best Practices'];
    }

    const pathId = `path_${Date.now()}`;
    await LearningPath.create({ pathId, studentId, goal, currentLevel: currentLevel || 'beginner', topics, completedTopics: [] });

    res.json({ ok: true, pathId, topics, message: 'Learning path created successfully!' });
  } catch (err) {
    console.error('âŒ Error creating learning path:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/learning-paths/complete-topic
router.post('/complete-topic', async (req, res) => {
  try {
    const { studentId, pathId, topicName } = req.body;
    if (!pathId || !topicName) return res.status(400).json({ ok: false, error: 'pathId and topicName are required' });

    const path = await LearningPath.findOne({ pathId, studentId });
    if (!path) return res.status(404).json({ ok: false, error: 'Path not found' });

    if (!path.completedTopics.includes(topicName)) {
      path.completedTopics.push(topicName);
      path.progress = path.topics.length > 0
        ? Math.round((path.completedTopics.length / path.topics.length) * 100) : 0;
      await path.save();
    }

    res.json({ ok: true, progress: path.progress, completedCount: path.completedTopics.length, message: 'Topic completed successfully' });
  } catch (err) {
    console.error('âŒ Error completing topic:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
