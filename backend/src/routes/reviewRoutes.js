const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');
require('dotenv').config();

// Get student's review schedule
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📅 Fetching review schedule for:', studentId);
    
    // Get all reviews for student
    let reviews = [];
    try {
      reviews = await readRange('ReviewSchedule!A2:G');
    } catch (err) {
      console.log('⚠️ ReviewSchedule sheet not found, returning empty');
      reviews = [];
    }
    
    const studentReviews = reviews.filter(row => row[1] === studentId);
    
    // Get today's date
    const today = new Date().toISOString().split('T')[0];
    
    // Separate due and upcoming reviews
    const dueReviews = [];
    const upcomingReviews = [];
    
    studentReviews.forEach(review => {
      const reviewData = {
        reviewId: review[0],
        topic: review[2],
        lastReviewed: review[3],
        nextReview: review[4],
        reviewCount: parseInt(review[5]) || 0,
        averageScore: parseInt(review[6]) || 0
      };
      
      if (review[4] <= today) {
        dueReviews.push(reviewData);
      } else {
        upcomingReviews.push(reviewData);
      }
    });
    
    // Get streak data
    let streakData = {
      currentStreak: 0,
      longestStreak: 0,
      lastActivityDate: null
    };
    
    try {
      const streaks = await readRange('DailyStreaks!A2:E');
      const studentStreak = streaks.find(row => row[1] === studentId);
      
      if (studentStreak) {
        streakData = {
          currentStreak: parseInt(studentStreak[2]) || 0,
          longestStreak: parseInt(studentStreak[3]) || 0,
          lastActivityDate: studentStreak[4]
        };
      }
    } catch (err) {
      console.log('⚠️ DailyStreaks sheet not found, using default');
    }
    
    res.json({
      ok: true,
      dueReviews,
      upcomingReviews,
      totalDue: dueReviews.length,
      streak: streakData
    });
  } catch (err) {
    console.error('❌ Error fetching reviews:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Create or update review schedule after quiz
router.post('/schedule', async (req, res) => {
  try {
    const { studentId, topic, score } = req.body;
    
    if (!studentId || !topic || score === undefined) {
      return res.status(400).json({ 
        ok: false, 
        error: 'studentId, topic, and score are required' 
      });
    }
    
    console.log('📝 Scheduling review for:', topic);
    
    // Get existing reviews
    let reviews = [];
    try {
      reviews = await readRange('ReviewSchedule!A2:G');
    } catch (err) {
      console.log('⚠️ ReviewSchedule sheet not found, will create first entry');
    }
    
    const reviewIndex = reviews.findIndex(row => row[1] === studentId && row[2] === topic);
    
    const today = new Date();
    const lastReviewed = today.toISOString().split('T')[0];
    
    if (reviewIndex === -1) {
      // Create new review schedule
      const reviewId = `rev_${Date.now()}`;
      
      // Calculate next review based on score
      let daysUntilReview;
      if (score >= 90) {
        daysUntilReview = 7; // Strong: review in 7 days
      } else if (score >= 70) {
        daysUntilReview = 3; // Medium: review in 3 days
      } else {
        daysUntilReview = 1; // Weak: review tomorrow
      }
      
      const nextReviewDate = new Date(today);
      nextReviewDate.setDate(nextReviewDate.getDate() + daysUntilReview);
      const nextReview = nextReviewDate.toISOString().split('T')[0];
      
      await appendRow('ReviewSchedule', [
        reviewId,
        studentId,
        topic,
        lastReviewed,
        nextReview,
        1, // reviewCount
        score // averageScore
      ]);
      
      console.log(`✅ New review scheduled for ${nextReview}`);
    } else {
      // Update existing review
      const existingReview = reviews[reviewIndex];
      const reviewCount = parseInt(existingReview[5]) || 0;
      const oldAvgScore = parseInt(existingReview[6]) || 0;
      
      // Calculate new average score
      const newAvgScore = Math.round((oldAvgScore * reviewCount + score) / (reviewCount + 1));
      
      // Calculate next review with exponential backoff
      let daysUntilReview;
      if (newAvgScore >= 90) {
        daysUntilReview = Math.min(30, (reviewCount + 1) * 7); // Max 30 days
      } else if (newAvgScore >= 70) {
        daysUntilReview = Math.min(14, (reviewCount + 1) * 3);
      } else {
        daysUntilReview = 2; // Still struggling
      }
      
      const nextReviewDate = new Date(today);
      nextReviewDate.setDate(nextReviewDate.getDate() + daysUntilReview);
      const nextReview = nextReviewDate.toISOString().split('T')[0];
      
      await updateRow('ReviewSchedule', reviewIndex + 2, [
        existingReview[0],
        studentId,
        topic,
        lastReviewed,
        nextReview,
        reviewCount + 1,
        newAvgScore
      ]);
      
      console.log(`✅ Review updated, next review: ${nextReview}`);
    }
    
    // Update daily streak
    await updateStreak(studentId);
    
    res.json({ 
      ok: true, 
      message: 'Review scheduled successfully' 
    });
  } catch (err) {
    console.error('❌ Error scheduling review:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Update daily streak
async function updateStreak(studentId) {
  try {
    let streaks = [];
    try {
      streaks = await readRange('DailyStreaks!A2:E');
    } catch (err) {
      console.log('⚠️ DailyStreaks sheet not found');
    }
    
    const streakIndex = streaks.findIndex(row => row[1] === studentId);
    
    const today = new Date().toISOString().split('T')[0];
    
    if (streakIndex === -1) {
      // Create new streak
      const streakId = `streak_${Date.now()}`;
      await appendRow('DailyStreaks', [
        streakId,
        studentId,
        1, // currentStreak
        1, // longestStreak
        today
      ]);
    } else {
      const existingStreak = streaks[streakIndex];
      const lastActivity = existingStreak[4];
      const currentStreak = parseInt(existingStreak[2]) || 0;
      const longestStreak = parseInt(existingStreak[3]) || 0;
      
      // Calculate date difference
      const lastDate = new Date(lastActivity);
      const todayDate = new Date(today);
      const diffDays = Math.floor((todayDate - lastDate) / (1000 * 60 * 60 * 24));
      
      let newCurrentStreak;
      if (diffDays === 0) {
        // Same day, no change
        newCurrentStreak = currentStreak;
      } else if (diffDays === 1) {
        // Consecutive day, increment
        newCurrentStreak = currentStreak + 1;
      } else {
        // Streak broken, reset
        newCurrentStreak = 1;
      }
      
      const newLongestStreak = Math.max(longestStreak, newCurrentStreak);
      
      await updateRow('DailyStreaks', streakIndex + 2, [
        existingStreak[0],
        studentId,
        newCurrentStreak,
        newLongestStreak,
        today
      ]);
      
      console.log(`🔥 Streak updated: ${newCurrentStreak} days`);
    }
  } catch (err) {
    console.error('⚠️ Error updating streak:', err);
  }
}

// Get weak areas (topics that need review)
router.get('/weak-areas/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    let reviews = [];
    try {
      reviews = await readRange('ReviewSchedule!A2:G');
    } catch (err) {
      console.log('⚠️ ReviewSchedule sheet not found');
    }
    
    const studentReviews = reviews.filter(row => row[1] === studentId);
    
    // Find topics with low average scores
    const weakAreas = studentReviews
      .filter(review => parseInt(review[6]) < 70)
      .map(review => ({
        topic: review[2],
        averageScore: parseInt(review[6]),
        reviewCount: parseInt(review[5]),
        lastReviewed: review[3]
      }))
      .sort((a, b) => a.averageScore - b.averageScore);
    
    res.json({
      ok: true,
      weakAreas
    });
  } catch (err) {
    console.error('❌ Error fetching weak areas:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;