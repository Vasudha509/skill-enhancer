const jwt = require('jsonwebtoken');

/**
 * Admin-only middleware: verifies JWT and checks role === 'admin'.
 * Token payload must include { adminId, email, name, role }.
 */
function adminAuthMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      ok: false,
      error: 'No token provided. Please log in as admin.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.role || (decoded.role !== 'admin' && decoded.role !== 'superadmin')) {
      return res.status(403).json({
        ok: false,
        error: 'Access denied. Admin privileges required.',
      });
    }

    req.admin = decoded; // { adminId, email, name, role, iat, exp }
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ ok: false, error: 'Token expired. Please log in again.' });
    }
    return res.status(401).json({ ok: false, error: 'Invalid token. Please log in again.' });
  }
}

module.exports = adminAuthMiddleware;
