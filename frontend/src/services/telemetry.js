/**
 * Frontend Telemetry Service — AI Transformation
 * 
 * Collects user interaction events and sends them to the backend
 * for ML feature engineering. Uses batching and session tracking.
 * 
 * Usage:
 *   import telemetry from './telemetry'
 *   telemetry.track('quiz_started', { topic: 'Python', difficulty: 'medium' })
 */
import api from './api'
import { getAuthUser } from './authStorage'

// Generate unique session ID per browser tab
const SESSION_ID = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

// Event buffer for batching
let eventBuffer = []
let flushTimer = null
const FLUSH_INTERVAL = 10000 // 10 seconds
const MAX_BUFFER_SIZE = 30

/**
 * Get the current student ID from active auth storage
 */
function getStudentId() {
  const user = getAuthUser()
  return user?.studentId || user?._id || null
}

/**
 * Track an event
 * @param {string} eventType - Event type (e.g., 'quiz_started', 'page_viewed')
 * @param {Object} payload - Additional event data
 * @param {Object} options - Optional overrides { topic, score, duration }
 */
function track(eventType, payload = {}, options = {}) {
  const studentId = getStudentId()
  if (!studentId) return // Don't track unauthenticated users

  eventBuffer.push({
    eventType,
    payload,
    topic: options.topic || payload.topic || null,
    score: options.score || payload.score || null,
    duration: options.duration || payload.duration || null,
    timestamp: new Date().toISOString(),
  })

  // Auto-flush if buffer is full
  if (eventBuffer.length >= MAX_BUFFER_SIZE) {
    flush()
  }

  // Schedule flush if not already scheduled
  if (!flushTimer) {
    flushTimer = setTimeout(flush, FLUSH_INTERVAL)
  }
}

/**
 * Flush queued events to the backend
 */
async function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }

  if (eventBuffer.length === 0) return

  const studentId = getStudentId()
  if (!studentId) {
    eventBuffer = []
    return
  }

  const events = [...eventBuffer]
  eventBuffer = []

  try {
    await api.post('/api/telemetry/track', {
      studentId,
      sessionId: SESSION_ID,
      events,
    })
  } catch {
    // Silent fail — telemetry should never disrupt user experience
    // Re-add events to buffer for retry (up to max)
    if (eventBuffer.length + events.length <= MAX_BUFFER_SIZE * 2) {
      eventBuffer = [...events, ...eventBuffer]
    }
  }
}

/**
 * Track page view
 */
function trackPageView(pageName) {
  track('page_viewed', { page: pageName, url: window.location.pathname })
}

/**
 * Track quiz events
 */
function trackQuizStart(topic, difficulty) {
  track('quiz_started', { topic, difficulty }, { topic })
}

function trackQuizComplete(topic, score, timeSpent) {
  track('quiz_completed', { topic, score, timeSpent }, { topic, score, duration: timeSpent })
}

function trackQuestionAnswer(topic, isCorrect, timeSpent) {
  track('question_answered', { topic, isCorrect, timeSpent }, { topic })
}

/**
 * Fetch ML-powered data
 */
async function getProfile(studentId) {
  const res = await api.get(`/api/telemetry/profile/${studentId}`)
  return res.data
}

async function getForecast(studentId, horizon = 5) {
  const res = await api.get(`/api/telemetry/forecast/${studentId}?horizon=${horizon}`)
  return res.data
}

async function getWeakTopics(studentId) {
  const res = await api.get(`/api/telemetry/weak-topics/${studentId}`)
  return res.data
}

async function getTopicHealth(studentId) {
  const res = await api.get(`/api/telemetry/topic-health/${studentId}`)
  return res.data
}

async function getConceptMastery(studentId, topic = null) {
  const url = topic
    ? `/api/telemetry/concept-mastery/${studentId}?topic=${encodeURIComponent(topic)}`
    : `/api/telemetry/concept-mastery/${studentId}`
  const res = await api.get(url)
  return res.data
}

// Flush on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    flush()
  })
  // Also flush on visibility change (tab hidden)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flush()
    }
  })
}

const telemetry = {
  track,
  flush,
  trackPageView,
  trackQuizStart,
  trackQuizComplete,
  trackQuestionAnswer,
  getProfile,
  getForecast,
  getWeakTopics,
  getTopicHealth,
  getConceptMastery,
  SESSION_ID,
}

export default telemetry
