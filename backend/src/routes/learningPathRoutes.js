const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');
require('dotenv').config();

// ✅ NEW: Get learning path by pathId
router.get('/path/:pathId', async (req, res) => {
  try {
    const { pathId } = req.params;
    
    console.log('🎯 Fetching learning path by pathId:', pathId);
    
    // Get learning paths
    const paths = await readRange('LearningPaths!A2:G');
    const pathData = paths.find(row => row[0] === pathId); // Column A = Path ID
    
    if (!pathData) {
      return res.status(404).json({ 
        ok: false, 
        error: 'Learning path not found' 
      });
    }
    
    // Parse topics (stored as JSON string)
    const topics = JSON.parse(pathData[4] || '[]');
    const completedTopics = JSON.parse(pathData[5] || '[]');
    
    // Get topic details from catalog (optional - falls back to basic info)
    let topicDetails;
    try {
      const catalog = await readRange('TopicCatalog!A2:F');
      topicDetails = topics.map((topicName, index) => {
        const topic = catalog.find(row => row[1] === topicName);
        return {
          name: topicName,
          description: topic ? topic[2] : `Learn about ${topicName}`,
          difficulty: topic ? topic[3] : 'beginner',
          estimatedHours: topic ? topic[5] : '2-3',
          completed: completedTopics.includes(topicName),
          resources: topic ? [
            {
              title: `${topicName} Tutorial`,
              type: 'article',
              url: `https://www.google.com/search?q=${encodeURIComponent(topicName + ' tutorial')}`
            }
          ] : []
        };
      });
    } catch (err) {
      console.log('⚠️ Topic catalog not found, using basic info');
      topicDetails = topics.map(topicName => ({
        name: topicName,
        description: `Learn about ${topicName}`,
        difficulty: 'beginner',
        estimatedHours: '2-3',
        completed: completedTopics.includes(topicName),
        resources: []
      }));
    }
    
    const progress = topics.length > 0 
      ? Math.round((completedTopics.length / topics.length) * 100) 
      : 0;
    
    res.json({
      ok: true,
      path: {
        pathId: pathData[0],
        studentId: pathData[1],
        goal: pathData[2],
        currentLevel: pathData[3],
        difficulty: pathData[3], // Use current level as difficulty
        topics: topicDetails,
        progress,
        completedCount: completedTopics.length,
        totalCount: topics.length,
        createdAt: pathData[6]
      }
    });
  } catch (err) {
    console.error('❌ Error fetching learning path by pathId:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get student's learning path (existing route - keep as is)
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📚 Fetching learning path for:', studentId);
    
    // Get learning paths
    const paths = await readRange('LearningPaths!A2:G');
    const studentPath = paths.find(row => row[1] === studentId);
    
    if (!studentPath) {
      return res.json({ 
        ok: true, 
        hasPath: false,
        message: 'No learning path found. Please create one.' 
      });
    }
    
    // Parse topics (stored as JSON string)
    const topics = JSON.parse(studentPath[4] || '[]');
    const completedTopics = JSON.parse(studentPath[5] || '[]');
    
    // Get topic details from catalog
    const catalog = await readRange('TopicCatalog!A2:F');
    const topicDetails = topics.map(topicName => {
      const topic = catalog.find(row => row[1] === topicName);
      return {
        name: topicName,
        difficulty: topic ? topic[3] : 'beginner',
        estimatedHours: topic ? topic[5] : '2',
        completed: completedTopics.includes(topicName)
      };
    });
    
    const progress = Math.round((completedTopics.length / topics.length) * 100);
    
    res.json({
      ok: true,
      hasPath: true,
      path: {
        pathId: studentPath[0],
        goal: studentPath[2],
        currentLevel: studentPath[3],
        topics: topicDetails,
        progress,
        completedCount: completedTopics.length,
        totalCount: topics.length
      }
    });
  } catch (err) {
    console.error('❌ Error fetching learning path:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Create new learning path (AI-powered)
router.post('/create', async (req, res) => {
  try {
    const { studentId, goal, currentLevel, interests } = req.body;
    
    if (!studentId || !goal) {
      return res.status(400).json({ 
        ok: false, 
        error: 'studentId and goal are required' 
      });
    }
    
    console.log('🤖 Generating learning path with AI...');
    
    // Use Gemini AI to generate personalized path
    const prompt = `You are an expert education consultant. Create a personalized learning path.

Goal: ${goal}
Current Level: ${currentLevel || 'beginner'}
Interests: ${interests || 'general'}

Generate a learning path with 8-12 topics in logical order, from basics to advanced.
Return ONLY a valid JSON array of topic names, no markdown, no explanations:

["Topic 1", "Topic 2", "Topic 3", ...]

Example for "Learn Python":
["Variables and Data Types", "Control Flow (If/Else)", "Loops (For/While)", "Functions", "Lists and Tuples", "Dictionaries", "File Handling", "Object-Oriented Programming", "Error Handling", "Modules and Packages"]

Now generate for: ${goal}`;

    const aiResponse = await getGeminiResponse(prompt);
    
    // Clean AI response
    let cleanedResponse = aiResponse.trim();
    if (cleanedResponse.startsWith('```json')) {
      cleanedResponse = cleanedResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    } else if (cleanedResponse.startsWith('```')) {
      cleanedResponse = cleanedResponse.replace(/```\n?/g, '');
    }
    
    // Parse topics
    let topics;
    try {
      topics = JSON.parse(cleanedResponse);
    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', cleanedResponse);
      // Fallback: use default topics
      topics = [
        "Introduction and Basics",
        "Core Concepts",
        "Intermediate Topics",
        "Advanced Features",
        "Real-World Projects",
        "Best Practices"
      ];
    }
    
    // Create path ID
    const pathId = `path_${Date.now()}`;
    const createdDate = new Date().toISOString().split('T')[0];
    
    // Save to Google Sheets
    await appendRow('LearningPaths', [
      pathId,
      studentId,
      goal,
      currentLevel || 'beginner',
      JSON.stringify(topics),
      JSON.stringify([]), // empty completed topics
      createdDate
    ]);
    
    console.log('✅ Learning path created successfully');
    
    res.json({
      ok: true,
      pathId,
      topics,
      message: 'Learning path created successfully!'
    });
  } catch (err) {
    console.error('❌ Error creating learning path:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Mark topic as completed
router.post('/complete-topic', async (req, res) => {
  try {
    const { studentId, pathId, topicName } = req.body;
    
    console.log('✅ Completing topic:', { studentId, pathId, topicName });
    
    // Get learning paths
    const paths = await readRange('LearningPaths!A2:G');
    const pathIndex = paths.findIndex(row => row[0] === pathId && row[1] === studentId);
    
    if (pathIndex === -1) {
      return res.status(404).json({ ok: false, error: 'Path not found' });
    }
    
    const pathData = paths[pathIndex];
    const completedTopics = JSON.parse(pathData[5] || '[]');
    
    // Add topic to completed if not already there
    if (!completedTopics.includes(topicName)) {
      completedTopics.push(topicName);
      
      // Update sheet (Column F = CompletedTopics)
      await updateRow('LearningPaths', pathIndex + 2, [
        pathData[0], // pathId
        pathData[1], // studentId
        pathData[2], // goal
        pathData[3], // currentLevel
        pathData[4], // topics
        JSON.stringify(completedTopics), // ✅ Updated completed topics
        pathData[6] // createdAt
      ]);
      
      const topics = JSON.parse(pathData[4] || '[]');
      const progress = topics.length > 0 
        ? Math.round((completedTopics.length / topics.length) * 100) 
        : 0;
      
      console.log('✅ Topic marked complete, progress:', progress);
      
      return res.json({ 
        ok: true, 
        progress,
        completedCount: completedTopics.length,
        message: 'Topic completed successfully' 
      });
    } else {
      return res.json({ 
        ok: true, 
        message: 'Topic already completed',
        progress: Math.round((completedTopics.length / JSON.parse(pathData[4] || '[]').length) * 100)
      });
    }
  } catch (err) {
    console.error('❌ Error completing topic:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ✅ ADD THIS - Get student's learning paths (alias for dashboard)
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    console.log('🎯 Fetching learning paths for:', studentId);

    const { readRange } = require('../services/googleSheets');
    const rows = await readRange('LearningPaths!A2:G');
    
    const paths = rows
      .filter(row => row[1] === studentId) // Column B = Student ID
      .map(row => {
        const topics = row[4] ? JSON.parse(row[4]) : [];
        const completedTopics = row[5] ? JSON.parse(row[5]) : [];
        const progress = topics.length > 0 ? Math.round((completedTopics.length / topics.length) * 100) : 0;
        
        return {
          id: row[0],
          goal: row[2],
          currentLevel: row[3],
          progress,
          totalSteps: topics.length,
          completedSteps: completedTopics.length,
          status: progress === 100 ? 'completed' : 'active',
          createdAt: row[6]
        };
      });

    console.log(`✅ Found ${paths.length} learning paths`);
    res.json({ ok: true, paths });
  } catch (err) {
    console.error('❌ Error fetching learning paths:', err.message);
    res.json({ ok: true, paths: [] }); // Return empty array
  }
});

module.exports = router;