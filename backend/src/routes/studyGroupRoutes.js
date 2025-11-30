const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');

// Get all public study groups
router.get('/all', async (req, res) => {
  try {
    console.log('📚 Fetching all study groups');
    
    const groups = await readRange('StudyGroups!A2:I');
    
    // ✅ Handle empty results
    if (!groups || groups.length === 0) {
      return res.json({
        ok: true,
        groups: []
      });
    }
    
    const activeGroups = groups
      .filter(row => row && (row[7] === 'true' || row[7] === true || row[7] === 'TRUE')) // ✅ Handle different boolean formats
      .map(row => ({
        groupId: row[0],
        name: row[1],
        groupName: row[1],
        createdBy: row[2],
        description: row[3] || '',
        topic: row[4] || '',
        maxMembers: parseInt(row[5]) || 10,
        memberCount: parseInt(row[6]) || 0,
        isPublic: row[7],
        createdAt: row[8],
        createdDate: row[8],
        activeToday: false
      }));
    
    console.log(`✅ Found ${activeGroups.length} public groups`);
    
    res.json({
      ok: true,
      groups: activeGroups
    });
  } catch (err) {
    console.error('❌ Error fetching study groups:', err);
    res.status(500).json({ 
      ok: false, 
      error: err.message,
      groups: [] // ✅ Always return groups array
    });
  }
});

// Get student's study groups
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📚 Fetching study groups for:', studentId);
    
    const members = await readRange('GroupMembers!A2:E');
    const groups = await readRange('StudyGroups!A2:I');
    
    // ✅ Handle empty results
    if (!members || members.length === 0) {
      return res.json({
        ok: true,
        groups: []
      });
    }
    
    if (!groups || groups.length === 0) {
      return res.json({
        ok: true,
        groups: []
      });
    }
    
    const studentGroups = members
      .filter(row => row && row[2] === studentId) // ✅ Check row exists
      .map(memberRow => {
        const group = groups.find(g => g && g[0] === memberRow[1]); // ✅ Check g exists
        if (!group) return null;
        
        return {
          groupId: group[0],
          name: group[1],
          groupName: group[1],
          description: group[3] || '',
          topic: group[4] || '',
          maxMembers: parseInt(group[5]) || 10,
          memberCount: parseInt(group[6]) || 0,
          isPublic: group[7],
          role: memberRow[3],
          joinedDate: memberRow[4],
          createdAt: group[8],
          activeToday: false
        };
      })
      .filter(g => g !== null);
    
    console.log(`✅ Found ${studentGroups.length} groups for student`);
    
    res.json({
      ok: true,
      groups: studentGroups
    });
  } catch (err) {
    console.error('❌ Error fetching student groups:', err);
    res.status(500).json({ 
      ok: false, 
      error: err.message,
      groups: [] // ✅ Always return groups array
    });
  }
});

// Create new study group
router.post('/create', async (req, res) => {
  try {
    const { studentId, groupName, description, topic, maxMembers, isPublic } = req.body;
    
    if (!studentId || !groupName) {
      return res.status(400).json({
        ok: false,
        error: 'studentId and groupName are required'
      });
    }
    
    console.log('📚 Creating study group:', groupName);
    
    const groupId = `grp_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    
    // Create group with all fields
    await appendRow('StudyGroups', [
      groupId,
      groupName,
      studentId, // createdBy
      description || '',
      topic || '',
      maxMembers || 10,
      1, // initial member count
      isPublic !== false, // default to true if not specified
      today
    ]);
    
    // Add creator as admin member
    const memberId = `mem_${Date.now()}`;
    await appendRow('GroupMembers', [
      memberId,
      groupId,
      studentId,
      'admin',
      today
    ]);
    
    console.log('✅ Study group created:', groupId);
    
    res.json({
      ok: true,
      groupId,
      message: 'Study group created successfully'
    });
  } catch (err) {
    console.error('❌ Error creating study group:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Join study group
router.post('/join', async (req, res) => {
  try {
    const { studentId, groupId } = req.body;
    
    if (!studentId || !groupId) {
      return res.status(400).json({
        ok: false,
        error: 'studentId and groupId are required'
      });
    }
    
    console.log(`📚 Student ${studentId} joining group ${groupId}`);
    
    // Check if already a member
    const members = await readRange('GroupMembers!A2:E');
    const alreadyMember = members.find(row => 
      row[1] === groupId && row[2] === studentId
    );
    
    if (alreadyMember) {
      return res.status(400).json({
        ok: false,
        error: 'Already a member of this group'
      });
    }
    
    // Add as member
    const memberId = `mem_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    
    await appendRow('GroupMembers', [
      memberId,
      groupId,
      studentId,
      'member',
      today
    ]);
    
    // Update member count
    const groups = await readRange('StudyGroups!A2:G');
    const groupIndex = groups.findIndex(row => row[0] === groupId);
    
    if (groupIndex !== -1) {
      const group = groups[groupIndex];
      const newCount = (parseInt(group[4]) || 0) + 1;
      
      await updateRow('StudyGroups', groupIndex + 2, [
        group[0],
        group[1],
        group[2],
        group[3],
        newCount,
        group[5],
        group[6]
      ]);
    }
    
    console.log('✅ Joined study group successfully');
    
    res.json({
      ok: true,
      message: 'Joined study group successfully'
    });
  } catch (err) {
    console.error('❌ Error joining study group:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get group members
router.get('/:groupId/members', async (req, res) => {
  try {
    const { groupId } = req.params;
    
    const members = await readRange('GroupMembers!A2:E');
    const students = await readRange('Students!A2:F');
    
    const groupMembers = members
      .filter(row => row[1] === groupId)
      .map(memberRow => {
        const student = students.find(s => s[0] === memberRow[2]);
        
        return {
          studentId: memberRow[2],
          name: student ? student[1] : 'Unknown',
          email: student ? student[2] : '',
          role: memberRow[3],
          joinedDate: memberRow[4]
        };
      });
    
    res.json({
      ok: true,
      members: groupMembers
    });
  } catch (err) {
    console.error('❌ Error fetching group members:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Post discussion message
router.post('/discussion', async (req, res) => {
  try {
    const { groupId, studentId, message } = req.body;
    
    if (!groupId || !studentId || !message) {
      return res.status(400).json({
        ok: false,
        error: 'groupId, studentId, and message are required'
      });
    }
    
    const discussionId = `disc_${Date.now()}`;
    const timestamp = new Date().toISOString();
    
    await appendRow('GroupDiscussions', [
      discussionId,
      groupId,
      studentId,
      message,
      timestamp,
      0 // initial likes
    ]);
    
    res.json({
      ok: true,
      discussionId,
      message: 'Message posted successfully'
    });
  } catch (err) {
    console.error('❌ Error posting discussion:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get group discussions
router.get('/:groupId/discussions', async (req, res) => {
  try {
    const { groupId } = req.params;
    const limit = parseInt(req.query.limit) || 50;
    
    const discussions = await readRange('GroupDiscussions!A2:F');
    const students = await readRange('Students!A2:F');
    
    const groupDiscussions = discussions
      .filter(row => row[1] === groupId)
      .map(row => {
        const student = students.find(s => s[0] === row[2]);
        
        return {
          discussionId: row[0],
          studentId: row[2],
          studentName: student ? student[1] : 'Unknown',
          message: row[3],
          timestamp: row[4],
          likes: parseInt(row[5]) || 0
        };
      })
      .slice(-limit)
      .reverse();
    
    res.json({
      ok: true,
      discussions: groupDiscussions
    });
  } catch (err) {
    console.error('❌ Error fetching discussions:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;