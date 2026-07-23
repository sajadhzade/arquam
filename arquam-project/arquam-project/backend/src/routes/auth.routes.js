// src/routes/auth.routes.js
'use strict';

const db = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../utils/crypto');
const { sendJson } = require('../router');
const { authenticate } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, created_at: u.created_at };
}

function register(req, res) {
  const { name, email, phone, password } = req.body || {};

  if (!name || !email || !password) {
    return sendJson(res, 400, { error: 'نام، ایمیل و رمز عبور الزامی است' });
  }
  if (!EMAIL_RE.test(email)) {
    return sendJson(res, 400, { error: 'ایمیل معتبر نیست' });
  }
  if (String(password).length < 8) {
    return sendJson(res, 400, { error: 'رمز عبور باید حداقل ۸ کاراکتر باشد' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return sendJson(res, 409, { error: 'این ایمیل قبلاً ثبت شده است' });

  // Public registration always creates a customer account.
  // Admin / architect accounts are created by an admin via /api/users.
  const password_hash = hashPassword(password);
  const info = db
    .prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, phone || null, password_hash, 'customer');

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = signToken({ sub: user.id, role: user.role });
  sendJson(res, 201, { token, user: publicUser(user) });
}

function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) return sendJson(res, 400, { error: 'ایمیل و رمز عبور الزامی است' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return sendJson(res, 401, { error: 'ایمیل یا رمز عبور اشتباه است' });
  }

  const token = signToken({ sub: user.id, role: user.role });
  sendJson(res, 200, { token, user: publicUser(user) });
}

function me(req, res) {
  sendJson(res, 200, { user: req.user });
}

function register_routes(router) {
  router.post('/api/auth/register', register);
  router.post('/api/auth/login', login);
  router.get('/api/auth/me', authenticate, me);
}

module.exports = { register_routes, publicUser };
