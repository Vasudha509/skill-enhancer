const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');

// Level adjustment configuration
const LEVEL_CONFIG = {
  MIN_LEVEL: 1,
  MAX_LEVEL: 5,
  SCORE_THRESHOLD_INCREASE: 80,  // 80%+ to potentially increase level
  SCORE_THRESHOLD_DECREASE: 50,  // Below 50% to potentially decrease level
  CONSISTENT_GOOD_PERFORMANCES: 3, // Need 3 good scores to level up
  CONSISTENT_BAD_PERFORMANCES: 3,  // 3 bad scores to level down
  TIME_BONUS_THRESHOLD_DAYS: 7,   // After 7 days, time factor kicks in
  MAX_TIME_BONUS: 1.5,            // Maximum multiplier for time gap
  TIME_PENALTY_THRESHOLD_DAYS: 30 // After 30 days of inactivity
};

// Calculate time-based multiplier
function calculateTimeMultiplier(daysSinceLastActivity) {
  if (daysSinceLastActivity < LEVEL_CONFIG.TIME_BONUS_THRESHOLD_DAYS) {
    return 1.0; // No bonus/penalty for regular activity
  }
  
  // Bonus: More time away + good performance = bigger jump
  if (daysSinceLastActivity >= LEVEL_CONFIG.TIME_BONUS_THRESHOLD_DAYS && 
      daysSinceLastActivity < LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS) {
    return 1.0 + Math.min(daysSinceLastActivity / 30, 0.5); // Up to 1.5x
  }
  
  // Long absence: significant impact either way
  if (daysSinceLastActivity >= LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS) {
    return LEVEL_CONFIG.MAX_TIME_BONUS;
  }
  
  return 1.0;
}

// Analyze performance trend and determine level change
function analyzeLevelChange(performanceHistory, currentLevel, score, daysSinceLastActivity) {
  const recentPerformances = performanceHistory.slice(-5); // Last 5 performances
  const avgRecentScore = recentPerformances.reduce((sum, p) => sum + p.score, 0) / recentPerformances.length;
  
  const timeMultiplier = calculateTimeMultiplier(daysSinceLastActivity);
  
  let levelChange = 0;
  let reason = '';
  
  // Excellent performance
  if (score >= LEVEL_CONFIG.SCORE_THRESHOLD_INCREASE) {
    const goodPerformances = recentPerformances.filter(p => p.score >= 80).length;
    
    if (goodPerformances >= LEVEL_CONFIG.CONSISTENT_GOOD_PERFORMANCES) {
      levelChange = Math.ceil(1 * timeMultiplier);
      reason = daysSinceLastActivity >= LEVEL_CONFIG.TIME_BONUS_THRESHOLD_DAYS
        ? `Excellent return after ${daysSinceLastActivity} days! 🚀`
        : 'Consistent excellent performance! 📈';
    }
  }
  // Poor performance
  else if (score < LEVEL_CONFIG.SCORE_THRESHOLD_DECREASE) {
    const badPerformances = recentPerformances.filter(p => p.score < 50).length;
    
    if (badPerformances >= LEVEL_CONFIG.CONSISTENT_BAD_PERFORMANCES) {
      levelChange = -Math.ceil(1 * timeMultiplier);
      reason = daysSinceLastActivity >= LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS
        ? `Long absence and struggling - let's review basics 📚`
        : 'Need more practice with current level 💪';
    }
  }
  // Moderate performance with long gap
  else if (daysSinceLastActivity >= LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS) {
    if (score >= 65) {
      levelChange = 1; // Reward for maintaining skills during gap
      reason = `Great retention after ${daysSinceLastActivity} days! 🌟`;
    } else {
      levelChange = -1; // Gentle decrease for skill degradation
      reason = `Skills may need refreshing after ${daysSinceLastActivity} days 🔄`;
    }
  }
  
  // Ensure level stays within bounds
  const newLevel = Math.max(
    LEVEL_CONFIG.MIN_LEVEL,
    Math.min(LEVEL_CONFIG.MAX_LEVEL, currentLevel + levelChange)
  );
  
  return {
    newLevel,
    levelChange: newLevel - currentLevel,
    reason,
    timeMultiplier,
    avgRecentScore
  };
}

// POST /api/gamification/update-level - Update level after quiz
router.post('/update-level', async (req, res) => {
  try {
    const { studentId, score, topic } = req.body;
    
    console.log(`🎯 Updating level for ${studentId} - Score: ${score}%`);
    
    const gamificationData = await readRange('Gamification!A2:I');
    const studentIndex = gamificationData.findIndex(row => row[0] === studentId);
    
    if (studentIndex === -1) {
      return res.status(404).json({ ok: false, error: 'Student gamification data not found' });
    }
    
    const row = gamificationData[studentIndex];
    const currentLevel = parseInt(row[2] || 2);
    const currentXP = parseInt(row[1] || 0);
    const lastActivityDate = row[5];
    const performanceHistory = JSON.parse(row[8] || '[]');
    
    const today = new Date().toISOString().split('T')[0];
    const lastDate = new Date(lastActivityDate);
    const todayDate = new Date(today);
    const daysSinceLastActivity = Math.floor((todayDate - lastDate) / (1000 * 60 * 60 * 24));
    
    console.log(`📅 Days since last activity: ${daysSinceLastActivity}`);
    
    // Add current performance to history
    performanceHistory.push({
      date: today,
      score,
      topic,
      level: currentLevel
    });
    
    // Analyze and determine level change
    const levelAnalysis = analyzeLevelChange(
      performanceHistory,
      currentLevel,
      score,
      daysSinceLastActivity
    );
    
    const { newLevel, levelChange, reason, timeMultiplier, avgRecentScore } = levelAnalysis;
    
    // ✅ Calculate XP changes - can be positive or negative
    let xpChange = 0;
    
    if (score >= 80) {
      // Great performance: +50 base + level bonus + time bonus
      xpChange = 50 + (newLevel * 10) + (score >= 90 ? 25 : 10);
    } else if (score >= 60) {
      // Good performance: +25 base + level bonus
      xpChange = 25 + (newLevel * 5);
    } else if (score >= 40) {
      // Poor performance: minimal XP or no change
      xpChange = 5;
    } else {
      // Very poor performance: LOSE XP
      xpChange = -Math.abs(20 + (currentLevel * 5)); // ✅ Negative XP
      console.log(`📉 Poor performance: ${xpChange} XP penalty`);
    }
    
    // ✅ Apply time multiplier for long gaps
    if (daysSinceLastActivity >= 7) {
      if (score >= 70) {
        xpChange = Math.round(xpChange * timeMultiplier); // Bonus for good return
      } else {
        xpChange = Math.round(xpChange * 0.5); // Reduced gains after absence
      }
    }
    
    // ✅ Calculate new XP (can't go below 0)
    const newXP = Math.max(0, currentXP + xpChange);
    
    console.log(`💎 XP Change: ${currentXP} ${xpChange >= 0 ? '+' : ''}${xpChange} = ${newXP}`);
    
    // Update gamification data
    await updateRow('Gamification', studentIndex + 2, [
      studentId,
      newXP,
      newLevel,
      row[3], // initialLevel (unchanged)
      levelChange !== 0 ? today : row[4], // lastLevelChange
      today, // lastActivityDate
      row[6], // currentStreak
      row[7], // badges
      JSON.stringify(performanceHistory.slice(-10)) // Keep last 10 performances
    ]);
    
    const levelInfo = {
      previousLevel: currentLevel,
      currentLevel: newLevel,
      levelChange,
      reason,
      timeMultiplier: timeMultiplier.toFixed(2),
      daysSinceLastActivity,
      avgRecentScore: Math.round(avgRecentScore),
      xpChange, // ✅ Can be negative
      previousXP: currentXP,
      currentXP: newXP,
      totalXP: newXP
    };
    
    if (levelChange > 0) {
      console.log(`📈 Level Up: ${currentLevel} → ${newLevel} (+${xpChange} XP)`);
    } else if (levelChange < 0) {
      console.log(`📉 Level Down: ${currentLevel} → ${newLevel} (${xpChange} XP)`);
    } else if (xpChange < 0) {
      console.log(`⚠️ XP Lost: ${xpChange} XP (Level maintained at ${currentLevel})`);
    } else {
      console.log(`✅ Level maintained at ${currentLevel} (+${xpChange} XP)`);
    }
    
    res.json({
      ok: true,
      levelInfo,
      message: levelChange > 0 
        ? `🎉 Level Up! You're now Level ${newLevel}!`
        : levelChange < 0
        ? `📚 Level adjusted to ${newLevel}. Keep practicing!`
        : xpChange < 0
        ? `⚠️ Lost ${Math.abs(xpChange)} XP. Focus on improving!`
        : `✅ Great work! +${xpChange} XP`
    });
    
  } catch (err) {
    console.error('❌ Error updating level:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /api/gamification/student/:studentId - Get student level info
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const gamificationData = await readRange('Gamification!A2:I');
    const studentRow = gamificationData.find(row => row[0] === studentId);
    
    if (!studentRow) {
      // Check if student needs initial assessment
      const assessments = await readRange('InitialAssessment!A2:F');
      const hasAssessment = assessments.find(row => row[0] === studentId && row[5] === 'true');
      
      return res.json({
        ok: true,
        needsAssessment: !hasAssessment,
        gamification: {
          totalXP: 0,
          currentLevel: 0,
          initialLevel: 0,
          badges: []
        }
      });
    }
    
    const totalXP = parseInt(studentRow[1] || 0);
    const currentLevel = parseInt(studentRow[2] || 2);
    const initialLevel = parseInt(studentRow[3] || 2);
    const lastLevelChange = studentRow[4];
    const lastActivityDate = studentRow[5];
    const badges = JSON.parse(studentRow[7] || '[]');
    const performanceHistory = JSON.parse(studentRow[8] || '[]');
    
    const today = new Date().toISOString().split('T')[0];
    const daysSinceLastActivity = Math.floor(
      (new Date(today) - new Date(lastActivityDate)) / (1000 * 60 * 60 * 24)
    );
    
    res.json({
      ok: true,
      needsAssessment: false,
      gamification: {
        totalXP,
        currentLevel,
        initialLevel,
        levelProgress: {
          current: currentLevel,
          min: LEVEL_CONFIG.MIN_LEVEL,
          max: LEVEL_CONFIG.MAX_LEVEL
        },
        lastLevelChange,
        lastActivityDate,
        daysSinceLastActivity,
        badges,
        recentPerformance: performanceHistory.slice(-5)
      }
    });
    
  } catch (err) {
    console.error('❌ Error fetching gamification data:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;