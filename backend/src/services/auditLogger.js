const AdminActivityLog = require('../models/AdminActivityLog');

/**
 * Log an admin action for audit trail.
 *
 * @param {Object} params
 * @param {string} params.adminId
 * @param {string} params.adminName
 * @param {string} params.action       - one of the enum values in AdminActivityLog
 * @param {string} [params.targetType] - 'quiz' | 'student' | 'admin' | 'system' | 'announcement'
 * @param {string} [params.targetId]
 * @param {string} [params.description]
 * @param {Object} [params.metadata]
 * @param {string} [params.ipAddress]
 */
async function logAdminAction({
  adminId,
  adminName = '',
  action,
  targetType = 'system',
  targetId = '',
  description = '',
  metadata = {},
  ipAddress = '',
}) {
  try {
    await AdminActivityLog.create({
      adminId,
      adminName,
      action,
      targetType,
      targetId,
      description,
      metadata,
      ipAddress,
    });
  } catch (err) {
    // Never let audit logging break the main request
    console.error('⚠️ Audit log write failed:', err.message);
  }
}

module.exports = { logAdminAction };
