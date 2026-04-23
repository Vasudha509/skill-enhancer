const jwt = require('jsonwebtoken');

/**
 * Middleware that verifies the JWT token from the Authorization header.
 * Attaches decoded user payload to req.user if valid.
 *
 * Frontend must send:  Authorization: Bearer <token>
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      ok: false,
      error: 'No token provided. Please log in.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role && (decoded.role === 'admin' || decoded.role === 'superadmin')) {
      return res.status(403).json({
        ok: false,
        error: 'Access denied. Student authentication is required.',
      });
    }

    const studentId = String(decoded.studentId || decoded.id || decoded._id || '').trim();
    if (!studentId) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid token payload. Please log in again.',
      });
    }

    req.user = {
      ...decoded,
      studentId,
    }; // { studentId, email, name, iat, exp }

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ ok: false, error: 'Token expired. Please log in again.' });
    }
    return res.status(401).json({ ok: false, error: 'Invalid token. Please log in again.' });
  }
}

module.exports = authMiddleware;
