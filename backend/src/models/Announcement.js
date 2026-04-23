const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    announcementId: {
      type: String,
      unique: true,
      default: () => `ANN_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    },
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      maxlength: 2000,
    },
    type: {
      type: String,
      enum: ['info', 'warning', 'quiz_live', 'quiz_closed', 'general'],
      default: 'general',
    },
    targetAudience: {
      type: String,
      enum: ['all', 'specific'],
      default: 'all',
    },
    targetStudentIds: [{
      type: String,
    }],
    relatedQuizCode: {
      type: String,
      default: '',
    },
    createdBy: {
      type: String, // adminId
      required: true,
    },
    createdByName: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    readBy: [{
      studentId: String,
      readAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);

announcementSchema.index({ createdAt: -1 });
announcementSchema.index({ isActive: 1 });
announcementSchema.index({ targetAudience: 1 });

module.exports = mongoose.model('Announcement', announcementSchema);
