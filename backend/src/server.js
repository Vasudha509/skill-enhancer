const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Import routes (using CORRECT file names)
const registeredStudentRoutes = require('./routes/registeredStudentRoutes');
const quizRoutes = require('./routes/quizRoutes');
const gamificationRoutes = require('./routes/gamificationRoutes');
const learningPathRoutes = require('./routes/learningPathRoutes');
const learningRoutes = require('./routes/learningRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const studyGroupRoutes = require('./routes/studyGroupRoutes');
const quizTemplateRoutes = require('./routes/quizTemplateRoutes');
const leaderboardRoutes = require('./routes/leaderboard');
const chatbotRoutes = require('./routes/chatbot');
const reviewRoutes = require('./routes/reviewRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes'); // ✅ ADD THIS
const certificateRoutes = require('./routes/certificateRoutes');
const contentRoutes = require('./routes/contentRoutes');
const spacedRepetitionRoutes = require('./routes/spacedRepetitionRoutes');

// ✅ Register routes with BOTH endpoints (for compatibility)
app.use('/api/auth', registeredStudentRoutes);
app.use('/api/registered-students', registeredStudentRoutes);
app.use('/api/students', registeredStudentRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/learning-path', learningPathRoutes);
app.use('/api/learning-paths', learningPathRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/study-groups', studyGroupRoutes);
app.use('/api/quiz-templates', quizTemplateRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/assessment', assessmentRoutes); // ✅ ADD THIS
app.use('/api/assessments', assessmentRoutes); // ✅ ADD THIS (alternative endpoint)
app.use('/api/certificates', certificateRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/content-recommendation', contentRoutes);
app.use('/api/spaced-repetition', spacedRepetitionRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// ✅ ADD: Test endpoint to verify dashboard routes
app.get('/api/test-dashboard', (req, res) => {
  res.json({ 
    message: 'Dashboard API endpoints',
    routes: [
      'GET /api/quiz/history/:studentId',
      'GET /api/gamification/student/:studentId',
      'GET /api/spaced-repetition/upcoming/:studentId',
      'GET /api/learning-path/student/:studentId'
    ]
  });
});

// 404 handler for undefined routes
app.use((req, res) => {
  console.log('❌ Route not found:', req.method, req.path);
  res.status(404).json({
    ok: false,
    error: `Route ${req.method} ${req.path} not found`
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err);
  res.status(500).json({
    ok: false,
    error: err.message || 'Internal server error'
  });
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log('=================================');
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`✅ CORS enabled for: http://localhost:5173`);
  console.log('=================================');
  console.log('📋 Dashboard API Routes:');
  console.log('   GET /api/quiz/history/:studentId');
  console.log('   GET /api/gamification/student/:studentId');
  console.log('   GET /api/spaced-repetition/upcoming/:studentId');
  console.log('   GET /api/learning-path/student/:studentId');
  console.log('=================================');
  console.log('📝 Auth Routes:');
  console.log('   POST /api/auth/register');
  console.log('   POST /api/auth/login');
  console.log('   POST /api/registered-students/register');
  console.log('   POST /api/registered-students/login');
  console.log('=================================');
  console.log('🎯 Quiz Routes:');
  console.log('   POST /api/quiz/generate-batch');
  console.log('   POST /api/quiz/submit-answer');
  console.log('   POST /api/quiz/save-session');
  console.log('   GET  /api/quiz/history/:studentId');
  console.log('=================================');
  console.log('🤖 Chatbot Routes:');
  console.log('   POST /api/chatbot/ask');
  console.log('   POST /api/chatbot/conversation');
  console.log('   GET  /api/chatbot/quick-tips/:topic');
  console.log('=================================');
  console.log('📊 Assessment Routes:'); // ✅ ADD THIS SECTION
  console.log('   POST /api/assessment/start');
  console.log('   POST /api/assessment/submit');
  console.log('   GET  /api/assessment/check/:studentId');
  console.log('=================================');
  console.log('🔧 Test Endpoints:');
  console.log('   GET /health');
  console.log('   GET /api/test-dashboard');
  console.log('=================================\n');
});

module.exports = app;