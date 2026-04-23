const mongoose = require('mongoose');

const progressReportSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      unique: true,
      default: () => `rpt_${Date.now()}`,
    },
    studentId: { type: String, required: true, index: true },
    reportType: {
      type: String,
      enum: ['weekly', 'monthly', 'custom'],
      default: 'weekly',
    },
    period: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    insights: { type: mongoose.Schema.Types.Mixed, default: {} },
    recommendations: [{ type: String }],
    generatedDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProgressReport', progressReportSchema);
