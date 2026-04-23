const express = require('express');
const router = express.Router();
const StudyGroup = require('../models/StudyGroup');
const Discussion = require('../models/Discussion');

// GET /api/study-groups/all
router.get('/all', async (req, res) => {
  try {
    const groups = await StudyGroup.find({ isPublic: true }).lean();
    res.json({
      ok: true,
      groups: groups.map((g) => ({
        groupId: g.groupId, name: g.name, groupName: g.name,
        createdBy: g.createdBy, description: g.description, topic: g.topic,
        maxMembers: g.maxMembers, memberCount: g.members.length,
        isPublic: g.isPublic, createdAt: g.createdAt, activeToday: false,
      })),
    });
  } catch (err) {
    console.error('âŒ Error fetching study groups:', err);
    res.status(500).json({ ok: false, error: 'Internal server error', groups: [] });
  }
});

// GET /api/study-groups/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const groups = await StudyGroup.find({ 'members.studentId': studentId }).lean();
    res.json({
      ok: true,
      groups: groups.map((g) => {
        const mem = g.members.find((m) => m.studentId === studentId);
        return {
          groupId: g.groupId, name: g.name, groupName: g.name,
          description: g.description, topic: g.topic,
          maxMembers: g.maxMembers, memberCount: g.members.length,
          isPublic: g.isPublic, role: mem?.role || 'member',
          joinedDate: mem?.joinedDate, createdAt: g.createdAt, activeToday: false,
        };
      }),
    });
  } catch (err) {
    console.error('âŒ Error fetching student groups:', err);
    res.status(500).json({ ok: false, error: 'Internal server error', groups: [] });
  }
});

// POST /api/study-groups/create
router.post('/create', async (req, res) => {
  try {
    const { studentId, groupName, description, topic, maxMembers, isPublic } = req.body;
    if (!studentId || !groupName) return res.status(400).json({ ok: false, error: 'studentId and groupName are required' });

    const group = await StudyGroup.create({
      groupId: `grp_${Date.now()}`,
      name: groupName, createdBy: studentId,
      description: description || '', topic: topic || '',
      maxMembers: maxMembers || 10,
      isPublic: isPublic !== false,
      members: [{ studentId, role: 'admin', joinedDate: new Date().toISOString().split('T')[0] }],
    });

    res.json({ ok: true, groupId: group.groupId, message: 'Study group created successfully' });
  } catch (err) {
    console.error('âŒ Error creating study group:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/study-groups/join
router.post('/join', async (req, res) => {
  try {
    const { studentId, groupId } = req.body;
    if (!studentId || !groupId) return res.status(400).json({ ok: false, error: 'studentId and groupId are required' });

    const group = await StudyGroup.findOne({ groupId });
    if (!group) return res.status(404).json({ ok: false, error: 'Group not found' });

    if (group.members.some((m) => m.studentId === studentId)) {
      return res.status(400).json({ ok: false, error: 'Already a member of this group' });
    }

    group.members.push({ studentId, role: 'member', joinedDate: new Date().toISOString().split('T')[0] });
    await group.save();

    res.json({ ok: true, message: 'Joined study group successfully' });
  } catch (err) {
    console.error('âŒ Error joining study group:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/study-groups/:groupId/members
router.get('/:groupId/members', async (req, res) => {
  try {
    const group = await StudyGroup.findOne({ groupId: req.params.groupId }).lean();
    if (!group) return res.status(404).json({ ok: false, error: 'Group not found' });

    res.json({ ok: true, members: group.members });
  } catch (err) {
    console.error('âŒ Error fetching group members:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/study-groups/discussion
router.post('/discussion', async (req, res) => {
  try {
    const { groupId, studentId, message } = req.body;
    if (!groupId || !studentId || !message) {
      return res.status(400).json({ ok: false, error: 'groupId, studentId, and message are required' });
    }

    const disc = await Discussion.create({
      discussionId: `disc_${Date.now()}`, groupId, studentId, message,
    });

    res.json({ ok: true, discussionId: disc.discussionId, message: 'Message posted successfully' });
  } catch (err) {
    console.error('âŒ Error posting discussion:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// GET /api/study-groups/:groupId/discussions
router.get('/:groupId/discussions', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const discussions = await Discussion.find({ groupId: req.params.groupId })
      .sort({ createdAt: -1 }).limit(limit).lean();

    res.json({ ok: true, discussions: discussions.reverse() });
  } catch (err) {
    console.error('âŒ Error fetching discussions:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
