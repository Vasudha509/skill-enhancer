const express = require('express');
const router = express.Router();
const { getGeminiResponse } = require('../services/gemini');

// POST /api/learning/generate
router.post('/generate', async (req, res) => {
  try {
    const { studentId, topic, skillLevel, format } = req.body;
    if (!topic) return res.status(400).json({ ok: false, error: 'topic is required' });

    const prompt = `Explain the topic "${topic}" for a student at skill level ${skillLevel || 'intermediate'}. Provide the explanation in ${format || 'text'} format.`;

    let content;
    try {
      content = await getGeminiResponse(prompt);
    } catch (_) {
      content = getFallbackLearningContent(topic, skillLevel);
    }

    res.json({ ok: true, content });
  } catch (err) {
    console.error('Learning content error:', err);
    res.json({ ok: true, content: getFallbackLearningContent(req.body.topic, req.body.skillLevel) });
  }
});

// -- FALLBACK HELPER --------------------------------------------------------
function getFallbackLearningContent(topic, skillLevel) {
  const t = topic || 'this topic';
  const level = skillLevel || 'intermediate';
  return `# ${t}\n\n` +
    `## Overview\n` +
    `${t} is an important concept in computer science and programming. ` +
    `As a ${level} learner, you should focus on understanding the core principles before moving to advanced applications.\n\n` +
    `## Key Concepts\n` +
    `1. **Fundamentals**: Start with the basic building blocks of ${t}.\n` +
    `2. **Practical Application**: Apply concepts through hands-on coding exercises.\n` +
    `3. **Problem Solving**: Use ${t} to solve real-world problems.\n` +
    `4. **Best Practices**: Follow industry standards and clean code principles.\n\n` +
    `## Recommended Next Steps\n` +
    `- Take a quiz on ${t} to test your understanding\n` +
    `- Practice coding exercises related to ${t}\n` +
    `- Review documentation and tutorials online\n` +
    `- Build a small project incorporating ${t}\n\n` +
    `*Note: Detailed AI-generated content is temporarily unavailable. The above is a helpful summary to get you started. Please try again later for a comprehensive explanation.*`;
}

module.exports = router;
