const express = require('express');
const router = express.Router();
const AdminActivityLog = require('../models/AdminActivityLog');

// ─── GET /api/admin/activity-logs — Paginated activity logs ──
router.get('/', async (req, res) => {
  try {
    const { action, targetType, adminId, search, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (action) filter.action = action;
    if (targetType) filter.targetType = targetType;
    if (adminId) filter.adminId = adminId;
    if (search) {
      filter.$or = [
        { description: { $regex: search, $options: 'i' } },
        { adminName: { $regex: search, $options: 'i' } },
        { targetId: { $regex: search, $options: 'i' } },
      ];
    }

    const [logs, total] = await Promise.all([
      AdminActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      AdminActivityLog.countDocuments(filter),
    ]);

    res.json({
      ok: true,
      logs,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('Activity log fetch error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to fetch activity logs.' });
  }
});

module.exports = router;
