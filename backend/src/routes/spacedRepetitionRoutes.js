const express = require('express');
const router = express.Router();
const { getRows } = require('../services/googleSheets');

// ✅ Get upcoming reviews for student
router.get('/upcoming/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    console.log('📅 Fetching upcoming reviews for:', studentId);

    const rows = await getRows('Reviews');
    const today = new Date();
    
    const upcomingReviews = rows
      .filter(row => {
        const reviewStudentId = row[1]; // Column B
        const reviewDate = row[5] ? new Date(row[5]) : null; // Column F - next review date
        const status = row[6]; // Column G - status
        
        return reviewStudentId === studentId && 
               reviewDate && 
               reviewDate <= today && 
               status !== 'completed';
      })
      .map(row => ({
        id: row[0],
        topic: row[2],
        difficulty: row[3],
        lastReviewScore: parseInt(row[4]) || 0,
        nextReviewDate: row[5],
        status: row[6]
      }));

    console.log(`✅ Found ${upcomingReviews.length} upcoming reviews`);
    res.json({ ok: true, reviews: upcomingReviews });
  } catch (err) {
    console.error('❌ Error fetching reviews:', err.message);
    res.json({ ok: true, reviews: [] }); // Return empty array
  }
});

module.exports = router;