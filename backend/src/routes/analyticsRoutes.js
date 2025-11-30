const express = require('express');
const router = express.Router();
const { readRange } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');

// Get comprehensive analytics for student
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const range = req.query.range || 'all'; // week, month, all

    console.log(`📊 Generating analytics for ${studentId} (${range})`);

    // Get quiz history
    const quizHistory = await readRange('QuizHistory!A2:H');
    // FIX: Use correct column for studentId (usually column 0)
    const studentQuizzes = quizHistory.filter(row => row[0] === studentId);

    // Filter by date range
    const filteredQuizzes = filterByDateRange(studentQuizzes, range);

    // Calculate metrics
    const totalQuizzes = filteredQuizzes.length;
    const averageScore = calculateAverageScore(filteredQuizzes);
    const performanceData = getPerformanceTrend(filteredQuizzes);
    const topicData = getTopicDistribution(filteredQuizzes);
    const topics = getTopicMastery(filteredQuizzes);
    const activityData = getActivityHeatmap(studentQuizzes);

    // Calculate trends (compare with previous period)
    const previousQuizzes = getPreviousPeriodQuizzes(studentQuizzes, range);
    const quizTrend = calculateTrend(totalQuizzes, previousQuizzes.length);
    const scoreTrend = calculateTrend(
      averageScore,
      calculateAverageScore(previousQuizzes)
    );

    // Get study hours (estimate based on activity)
    const studyHours = Math.round(totalQuizzes * 0.5); // Rough estimate
    const masteredTopics = topics.filter(t => t.mastery >= 80).length;

    // Generate AI insights (fallback if Gemini quota exceeded)
    let insights = [];
    try {
      insights = await generateInsights(studentId, {
        totalQuizzes,
        averageScore,
        topics,
        range
      });
    } catch (err) {
      insights = [
        'Keep practicing regularly to maintain your learning momentum.',
        'Focus on understanding concepts rather than memorizing answers.',
        'Review your weak areas to build a stronger foundation.'
      ];
    }

    res.json({
      ok: true,
      totalQuizzes,
      averageScore,
      studyHours,
      masteredTopics,
      quizTrend,
      scoreTrend,
      hoursTrend: quizTrend,
      masteryTrend: 0,
      performanceData,
      topicData,
      topics,
      activityData,
      insights
    });
  } catch (err) {
    console.error('❌ Error generating analytics:', err);
    res.status(500).json({
      ok: false,
      error: err.message,
      totalQuizzes: 0,
      averageScore: 0,
      studyHours: 0,
      masteredTopics: 0,
      quizTrend: 0,
      scoreTrend: 0,
      hoursTrend: 0,
      masteryTrend: 0,
      performanceData: [],
      topicData: [],
      topics: [],
      activityData: [],
      insights: [
        'No analytics available. Please take some quizzes to see your progress.'
      ]
    });
  }
});

// Helper functions
function filterByDateRange(quizzes, range) {
  if (range === 'all') return quizzes;
  
  const now = new Date();
  const cutoffDate = new Date();
  
  if (range === 'week') {
    cutoffDate.setDate(now.getDate() - 7);
  } else if (range === 'month') {
    cutoffDate.setMonth(now.getMonth() - 1);
  }
  
  return quizzes.filter(quiz => {
    const quizDate = new Date(quiz[5]); // date column
    return quizDate >= cutoffDate;
  });
}

function getPreviousPeriodQuizzes(quizzes, range) {
  const now = new Date();
  let startDate, endDate;
  
  if (range === 'week') {
    startDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    endDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === 'month') {
    startDate = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    endDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else {
    return [];
  }
  
  return quizzes.filter(quiz => {
    const quizDate = new Date(quiz[5]);
    return quizDate >= startDate && quizDate < endDate;
  });
}

function calculateTrend(current, previous) {
  if (previous === 0) return 0;
  return Math.round(((current - previous) / previous) * 100);
}

function calculateAverageScore(quizzes) {
  if (quizzes.length === 0) return 0;
  
  const totalScore = quizzes.reduce((sum, quiz) => {
    const score = parseInt(quiz[4]) || 0;
    const answers = JSON.parse(quiz[6] || '[]');
    const correctAnswers = JSON.parse(quiz[7] || '[]');
    const percentage = answers.length > 0 
      ? Math.round((score / correctAnswers.length) * 100)
      : 0;
    return sum + percentage;
  }, 0);
  
  return Math.round(totalScore / quizzes.length);
}

function getPerformanceTrend(quizzes) {
  // Get last 7 quiz sessions
  const recentQuizzes = quizzes.slice(-7);
  
  return recentQuizzes.map(quiz => {
    const score = parseInt(quiz[4]) || 0;
    const correctAnswers = JSON.parse(quiz[7] || '[]');
    const percentage = correctAnswers.length > 0
      ? Math.round((score / correctAnswers.length) * 100)
      : 0;
    
    return {
      date: new Date(quiz[5]).toLocaleDateString(),
      score: percentage
    };
  });
}

function getTopicDistribution(quizzes) {
  const topicCounts = {};
  
  quizzes.forEach(quiz => {
    const topic = quiz[2]; // topic column
    topicCounts[topic] = (topicCounts[topic] || 0) + 1;
  });
  
  return Object.entries(topicCounts)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

function getTopicMastery(quizzes) {
  const topicStats = {};
  
  quizzes.forEach(quiz => {
    const topic = quiz[2];
    const score = parseInt(quiz[4]) || 0;
    const correctAnswers = JSON.parse(quiz[7] || '[]');
    const percentage = correctAnswers.length > 0
      ? Math.round((score / correctAnswers.length) * 100)
      : 0;
    
    if (!topicStats[topic]) {
      topicStats[topic] = { scores: [], attempts: 0 };
    }
    
    topicStats[topic].scores.push(percentage);
    topicStats[topic].attempts++;
  });
  
  return Object.entries(topicStats)
    .map(([topic, stats]) => ({
      name: topic,
      mastery: Math.round(
        stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length
      ),
      attempts: stats.attempts
    }))
    .sort((a, b) => b.mastery - a.mastery);
}

function getActivityHeatmap(quizzes) {
  const last28Days = [];
  const now = new Date();
  
  for (let i = 27; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    const count = quizzes.filter(quiz => {
      const quizDate = new Date(quiz[5]).toISOString().split('T')[0];
      return quizDate === dateStr;
    }).length;
    
    last28Days.push({
      date: dateStr,
      count
    });
  }
  
  return last28Days;
}

async function generateInsights(studentId, data) {
  try {
    const prompt = `Based on this student's learning data, provide 3 personalized insights:

- Total quizzes: ${data.totalQuizzes}
- Average score: ${data.averageScore}%
- Topics: ${data.topics.map(t => `${t.name} (${t.mastery}%)`).join(', ')}
- Time period: ${data.range}

Generate 3 actionable insights to help them improve. Keep each insight to 1-2 sentences.
Return as a JSON array of strings.`;

    const response = await getGeminiResponse(prompt);
    
    let insights;
    try {
      // Clean response
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      insights = JSON.parse(cleaned);
    } catch (err) {
      // Fallback insights
      insights = [
        `Great job completing ${data.totalQuizzes} quizzes! Keep up the consistent practice.`,
        `Your average score of ${data.averageScore}% shows solid understanding. Focus on weaker topics to improve further.`,
        `Consider reviewing topics where you scored below 70% to strengthen your foundation.`
      ];
    }
    
    return insights;
  } catch (err) {
    console.error('Error generating insights:', err);
    return [
      'Keep practicing regularly to maintain your learning momentum.',
      'Focus on understanding concepts rather than memorizing answers.',
      'Review your weak areas to build a stronger foundation.'
    ];
  }
}

module.exports = router;