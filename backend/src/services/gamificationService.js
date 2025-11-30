const { appendRow, readRange, updateRow } = require('./googleSheets');

// XP thresholds for each level
const LEVEL_THRESHOLDS = [
  0,     // Level 1
  100,   // Level 2
  250,   // Level 3
  500,   // Level 4
  1000,  // Level 5
  2000,  // Level 6
  3500,  // Level 7
  5500,  // Level 8
  8000,  // Level 9
  11000  // Level 10
];

// Rank names based on level
const RANKS = [
  { level: 1, name: 'Novice Learner', icon: '🌱' },
  { level: 2, name: 'Curious Student', icon: '📚' },
  { level: 3, name: 'Bronze Scholar', icon: '🥉' },
  { level: 4, name: 'Silver Scholar', icon: '🥈' },
  { level: 5, name: 'Gold Scholar', icon: '🥇' },
  { level: 6, name: 'Knowledge Seeker', icon: '🔍' },
  { level: 7, name: 'Wisdom Warrior', icon: '⚔️' },
  { level: 8, name: 'Master Mind', icon: '🧠' },
  { level: 9, name: 'Grand Master', icon: '👑' },
  { level: 10, name: 'Legendary Scholar', icon: '🌟' }
];

// Badge definitions
const BADGE_DEFINITIONS = {
  first_quiz: { name: 'First Quiz', icon: '🎯', description: 'Complete your first quiz' },
  quiz_master: { name: 'Quiz Master', icon: '🏆', description: 'Complete 10 quizzes' },
  perfect_score: { name: 'Perfect Score', icon: '💯', description: 'Get 100% on a quiz' },
  week_warrior: { name: 'Week Warrior', icon: '🔥', description: 'Maintain 7-day streak' },
  month_master: { name: 'Month Master', icon: '📅', description: 'Maintain 30-day streak' },
  early_bird: { name: 'Early Bird', icon: '🌅', description: 'Complete 5 morning sessions' },
  night_owl: { name: 'Night Owl', icon: '🦉', description: 'Complete 5 evening sessions' },
  fast_learner: { name: 'Fast Learner', icon: '⚡', description: 'Complete 5 topics in one day' },
  comeback_kid: { name: 'Comeback Kid', icon: '💪', description: 'Improve weak area by 30%' },
  path_completer: { name: 'Path Completer', icon: '🛤️', description: 'Complete a learning path' }
};

// Get or create student XP record
async function getStudentXP(studentId) {
  try {
    const xpData = await readRange('StudentXP!A2:F');
    const studentXP = xpData.find(row => row[1] === studentId);

    if (studentXP) {
      return {
        xpId: studentXP[0],
        studentId: studentXP[1],
        totalXP: parseInt(studentXP[2]) || 0,
        level: parseInt(studentXP[3]) || 1,
        rank: studentXP[4] || 'Novice Learner',
        lastUpdated: studentXP[5]
      };
    }

    // Create new XP record
    const xpId = `xp_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];

    await appendRow('StudentXP', [
      xpId,
      studentId,
      0, // totalXP
      1, // level
      'Novice Learner', // rank
      today
    ]);

    return {
      xpId,
      studentId,
      totalXP: 0,
      level: 1,
      rank: 'Novice Learner',
      lastUpdated: today
    };
  } catch (err) {
    console.error('Error getting student XP:', err);
    throw err;
  }
}

// Calculate level from XP
function calculateLevel(totalXP) {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (totalXP >= LEVEL_THRESHOLDS[i]) {
      return i + 1;
    }
  }
  return 1;
}

// Get rank for level
function getRankForLevel(level) {
  const rank = RANKS.find(r => r.level === level) || RANKS[0];
  return rank.name;
}

// Award XP to student
async function awardXP(studentId, action, xpAmount, description) {
  try {
    console.log(`🎮 Awarding ${xpAmount} XP to ${studentId} for: ${action}`);

    // Get current XP
    const currentXP = await getStudentXP(studentId);
    const newTotalXP = currentXP.totalXP + xpAmount;
    const oldLevel = currentXP.level;
    const newLevel = calculateLevel(newTotalXP);
    const newRank = getRankForLevel(newLevel);
    const today = new Date().toISOString().split('T')[0];

    // Update StudentXP
    const xpData = await readRange('StudentXP!A2:F');
    const xpIndex = xpData.findIndex(row => row[1] === studentId);

    if (xpIndex !== -1) {
      await updateRow('StudentXP', xpIndex + 2, [
        currentXP.xpId,
        studentId,
        newTotalXP,
        newLevel,
        newRank,
        today
      ]);
    }

    // Log XP history
    const historyId = `hist_${Date.now()}`;
    await appendRow('XPHistory', [
      historyId,
      studentId,
      action,
      xpAmount,
      today,
      description
    ]);

    // Check for level up
    const leveledUp = newLevel > oldLevel;
    if (leveledUp) {
      console.log(`🎉 LEVEL UP! ${studentId} reached level ${newLevel}`);
    }

    // Check for badges
    await checkAndAwardBadges(studentId, action, newTotalXP);

    return {
      success: true,
      xpEarned: xpAmount,
      totalXP: newTotalXP,
      level: newLevel,
      rank: newRank,
      leveledUp,
      oldLevel
    };
  } catch (err) {
    console.error('Error awarding XP:', err);
    throw err;
  }
}

// Check and award badges
async function checkAndAwardBadges(studentId, action, totalXP) {
  try {
    const badges = await readRange('Badges!A2:G');
    const studentBadges = badges.filter(row => row[1] === studentId);
    const badgeNames = studentBadges.map(row => row[2]);

    // Get quiz history for badge checks
    const quizHistory = await readRange('QuizHistory!A2:H');
    const studentQuizzes = quizHistory.filter(row => row[1] === studentId);

    // Get streaks
    const streaks = await readRange('DailyStreaks!A2:E');
    const studentStreak = streaks.find(row => row[1] === studentId);
    const currentStreak = studentStreak ? parseInt(studentStreak[2]) : 0;

    // Badge: First Quiz
    if (action === 'quiz_complete' && !badgeNames.includes('First Quiz')) {
      await awardBadge(studentId, 'first_quiz');
    }

    // Badge: Quiz Master (10 quizzes)
    if (studentQuizzes.length >= 10 && !badgeNames.includes('Quiz Master')) {
      await awardBadge(studentId, 'quiz_master');
    }

    // Badge: Perfect Score
    if (action === 'quiz_perfect' && !badgeNames.includes('Perfect Score')) {
      await awardBadge(studentId, 'perfect_score');
    }

    // Badge: Week Warrior (7-day streak)
    if (currentStreak >= 7 && !badgeNames.includes('Week Warrior')) {
      await awardBadge(studentId, 'week_warrior');
    }

    // Badge: Month Master (30-day streak)
    if (currentStreak >= 30 && !badgeNames.includes('Month Master')) {
      await awardBadge(studentId, 'month_master');
    }

    // Badge: Path Completer
    if (action === 'path_complete' && !badgeNames.includes('Path Completer')) {
      await awardBadge(studentId, 'path_completer');
    }
  } catch (err) {
    console.error('Error checking badges:', err);
  }
}

// Award a badge
async function awardBadge(studentId, badgeKey) {
  try {
    const badgeInfo = BADGE_DEFINITIONS[badgeKey];
    if (!badgeInfo) return;

    const badgeId = `badge_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];

    await appendRow('Badges', [
      badgeId,
      studentId,
      badgeInfo.name,
      'achievement',
      badgeInfo.description,
      today,
      badgeInfo.icon
    ]);

    console.log(`🏅 Badge awarded: ${badgeInfo.name} to ${studentId}`);
  } catch (err) {
    console.error('Error awarding badge:', err);
  }
}

// Get student badges
async function getStudentBadges(studentId) {
  try {
    const badges = await readRange('Badges!A2:G');
    return badges
      .filter(row => row[1] === studentId)
      .map(row => ({
        badgeId: row[0],
        badgeName: row[2],
        badgeType: row[3],
        description: row[4],
        earnedDate: row[5],
        icon: row[6]
      }));
  } catch (err) {
    console.error('Error getting badges:', err);
    return [];
  }
}

// Get leaderboard
async function getLeaderboard(limit = 10) {
  try {
    const xpData = await readRange('StudentXP!A2:F');
    const students = await readRange('Students!A2:F');

    const leaderboard = xpData
      .map(row => {
        const student = students.find(s => s[0] === row[1]);
        return {
          studentId: row[1],
          name: student ? student[1] : 'Unknown',
          totalXP: parseInt(row[2]) || 0,
          level: parseInt(row[3]) || 1,
          rank: row[4]
        };
      })
      .sort((a, b) => b.totalXP - a.totalXP)
      .slice(0, limit);

    return leaderboard;
  } catch (err) {
    console.error('Error getting leaderboard:', err);
    return [];
  }
}

// Get XP progress for next level
function getXPProgress(currentXP, currentLevel) {
  const currentThreshold = LEVEL_THRESHOLDS[currentLevel - 1] || 0;
  const nextThreshold = LEVEL_THRESHOLDS[currentLevel] || LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  
  const xpInCurrentLevel = currentXP - currentThreshold;
  const xpNeededForNextLevel = nextThreshold - currentThreshold;
  const progressPercentage = Math.min(100, Math.round((xpInCurrentLevel / xpNeededForNextLevel) * 100));

  return {
    currentLevelXP: xpInCurrentLevel,
    xpNeededForNextLevel: xpNeededForNextLevel,
    progressPercentage,
    nextLevelThreshold: nextThreshold
  };
}

module.exports = {
  getStudentXP,
  awardXP,
  getStudentBadges,
  getLeaderboard,
  calculateLevel,
  getRankForLevel,
  getXPProgress,
  LEVEL_THRESHOLDS,
  RANKS
};