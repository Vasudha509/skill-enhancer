const { readRange, updateRange } = require('./googleSheets');

// Exponential scoring logic
function calculateNewLevel(currentLevel, correctStreak, wrongStreak) {
  let newLevel = currentLevel;
  if (correctStreak > 0) {
    newLevel += Math.floor(1 * Math.pow(2, correctStreak));
  }
  if (wrongStreak > 0) {
    newLevel -= Math.floor(1 * Math.pow(2, wrongStreak));
    if (newLevel < 0) newLevel = 0;
  }
  return newLevel;
}

async function updateSkillLevel(studentId, subject, correctStreak, wrongStreak) {
  // Read all skill levels
  const rows = await readRange('SkillLevels!A2:F');
  let rowIndex = -1;
  let currentLevel = 0;
  rows.forEach((row, idx) => {
    if (row[0] === studentId && row[1] === subject) {
      rowIndex = idx + 2; // +2 for header and 1-based index
      currentLevel = parseInt(row[2]) || 0;
    }
  });

  const newLevel = calculateNewLevel(currentLevel, correctStreak, wrongStreak);
  const now = new Date().toISOString();

  if (rowIndex > 1) {
    // Update existing row
    await updateRange(`SkillLevels!C${rowIndex}:F${rowIndex}`, [[
      newLevel, now, correctStreak, wrongStreak
    ]]);
  } else {
    // Add new row (not found)
    // You may want to use appendRow here if not found
  }
  return newLevel;
}

module.exports = {
  calculateNewLevel,
  updateSkillLevel,
};