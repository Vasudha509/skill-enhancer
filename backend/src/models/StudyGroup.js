const mongoose = require('mongoose');

const studyGroupSchema = new mongoose.Schema(
  {
    groupId: {
      type: String,
      unique: true,
      default: () => `grp_${Date.now()}`,
    },
    name: { type: String, required: true, trim: true },
    createdBy: { type: String, required: true },
    description: { type: String, default: '' },
    topic: { type: String, default: '' },
    maxMembers: { type: Number, default: 10 },
    isPublic: { type: Boolean, default: true },
    members: [
      {
        studentId: { type: String, required: true },
        role: { type: String, enum: ['admin', 'member'], default: 'member' },
        joinedDate: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

// Virtual for member count
studyGroupSchema.virtual('memberCount').get(function () {
  return this.members.length;
});

studyGroupSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('StudyGroup', studyGroupSchema);
