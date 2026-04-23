const express = require('express');
const router = express.Router();
const ReviewSchedule = require('../models/ReviewSchedule');
const Gamification = require('../models/Gamification');
const { calculateSM2, scoreToQuality, getReviewPriority, estimateRetention } = require('../services/spacedRepetition');

// GET /api/reviews/:studentId
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const today = new Date().toISOString().split('T')[0];

    const reviews = await ReviewSchedule.find({ studentId }).lean();

    const dueReviews = [];
    const upcomingReviews = [];

    reviews.forEach((r) => {
      const retention = estimateRetention(r);
      const priority = getReviewPriority(r);
      const item = {
        reviewId: r.reviewId, topic: r.topic, lastReviewed: r.lastReviewed,
        nextReview: r.nextReview, reviewCount: r.reviewCount, averageScore: r.averageScore,
        // SM-2 enhanced fields
        easinessFactor: r.easinessFactor || 2.5,
        interval: r.interval || 1,
        retention: Math.round(retention * 100), // % estimated retention
        priority: Math.round(priority * 100),   // urgency score
      };
      if (r.nextReview <= today) dueReviews.push(item);
      else upcomingReviews.push(item);
    });

    // Sort due reviews by priority (highest first)
    dueReviews.sort((a, b) => b.priority - a.priority);

    // Get streak from Gamification
    const gam = await Gamification.findOne({ studentId }).lean();
    const streakData = {
      currentStreak: gam?.currentStreak || 0,
      longestStreak: 0,
      lastActivityDate: gam?.lastActivityDate || null,
    };

    res.json({ ok: true, dueReviews, upcomingReviews, totalDue: dueReviews.length, streak: streakData });
  } catch (err) {
    console.error('âŒ Error fetching reviews:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/reviews/schedule
router.post('/schedule', async (req, res) => {
  try {
    const { studentId, topic, score } = req.body;
    if (!studentId || !topic || score === undefined) {
      return res.status(400).json({ ok: false, error: 'studentId, topic, and score are required' });
    }

    const today = new Date();
    const lastReviewed = today.toISOString().split('T')[0];

    let review = await ReviewSchedule.findOne({ studentId, topic });

    if (!review) {
      // First review: calculate initial SM-2 schedule
      const quality = scoreToQuality(score);
      const sm2 = calculateSM2({ easinessFactor: 2.5, repetition: 0, interval: 1 }, quality);
      const nextDate = new Date(today);
      nextDate.setDate(nextDate.getDate() + sm2.interval);

      review = await ReviewSchedule.create({
        reviewId: `rev_${Date.now()}`,
        studentId, topic, lastReviewed,
        nextReview: nextDate.toISOString().split('T')[0],
        reviewCount: 1, averageScore: score,
        easinessFactor: sm2.easinessFactor,
        repetition: sm2.repetition,
        interval: sm2.interval,
      });
    } else {
      // Subsequent review: apply SM-2 algorithm
      const quality = scoreToQuality(score);
      const sm2 = calculateSM2({
        easinessFactor: review.easinessFactor || 2.5,
        repetition: review.repetition || 0,
        interval: review.interval || 1,
      }, quality);

      const newAvgScore = Math.round((review.averageScore * review.reviewCount + score) / (review.reviewCount + 1));
      
      const nextDate = new Date(today);
      nextDate.setDate(nextDate.getDate() + sm2.interval);

      review.lastReviewed = lastReviewed;
      review.nextReview = nextDate.toISOString().split('T')[0];
      review.reviewCount += 1;
      review.averageScore = newAvgScore;
      review.easinessFactor = sm2.easinessFactor;
      review.repetition = sm2.repetition;
      review.interval = sm2.interval;
      await review.save();
    }

    // Update streak in Gamification
    await updateStreak(studentId, today.toISOString().split('T')[0]);

    res.json({ ok: true, message: 'Review scheduled successfully' });
  } catch (err) {
    console.error('âŒ Error scheduling review:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/reviews/weak-areas/:studentId — Enhanced with ML-based weak topic detection
router.get('/weak-areas/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Legacy data: simple avg < 70 from ReviewSchedule
    const reviews = await ReviewSchedule.find({ studentId, averageScore: { $lt: 70 } })
      .sort({ averageScore: 1 })
      .lean();

    const weakAreas = reviews.map((r) => ({
      topic: r.topic, averageScore: r.averageScore,
      reviewCount: r.reviewCount, lastReviewed: r.lastReviewed,
      easinessFactor: r.easinessFactor || 2.5,
      retention: Math.round(estimateRetention(r) * 100),
    }));

    res.json({ ok: true, weakAreas });
  } catch (err) {
    console.error('Error fetching weak areas:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

async function updateStreak(studentId, today) {
  try {
    const gam = await Gamification.findOne({ studentId });
    if (!gam) return;

    const last = gam.lastActivityDate;
    if (!last) { gam.currentStreak = 1; }
    else {
      const diffDays = Math.floor((new Date(today) - new Date(last)) / 86400000);
      if (diffDays === 0) { /* same day */ }
      else if (diffDays === 1) gam.currentStreak = (gam.currentStreak || 0) + 1;
      else gam.currentStreak = 1;
    }
    gam.lastActivityDate = today;
    await gam.save();
  } catch (err) {
    console.error('âš ï¸ Error updating streak:', err);
  }
}

module.exports = router;
