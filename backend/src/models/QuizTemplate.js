const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: [{ type: String }],
    correctAnswer: { type: Number, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const quizTemplateSchema = new mongoose.Schema(
  {
    templateId: {
      type: String,
      unique: true,
      default: () => `tmpl_${Date.now()}`,
    },
    createdBy: { type: String, required: true },
    templateName: { type: String, required: true, trim: true },
    topic: { type: String, required: true },
    difficulty: { type: String, default: 'intermediate' },
    questions: [quizQuestionSchema],
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QuizTemplate', quizTemplateSchema);
