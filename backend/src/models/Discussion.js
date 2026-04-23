const mongoose = require('mongoose');

const discussionSchema = new mongoose.Schema(
  {
    discussionId: {
      type: String,
      unique: true,
      default: () => `disc_${Date.now()}`,
    },
    groupId: { type: String, required: true, index: true },
    studentId: { type: String, required: true },
    studentName: { type: String, default: 'Unknown' },
    message: {
      type: String,
      required: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    likes: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Discussion', discussionSchema);
