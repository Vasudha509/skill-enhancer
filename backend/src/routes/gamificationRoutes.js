const express = require('express');
const router = express.Router();
const Gamification = require('../models/Gamification');
const InitialAssessment = require('../models/InitialAssessment');
const StudentProfile = require('../models/StudentProfile');

// XP milestone targets (for progress bars)
const XP_MILESTONES = [100, 250, 500, 1000, 2000, 5000, 10000];
function getNextMilestone(xp) {
  for (const m of XP_MILESTONES) {
    if (xp < m) return m;
  }
  return Math.ceil(xp / 1000) * 1000 + 1000;
}

// Level adjustment configuration
const LEVEL_CONFIG = {
  MIN_LEVEL: 1,
  MAX_LEVEL: 5,
  SCORE_THRESHOLD_INCREASE: 80,
  SCORE_THRESHOLD_DECREASE: 50,
  CONSISTENT_GOOD_PERFORMANCES: 3,
  CONSISTENT_BAD_PERFORMANCES: 3,
  TIME_BONUS_THRESHOLD_DAYS: 7,
  MAX_TIME_BONUS: 1.5,
  TIME_PENALTY_THRESHOLD_DAYS: 30,
};

function calculateTimeMultiplier(daysSinceLastActivity) {
  if (daysSinceLastActivity < LEVEL_CONFIG.TIME_BONUS_THRESHOLD_DAYS) return 1.0;
  if (daysSinceLastActivity < LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS)
    return 1.0 + Math.min(daysSinceLastActivity / 30, 0.5);
  return LEVEL_CONFIG.MAX_TIME_BONUS;
}

function analyzeLevelChange(performanceHistory, currentLevel, score, daysSinceLastActivity) {
  const recentPerformances = performanceHistory.slice(-5);
  const avgRecentScore =
    recentPerformances.length > 0
      ? recentPerformances.reduce((sum, p) => sum + p.score, 0) / recentPerformances.length
      : score;

  const timeMultiplier = calculateTimeMultiplier(daysSinceLastActivity);
  let levelChange = 0;
  let reason = '';

  if (score >= LEVEL_CONFIG.SCORE_THRESHOLD_INCREASE) {
    const goodPerformances = recentPerformances.filter((p) => p.score >= 80).length;
    if (goodPerformances >= LEVEL_CONFIG.CONSISTENT_GOOD_PERFORMANCES) {
      levelChange = Math.ceil(1 * timeMultiplier);
      reason =
        daysSinceLastActivity >= LEVEL_CONFIG.TIME_BONUS_THRESHOLD_DAYS
          ? `Excellent return after ${daysSinceLastActivity} days! ðŸš€`
          : 'Consistent excellent performance! ðŸ“ˆ';
    }
  } else if (score < LEVEL_CONFIG.SCORE_THRESHOLD_DECREASE) {
    const badPerformances = recentPerformances.filter((p) => p.score < 50).length;
    if (badPerformances >= LEVEL_CONFIG.CONSISTENT_BAD_PERFORMANCES) {
      levelChange = -Math.ceil(1 * timeMultiplier);
      reason =
        daysSinceLastActivity >= LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS
          ? `Long absence and struggling - let's review basics ðŸ“š`
          : 'Need more practice with current level ðŸ’ª';
    }
  } else if (daysSinceLastActivity >= LEVEL_CONFIG.TIME_PENALTY_THRESHOLD_DAYS) {
    if (score >= 65) {
      levelChange = 1;
      reason = `Great retention after ${daysSinceLastActivity} days! ðŸŒŸ`;
    } else {
      levelChange = -1;
      reason = `Skills may need refreshing after ${daysSinceLastActivity} days ðŸ”„`;
    }
  }

  const newLevel = Math.max(
    LEVEL_CONFIG.MIN_LEVEL,
    Math.min(LEVEL_CONFIG.MAX_LEVEL, currentLevel + levelChange)
  );

  return { newLevel, levelChange: newLevel - currentLevel, reason, timeMultiplier, avgRecentScore };
}

// POST /api/gamification/update-level
router.post('/update-level', async (req, res) => {
  try {
    const { studentId, score, topic } = req.body;
    if (!studentId || score === undefined) {
      return res.status(400).json({ ok: false, error: 'studentId and score are required' });
    }

    const gam = await Gamification.findOne({ studentId });
    if (!gam) {
      return res.status(404).json({ ok: false, error: 'Student gamification data not found' });
    }

    const today = new Date().toISOString().split('T')[0];
    const daysSinceLastActivity = gam.lastActivityDate
      ? Math.floor((Date.now() - new Date(gam.lastActivityDate)) / 86400000)
      : 0;

    gam.performanceHistory.push({ date: today, score, topic, level: gam.currentLevel });

    const { newLevel, levelChange, reason, timeMultiplier, avgRecentScore } = analyzeLevelChange(
      gam.performanceHistory,
      gam.currentLevel,
      score,
      daysSinceLastActivity
    );

    let xpChange = 0;
    if (score >= 80) {
      xpChange = 50 + newLevel * 10 + (score >= 90 ? 25 : 10);
    } else if (score >= 60) {
      xpChange = 25 + newLevel * 5;
    } else if (score >= 40) {
      xpChange = 5;
    } else {
      xpChange = -(20 + gam.currentLevel * 5);
    }

    if (daysSinceLastActivity >= 7) {
      xpChange = score >= 70 ? Math.round(xpChange * timeMultiplier) : Math.round(xpChange * 0.5);
    }

    // ─── AI Enhancement: Persona-aware XP bonus ─────────────
    try {
      const profile = await StudentProfile.findOne({ studentId }).lean();
      if (profile?.persona) {
        // Encourage at-risk and casual learners more; reward consistent learners
        const personaMultipliers = {
          consistent_learner: 1.15,  // Reward consistency
          explorer: 1.10,            // Encourage breadth
          cramming_learner: 0.95,    // Slightly reduce to discourage cramming
          topic_specialist: 1.05,    // Small bonus for depth
          casual_learner: 1.20,      // Extra encouragement for engagement
          at_risk: 1.25,             // Maximum encouragement to retain
        };
        const multiplier = personaMultipliers[profile.persona] || 1.0;
        xpChange = Math.round(xpChange * multiplier);
      }
    } catch (_) {
      // Non-blocking: persona-aware XP is an enhancement
    }

    const previousLevel = gam.currentLevel;
    const previousXP = gam.totalXP;

    gam.currentLevel = newLevel;
    gam.totalXP = Math.max(0, gam.totalXP + xpChange);
    gam.lastActivityDate = today;
    if (levelChange !== 0) gam.lastLevelChange = today;
    gam.performanceHistory = gam.performanceHistory.slice(-10);

    await gam.save();

    const levelInfo = {
      previousLevel,
      currentLevel: newLevel,
      levelChange,
      reason,
      timeMultiplier: timeMultiplier.toFixed(2),
      daysSinceLastActivity,
      avgRecentScore: Math.round(avgRecentScore),
      xpChange,
      previousXP,
      currentXP: gam.totalXP,
      totalXP: gam.totalXP,
    };

    res.json({
      ok: true,
      levelInfo,
      message:
        levelChange > 0
          ? `ðŸŽ‰ Level Up! You're now Level ${newLevel}!`
          : levelChange < 0
          ? `ðŸ“š Level adjusted to ${newLevel}. Keep practicing!`
          : xpChange < 0
          ? `âš ï¸ Lost ${Math.abs(xpChange)} XP. Focus on improving!`
          : `âœ… Great work! +${xpChange} XP`,
    });
  } catch (err) {
    console.error('âŒ Error updating level:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/gamification/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    const gam = await Gamification.findOne({ studentId }).lean();

    if (!gam) {
      const assessment = await InitialAssessment.findOne({ studentId, completed: true }).lean();
      return res.json({
        ok: true,
        needsAssessment: !assessment,
        gamification: { totalXP: 0, currentLevel: 0, initialLevel: 0, badges: [] },
      });
    }

    const daysSinceLastActivity = gam.lastActivityDate
      ? Math.floor((Date.now() - new Date(gam.lastActivityDate)) / 86400000)
      : 0;

    res.json({
      ok: true,
      needsAssessment: false,
      gamification: {
        totalXP: gam.totalXP,
        currentLevel: gam.currentLevel,
        initialLevel: gam.initialLevel,
        levelProgress: { current: gam.currentLevel, min: LEVEL_CONFIG.MIN_LEVEL, max: LEVEL_CONFIG.MAX_LEVEL },
        nextMilestoneXP: getNextMilestone(gam.totalXP),
        lastLevelChange: gam.lastLevelChange,
        lastActivityDate: gam.lastActivityDate,
        daysSinceLastActivity,
        currentStreak: gam.currentStreak || 0,
        longestStreak: gam.longestStreak || 0,
        badges: gam.badges,
        recentPerformance: gam.performanceHistory.slice(-5),
      },
    });
  } catch (err) {
    console.error('âŒ Error fetching gamification data:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/gamification/track-visit - Track daily site visit for streak
router.post('/track-visit', async (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) {
      return res.status(400).json({ ok: false, error: 'studentId required' });
    }

    let gam = await Gamification.findOne({ studentId });
    if (!gam) {
      // Create gamification record on first visit
      gam = await Gamification.create({ studentId, currentStreak: 1, longestStreak: 1, lastActivityDate: new Date() });
      return res.json({ ok: true, currentStreak: 1, longestStreak: 1, isFirstVisit: true });
    }

    const today = new Date().toISOString().split('T')[0];
    const last = gam.lastActivityDate
      ? new Date(gam.lastActivityDate).toISOString().split('T')[0]
      : null;

    if (!last) {
      gam.currentStreak = 1;
    } else if (last === today) {
      // Already visited today - no change to streak
    } else {
      const diffDays = Math.floor((new Date(today) - new Date(last)) / 86400000);
      if (diffDays === 1) {
        gam.currentStreak = (gam.currentStreak || 0) + 1;
      } else {
        gam.currentStreak = 1; // Streak broken
      }
    }

    gam.longestStreak = Math.max(gam.longestStreak || 0, gam.currentStreak);
    gam.lastActivityDate = today;
    await gam.save();

    res.json({
      ok: true,
      currentStreak: gam.currentStreak,
      longestStreak: gam.longestStreak,
    });
  } catch (err) {
    console.error('Error tracking visit:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
