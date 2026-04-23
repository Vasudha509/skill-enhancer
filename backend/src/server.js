const express = require('express');
const http = require('http');
const cors = require('cors');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const authMiddleware = require('./middleware/authMiddleware');
const adminAuthMiddleware = require('./middleware/adminAuthMiddleware');
const { initSocket } = require('./socket');

// Load environment variables first
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();
const server = http.createServer(app);

// ─── Rate Limiting ────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50, // Stricter limit on auth endpoints
  message: { ok: false, error: 'Too many login attempts, please try again later.' },
});

app.use(globalLimiter);

// ─── Core Middleware ──────────────────────────────────────────
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    const allowed = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map(u => u.trim());
    // Also allow common Vite dev ports
    allowed.push('http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175');
    if (allowed.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// ─── Telemetry Middleware (AI Transformation) ─────────────────
const telemetryMiddleware = require('./middleware/telemetry');
app.use(telemetryMiddleware);

// ─── Routes ───────────────────────────────────────────────────
const studentRoutes          = require('./routes/registeredStudentRoutes');
const quizRoutes             = require('./routes/quizRoutes');
const gamificationRoutes     = require('./routes/gamificationRoutes');
const learningPathRoutes     = require('./routes/learningPathRoutes');
const learningRoutes         = require('./routes/learningRoutes');
const analyticsRoutes        = require('./routes/analyticsRoutes');
const studyGroupRoutes       = require('./routes/studyGroupRoutes');
const quizTemplateRoutes     = require('./routes/quizTemplateRoutes');
const leaderboardRoutes      = require('./routes/leaderboard');
const chatbotRoutes          = require('./routes/chatbot');
const reviewRoutes           = require('./routes/reviewRoutes');
const assessmentRoutes       = require('./routes/assessmentRoutes');
const certificateRoutes      = require('./routes/certificateRoutes');
const contentRoutes          = require('./routes/contentRoutes');
const spacedRepetitionRoutes = require('./routes/spacedRepetitionRoutes');
const telemetryRoutes        = require('./routes/telemetryRoutes');
const adminAuthRoutes        = require('./routes/adminAuthRoutes');
const adminQuizRoutes        = require('./routes/adminQuizRoutes');
const adminStudentRoutes     = require('./routes/adminStudentRoutes');
const adminActivityLogRoutes = require('./routes/adminActivityLogRoutes');
const liveQuizRoutes         = require('./routes/liveQuizRoutes');

// Quiz Scheduler Service
const { startQuizScheduler } = require('./services/quizScheduler');

// Auth routes (public — no token required)
app.use('/api/auth',    authLimiter, studentRoutes);

// Protected routes — JWT required for all of these
app.use('/api/students',           authMiddleware, studentRoutes);
app.use('/api/quiz',               authMiddleware, quizRoutes);
app.use('/api/gamification',       authMiddleware, gamificationRoutes);
app.use('/api/learning-path',      authMiddleware, learningPathRoutes);
app.use('/api/learning',           authMiddleware, learningRoutes);
app.use('/api/analytics',          authMiddleware, analyticsRoutes);
app.use('/api/performance-analytics', authMiddleware, analyticsRoutes);
app.use('/api/study-groups',       authMiddleware, studyGroupRoutes);
app.use('/api/quiz-templates',     authMiddleware, quizTemplateRoutes);
app.use('/api/leaderboard',        authMiddleware, leaderboardRoutes);
app.use('/api/chatbot',            authMiddleware, chatbotRoutes);
app.use('/api/reviews',            authMiddleware, reviewRoutes);
app.use('/api/assessment',         authMiddleware, assessmentRoutes);
app.use('/api/certificates',       authMiddleware, certificateRoutes);
app.use('/api/content',            authMiddleware, contentRoutes);
app.use('/api/spaced-repetition',  authMiddleware, spacedRepetitionRoutes);
app.use('/api/telemetry',          authMiddleware, telemetryRoutes);

// Admin routes — admin JWT required
app.use('/api/admin/auth',         authLimiter, adminAuthRoutes);
app.use('/api/admin/quizzes',      adminAuthMiddleware, adminQuizRoutes);
app.use('/api/admin/students',     adminAuthMiddleware, adminStudentRoutes);
app.use('/api/admin/activity-logs', adminAuthMiddleware, adminActivityLogRoutes);

// Student live-quiz routes — student JWT required
app.use('/api/live-quizzes',       authMiddleware, liveQuizRoutes);

// ─── Health Check ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Server is running',
    database: 'MongoDB',
    timestamp: new Date().toISOString(),
  });
});

// ─── 404 Handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ ok: false, error: `Route ${req.method} ${req.path} not found` });
});

// ─── Global Error Handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err.message);
  res.status(err.status || 500).json({
    ok: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// ─── Start Server ─────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
const io = initSocket(server);
app.locals.io = io;

server.listen(PORT, () => {
  console.log('=================================');
  console.log(`✅ Server    : http://localhost:${PORT}`);
  console.log(`✅ Database  : MongoDB`);
  console.log(`✅ CORS for  : ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
  console.log('=================================');

  // Start the quiz scheduler (auto-activate/close quizzes)
  startQuizScheduler();
});

module.exports = app;