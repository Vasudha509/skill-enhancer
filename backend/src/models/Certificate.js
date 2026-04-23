const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      unique: true,
      default: () => `cert_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    certificateType: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    verificationCode: {
      type: String,
      unique: true,
      default: () =>
        `SSE-${new Date().getFullYear()}-${Math.random()
          .toString(36)
          .substring(2, 10)
          .toUpperCase()}`,
    },
    dateEarned: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Certificate', certificateSchema);
