// src/middleware/auth.js
'use strict';

const db = require('../db');
const { verifyToken } = require('../utils/crypto');
const { sendJson } = require('../router');

/** Verifies the Bearer token and attaches the current user to req.user. */
function authenticate(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return sendJson(res, 401, { error: 'ورود لازم است' });

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    return sendJson(res, 401, { error: err.message });
  }

  const user = db.prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?').get(payload.sub);
  if (!user) return sendJson(res, 401, { error: 'کاربر یافت نشد' });

  req.user = user;
  next();
}

/** Restricts a route to one or more roles, e.g. requireRole('admin'). */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendJson(res, 403, { error: 'دسترسی غیرمجاز است' });
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
