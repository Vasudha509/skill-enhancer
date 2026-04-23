/**
 * Telemetry Middleware — AI Transformation Phase 1
 * 
 * Express middleware that automatically logs API interactions to EventLog.
 * Captures request metadata for ML feature engineering.
 */

const EventLog = require('../models/EventLog');
const jwt = require('jsonwebtoken');

/**
 * Middleware that logs completed API requests to EventLog
 * Runs AFTER the response is sent (non-blocking).
 */
function telemetryMiddleware(req, res, next) {
  const start = Date.now();

  // Hook into response finish event
  res.on('finish', () => {
    // Only log authenticated requests (we need a studentId)
    const studentId = extractStudentId(req);
    if (!studentId) return;

    // Skip health checks and static assets
    if (req.path === '/health' || req.path.startsWith('/static')) return;

    const duration = Date.now() - start;
    const eventType = mapRouteToEventType(req.method, req.path);
    if (!eventType) return;

    // Fire and forget — don't await, don't block
    EventLog.create({
      studentId,
      sessionId: req.headers['x-session-id'] || null,
      eventType,
      payload: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        userAgent: req.headers['user-agent'],
      },
      topic: extractTopic(req),
      score: extractScore(req, res),
      duration,
    }).catch(err => {
      // Silent fail — telemetry should never break the app
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Telemetry log failed:', err.message);
      }
    });
  });

  next();
}

/**
 * Map API routes to event types
 */
function mapRouteToEventType(method, path) {
  const normalizedPath = normalizePath(path);

  const routeMap = [
    { pattern: /(^|\/)(quiz\/)?submit-session$/, method: 'POST', event: 'quiz.completed' },
    { pattern: /(^|\/)(quiz\/)?submit$/, method: 'POST', event: 'quiz.question.answered' },
    { pattern: /(^|\/)(quiz\/)?generate-batch$/, method: 'POST', event: 'quiz.started' },
    { pattern: /(^|\/)(chatbot\/)?ask$/, method: 'POST', event: 'chatbot.query' },
    { pattern: /(^|\/)(spaced-repetition\/)?complete$/, method: 'POST', event: 'review.completed' },
    { pattern: /(^|\/)spaced-repetition(\/|$)/, method: 'GET', event: 'review.started' },
    { pattern: /(^|\/)(learning-path\/)?create$/, method: 'POST', event: 'path.created' },
    { pattern: /(^|\/)(learning-path\/)?complete-topic$/, method: 'POST', event: 'path.topic.completed' },
    { pattern: /(^|\/)(learning\/)?generate$/, method: 'POST', event: 'learning.topic.started' },
    { pattern: /(^|\/)(content\/)?bookmark\/complete$/, method: 'PUT', event: 'content.completed' },
    { pattern: /(^|\/)(content\/)?bookmark$/, method: 'POST', event: 'content.bookmarked' },
    { pattern: /(^|\/)content(\/|$)/, method: 'GET', event: 'content.viewed' },
    { pattern: /(^|\/)(analytics|leaderboard|progress-reports|certificates|gamification|dashboard)(\/|$)/, method: 'GET', event: 'page.viewed' },
  ];

  for (const route of routeMap) {
    if (route.pattern.test(normalizedPath) && (route.method === method || route.method === '*')) {
      return route.event;
    }
  }

  return null; // Don't log unmapped routes
}

function normalizePath(path) {
  if (!path) return '';
  return String(path).toLowerCase().split('?')[0];
}

function extractStudentId(req) {
  const directStudentId = req.user?.studentId || req.body?.studentId || req.params?.studentId;
  if (directStudentId) {
    return String(directStudentId).trim();
  }

  // Fallback for cases where req.user isn't available in finish callback.
  const authHeader = req.headers?.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length);
  try {
    const decoded = jwt.decode(token);
    const studentId = decoded?.studentId || decoded?.id || decoded?._id;
    return studentId ? String(studentId).trim() : null;
  } catch (err) {
    return null;
  }
}

/**
 * Extract topic from request
 */
function extractTopic(req) {
  return req.body?.topic || req.query?.topic || req.params?.topic || null;
}

/**
 * Extract score from response (best-effort, non-blocking)
 */
function extractScore(req, res) {
  // Score is usually set in the response body for quiz submit
  // We capture it from the request body for quiz submissions
  if (req.body?.score !== undefined) return req.body.score;
  return null;
}

module.exports = telemetryMiddleware;
