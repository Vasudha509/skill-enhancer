const express = require('express');
const router = express.Router();
const { appendRow } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');
require('dotenv').config();

router.post('/generate', async (req, res) => {
  try {
    const { studentId, topic, skillLevel, format } = req.body;
    const prompt = `Explain the topic "${topic}" for a student at skill level ${skillLevel}. Provide the explanation in ${format} format.`;
    const content = await getGeminiResponse(prompt);

    await appendRow('LearningContent', [
      `content_${Date.now()}`,
      studentId,
      topic,
      content,
      new Date().toISOString()
    ]);

    res.json({ ok: true, content });
  } catch (err) {
    console.error('Gemini learning content error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;