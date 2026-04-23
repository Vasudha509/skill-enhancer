const express = require('express');
const router = express.Router();
const ReviewSchedule = require('../models/ReviewSchedule');

// GET /api/spaced-repetition/upcoming/:studentId
router.get('/upcoming/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const today = new Date();

    const reviews = await ReviewSchedule.find({
      studentId,
      nextReview: { $lte: today.toISOString().split('T')[0] },
    }).lean();

    res.json({
      ok: true,
      reviews: reviews.map((r) => ({
        id: r.reviewId, topic: r.topic, difficulty: 'medium',
        lastReviewScore: r.averageScore, nextReviewDate: r.nextReview, status: 'pending',
      })),
    });
  } catch (err) {
    console.error('❌ Error fetching upcoming reviews:', err.message);
    res.json({ ok: true, reviews: [] });
  }
});

module.exports = router;
