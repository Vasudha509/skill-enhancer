// ...existing code...
const express = require('express');
const router = express.Router();
const { readRange, appendRow } = require('../services/googleSheets');

// GET /api/sheets/test -> read first 20 rows of StudentProfiles
router.get('/test', async (req, res) => {
  try {
    const rows = await readRange('StudentProfiles!A1:F20');
    res.json({ ok: true, rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /api/sheets/append -> append a row to StudentProfiles
// JSON body example: { "row": ["id123","Alice","alice@mail","10","2025-10-30","math,science"] }
router.post('/append', async (req, res) => {
  try {
    const { row } = req.body;
    if (!Array.isArray(row)) return res.status(400).json({ ok: false, error: 'row must be array' });
    const result = await appendRow('StudentProfiles', row);
    res.json({ ok: true, result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

module.exports = router;
// ...existing code...