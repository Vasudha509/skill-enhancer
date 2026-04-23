const mongoose = require('mongoose');

const adminActivityLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: String,
      required: true,
      index: true,
    },
    adminName: {
      type: String,
      default: '',
    },
    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN',
        'LOGOUT',
        'QUIZ_CREATED',
        'QUIZ_UPDATED',
        'QUIZ_ACTIVATED',
        'QUIZ_CLOSED',
        'QUIZ_DELETED',
        'QUIZ_DUPLICATED',
        'QUIZ_BULK_UPLOAD',
        'QUIZ_RESULTS_EXPORTED',
        'STUDENT_SUSPENDED',
        'STUDENT_ACTIVATED',
        'STUDENT_LEVEL_RESET',
        'ANNOUNCEMENT_SENT',
        'SETTINGS_UPDATED',
        'ADMIN_REGISTERED',
      ],
    },
    targetType: {
      type: String,
      enum: ['quiz', 'student', 'admin', 'system', 'announcement'],
      default: 'system',
    },
    targetId: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

adminActivityLogSchema.index({ createdAt: -1 });
adminActivityLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('AdminActivityLog', adminActivityLogSchema);
