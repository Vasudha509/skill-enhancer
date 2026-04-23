/**
 * Telemetry Routes — AI Transformation Phase 1
 * 
 * Provides endpoints for:
 *   - Client-side event submission (frontend telemetry)
 *   - Telemetry query endpoints for ML features
 *   - Student profile and forecasting endpoints
 */

const express = require('express');
const router = express.Router();
const EventLog = require('../models/EventLog');
const { profileStudent } = require('../services/studentProfiler');
const { forecastPerformance, forecastTopicPerformance } = require('../services/performanceForecaster');
const { detectWeakTopics, getTopicHealthMap } = require('../services/weakTopicDetector');
const { getStudentMastery, getWeakConcepts } = require('../services/conceptTracer');

// ─── POST /track — Submit frontend events ────────────────────
router.post('/track', async (req, res) => {
  try {
    const { studentId, sessionId, events } = req.body;
    if (!studentId || !events || !Array.isArray(events)) {
      return res.status(400).json({ error: 'studentId and events[] required' });
    }

    // Validate and insert events (max 50 per batch)
    const validEvents = events.slice(0, 50).map(e => ({
      studentId,
      sessionId: sessionId || null,
      eventType: e.eventType || 'page_viewed',
      payload: e.payload || {},
      topic: e.topic || null,
      score: e.score || null,
      duration: e.duration || null,
      timestamp: e.timestamp ? new Date(e.timestamp) : new Date(),
    }));

    await EventLog.insertMany(validEvents, { ordered: false });
    res.json({ tracked: validEvents.length });
  } catch (err) {
    console.error('Telemetry track error:', err.message);
    res.status(500).json({ error: 'Failed to track events' });
  }
});

// ─── GET /profile/:studentId — Student ML profile ───────────
router.get('/profile/:studentId', async (req, res) => {
  try {
    const profile = await profileStudent(req.params.studentId);
    res.json(profile);
  } catch (err) {
    console.error('Profile error:', err.message);
    res.status(500).json({ error: 'Failed to generate profile' });
  }
});

// ─── GET /forecast/:studentId — Performance forecast ──────────
router.get('/forecast/:studentId', async (req, res) => {
  try {
    const horizon = parseInt(req.query.horizon) || 5;
    const forecast = await forecastPerformance(req.params.studentId, horizon);
    res.json(forecast);
  } catch (err) {
    console.error('Forecast error:', err.message);
    res.status(500).json({ error: 'Failed to generate forecast' });
  }
});

// ─── GET /forecast-topics/:studentId — Per-topic forecasts ───
router.get('/forecast-topics/:studentId', async (req, res) => {
  try {
    const topicForecasts = await forecastTopicPerformance(req.params.studentId);
    res.json(topicForecasts);
  } catch (err) {
    console.error('Topic forecast error:', err.message);
    res.status(500).json({ error: 'Failed to generate topic forecasts' });
  }
});

// ─── GET /weak-topics/:studentId — Weak topic detection ──────
router.get('/weak-topics/:studentId', async (req, res) => {
  try {
    const weakTopics = await detectWeakTopics(req.params.studentId);
    res.json(weakTopics);
  } catch (err) {
    console.error('Weak topics error:', err.message);
    res.status(500).json({ error: 'Failed to detect weak topics' });
  }
});

// ─── GET /topic-health/:studentId — Topic health overview ────
router.get('/topic-health/:studentId', async (req, res) => {
  try {
    const healthMap = await getTopicHealthMap(req.params.studentId);
    res.json(healthMap);
  } catch (err) {
    console.error('Topic health error:', err.message);
    res.status(500).json({ error: 'Failed to generate topic health map' });
  }
});

// ─── GET /concept-mastery/:studentId — Concept-level mastery ──
router.get('/concept-mastery/:studentId', async (req, res) => {
  try {
    const { topic } = req.query;
    if (topic) {
      const mastery = await getStudentMastery(req.params.studentId, topic);
      return res.json(mastery);
    }
    // All topics weak concepts
    const weakConcepts = await getWeakConcepts(req.params.studentId);
    res.json(weakConcepts);
  } catch (err) {
    console.error('Concept mastery error:', err.message);
    res.status(500).json({ error: 'Failed to get concept mastery' });
  }
});

// ─── GET /events/:studentId — Recent events (for debugging) ──
router.get('/events/:studentId', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const events = await EventLog.find({ studentId: req.params.studentId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();
    res.json(events);
  } catch (err) {
    console.error('Events fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

module.exports = router;
