const express = require('express');
const router = express.Router();
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');

// Helper to get Google Sheet
async function getGoogleSheet() {
  const serviceAccountAuth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID, serviceAccountAuth);
  await doc.loadInfo();
  return doc;
}

// Get global leaderboard (top performers by XP)
router.get('/global', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    
    const doc = await getGoogleSheet();
    const gamificationSheet = doc.sheetsByTitle['Gamification'];
    const studentsSheet = doc.sheetsByTitle['Students'];
    
    const [gamificationRows, studentRows] = await Promise.all([
      gamificationSheet.getRows(),
      studentsSheet.getRows()
    ]);

    // Create student lookup map
    const studentMap = {};
    studentRows.forEach(row => {
      studentMap[row.get('studentId')] = {
        name: row.get('name'),
        email: row.get('email')
      };
    });

    // Build leaderboard
    const leaderboard = gamificationRows
      .map(row => {
        const studentId = row.get('studentId');
        const student = studentMap[studentId];
        
        return {
          studentId,
          name: student?.name || 'Unknown',
          email: student?.email || '',
          totalXP: parseInt(row.get('totalXP')) || 0,
          currentLevel: parseInt(row.get('currentLevel')) || 1,
          currentStreak: parseInt(row.get('currentStreak')) || 0,
          badges: JSON.parse(row.get('badges') || '[]')
        };
      })
      .sort((a, b) => b.totalXP - a.totalXP)
      .slice(0, parseInt(limit))
      .map((entry, index) => ({
        ...entry,
        rank: index + 1,
        badgeCount: entry.badges.length
      }));

    res.json({
      ok: true,
      leaderboard,
      total: leaderboard.length
    });

  } catch (error) {
    console.error('Error fetching global leaderboard:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// Get topic-based leaderboard
router.get('/topic/:topic', async (req, res) => {
  try {
    const { topic } = req.params;
    const { limit = 50 } = req.query;

    const doc = await getGoogleSheet();
    const quizSheet = doc.sheetsByTitle['QuizHistory'];
    const studentsSheet = doc.sheetsByTitle['Students'];

    const [quizRows, studentRows] = await Promise.all([
      quizSheet.getRows(),
      studentsSheet.getRows()
    ]);

    // Create student lookup map
    const studentMap = {};
    studentRows.forEach(row => {
      studentMap[row.get('studentId')] = {
        name: row.get('name'),
        email: row.get('email')
      };
    });

    // Calculate topic performance
    const topicPerformance = {};

    quizRows
      .filter(row => row.get('topic') === topic)
      .forEach(row => {
        const studentId = row.get('studentId');
        const score = parseInt(row.get('score'));
        const questions = JSON.parse(row.get('questions'));
        const total = questions.length;
        const percentage = total > 0 ? (score / total) * 100 : 0;

        if (!topicPerformance[studentId]) {
          topicPerformance[studentId] = {
            studentId,
            name: studentMap[studentId]?.name || 'Unknown',
            email: studentMap[studentId]?.email || '',
            totalQuizzes: 0,
            totalScore: 0,
            totalQuestions: 0,
            bestScore: 0,
            avgPercentage: 0
          };
        }

        topicPerformance[studentId].totalQuizzes++;
        topicPerformance[studentId].totalScore += score;
        topicPerformance[studentId].totalQuestions += total;
        topicPerformance[studentId].bestScore = Math.max(
          topicPerformance[studentId].bestScore,
          percentage
        );
      });

    // Calculate averages and sort
    const leaderboard = Object.values(topicPerformance)
      .map(entry => ({
        ...entry,
        avgPercentage: Math.round((entry.totalScore / entry.totalQuestions) * 100)
      }))
      .sort((a, b) => b.avgPercentage - a.avgPercentage)
      .slice(0, parseInt(limit))
      .map((entry, index) => ({
        ...entry,
        rank: index + 1
      }));

    res.json({
      ok: true,
      topic,
      leaderboard,
      total: leaderboard.length
    });

  } catch (error) {
    console.error('Error fetching topic leaderboard:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// Get weekly leaderboard
router.get('/weekly', async (req, res) => {
  try {
    const { limit = 50 } = req.query;

    const doc = await getGoogleSheet();
    const quizSheet = doc.sheetsByTitle['QuizHistory'];
    const studentsSheet = doc.sheetsByTitle['Students'];

    const [quizRows, studentRows] = await Promise.all([
      quizSheet.getRows(),
      studentsSheet.getRows()
    ]);

    // Calculate start of current week (Sunday)
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    // Create student lookup map
    const studentMap = {};
    studentRows.forEach(row => {
      studentMap[row.get('studentId')] = {
        name: row.get('name'),
        email: row.get('email')
      };
    });

    // Calculate weekly performance
    const weeklyPerformance = {};

    quizRows
      .filter(row => new Date(row.get('date')) >= weekStart)
      .forEach(row => {
        const studentId = row.get('studentId');
        const score = parseInt(row.get('score'));
        const questions = JSON.parse(row.get('questions'));
        const total = questions.length;

        if (!weeklyPerformance[studentId]) {
          weeklyPerformance[studentId] = {
            studentId,
            name: studentMap[studentId]?.name || 'Unknown',
            email: studentMap[studentId]?.email || '',
            weeklyQuizzes: 0,
            weeklyXP: 0,
            weeklyScore: 0,
            weeklyTotal: 0
          };
        }

        weeklyPerformance[studentId].weeklyQuizzes++;
        weeklyPerformance[studentId].weeklyXP += score * 10; // 10 XP per correct answer
        weeklyPerformance[studentId].weeklyScore += score;
        weeklyPerformance[studentId].weeklyTotal += total;
      });

    // Sort by weekly XP
    const leaderboard = Object.values(weeklyPerformance)
      .map(entry => ({
        ...entry,
        avgPercentage: entry.weeklyTotal > 0 
          ? Math.round((entry.weeklyScore / entry.weeklyTotal) * 100)
          : 0
      }))
      .sort((a, b) => b.weeklyXP - a.weeklyXP)
      .slice(0, parseInt(limit))
      .map((entry, index) => ({
        ...entry,
        rank: index + 1
      }));

    res.json({
      ok: true,
      leaderboard,
      weekStart: weekStart.toISOString(),
      total: leaderboard.length
    });

  } catch (error) {
    console.error('Error fetching weekly leaderboard:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// Get student's rank on global leaderboard
router.get('/rank/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    const doc = await getGoogleSheet();
    const gamificationSheet = doc.sheetsByTitle['Gamification'];
    const gamificationRows = await gamificationSheet.getRows();

    // Build sorted leaderboard
    const sortedUsers = gamificationRows
      .map(row => ({
        studentId: row.get('studentId'),
        totalXP: parseInt(row.get('totalXP')) || 0
      }))
      .sort((a, b) => b.totalXP - a.totalXP);

    // Find student's rank
    const rank = sortedUsers.findIndex(u => u.studentId === studentId) + 1;
    const totalUsers = sortedUsers.length;
    const userXP = sortedUsers.find(u => u.studentId === studentId)?.totalXP || 0;

    // Calculate percentile
    const percentile = rank > 0 ? Math.round(((totalUsers - rank + 1) / totalUsers) * 100) : 0;

    res.json({
      ok: true,
      rank: rank || null,
      totalUsers,
      xp: userXP,
      percentile
    });

  } catch (error) {
    console.error('Error fetching student rank:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// Get active challenges
router.get('/challenges', async (req, res) => {
  try {
    // Define weekly challenges
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 7);

    const challenges = [
      {
        id: 'quiz-master',
        name: 'Quiz Master',
        description: 'Complete 10 quizzes this week',
        icon: '🎯',
        target: 10,
        reward: 500,
        type: 'weekly',
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      },
      {
        id: 'perfect-score',
        name: 'Perfect Score',
        description: 'Get 100% on any quiz',
        icon: '💯',
        target: 1,
        reward: 300,
        type: 'weekly',
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      },
      {
        id: 'streak-builder',
        name: 'Streak Builder',
        description: 'Maintain a 7-day study streak',
        icon: '🔥',
        target: 7,
        reward: 700,
        type: 'weekly',
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      },
      {
        id: 'topic-explorer',
        name: 'Topic Explorer',
        description: 'Study 5 different topics',
        icon: '🌟',
        target: 5,
        reward: 400,
        type: 'weekly',
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      },
      {
        id: 'speed-demon',
        name: 'Speed Demon',
        description: 'Complete a timed quiz with 90%+ score',
        icon: '⚡',
        target: 1,
        reward: 250,
        type: 'weekly',
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      }
    ];

    res.json({
      ok: true,
      challenges
    });

  } catch (error) {
    console.error('Error fetching challenges:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// Get student's challenge progress
router.get('/challenges/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    const doc = await getGoogleSheet();
    const quizSheet = doc.sheetsByTitle['QuizHistory'];
    const gamificationSheet = doc.sheetsByTitle['Gamification'];

    const [quizRows, gamificationRows] = await Promise.all([
      quizSheet.getRows(),
      gamificationSheet.getRows()
    ]);

    // Calculate start of current week
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    // Get student quizzes this week
    const weeklyQuizzes = quizRows.filter(row => 
      row.get('studentId') === studentId &&
      new Date(row.get('date')) >= weekStart
    );

    // Get student gamification
    const studentGamification = gamificationRows.find(row =>
      row.get('studentId') === studentId
    );

    const currentStreak = studentGamification 
      ? parseInt(studentGamification.get('currentStreak'))
      : 0;

    // Calculate progress for each challenge
    const uniqueTopics = new Set(weeklyQuizzes.map(q => q.get('topic'))).size;
    const perfectScores = weeklyQuizzes.filter(q => {
      const questions = JSON.parse(q.get('questions'));
      return parseInt(q.get('score')) === questions.length;
    }).length;

    const timedPerfect = weeklyQuizzes.filter(q => {
      const questions = JSON.parse(q.get('questions'));
      const total = questions.length;
      const score = parseInt(q.get('score'));
      const percentage = total > 0 ? (score / total) * 100 : 0;
      return percentage >= 90 && q.get('timed') === 'true';
    }).length;

    const challengeProgress = [
      {
        id: 'quiz-master',
        progress: weeklyQuizzes.length,
        completed: weeklyQuizzes.length >= 10
      },
      {
        id: 'perfect-score',
        progress: perfectScores,
        completed: perfectScores >= 1
      },
      {
        id: 'streak-builder',
        progress: currentStreak,
        completed: currentStreak >= 7
      },
      {
        id: 'topic-explorer',
        progress: uniqueTopics,
        completed: uniqueTopics >= 5
      },
      {
        id: 'speed-demon',
        progress: timedPerfect,
        completed: timedPerfect >= 1
      }
    ];

    res.json({
      ok: true,
      progress: challengeProgress
    });

  } catch (error) {
    console.error('Error fetching challenge progress:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

module.exports = router;