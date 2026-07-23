// src/routes/users.routes.js
'use strict';

const db = require('../db');
const { hashPassword } = require('../utils/crypto');
const { sendJson } = require('../router');
const { authenticate, requireRole } = require('../middleware/auth');
const { publicUser } = require('./auth.routes');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['admin', 'architect', 'customer'];

// GET /api/users?role=customer  (admin only — this is the "managers can see
// user info" requirement: only the admin role can list/view all users)
function listUsers(req, res) {
  const { role } = req.query;
  let rows;
  if (role) {
    if (!ROLES.includes(role)) return sendJson(res, 400, { error: 'نقش نامعتبر است' });
    rows = db.prepare('SELECT * FROM users WHERE role = ? ORDER BY created_at DESC').all(role);
  } else {
    rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  }
  sendJson(res, 200, { users: rows.map(publicUser) });
}

function getUser(req, res) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return sendJson(res, 404, { error: 'کاربر یافت نشد' });

  // Bundle the user's related projects for a fuller admin view.
  const projects = db.prepare('SELECT * FROM projects WHERE customer_id = ? OR architect_id = ? ORDER BY created_at DESC')
    .all(user.id, user.id);

  sendJson(res, 200, { user: publicUser(user), projects });
}

// POST /api/users — admin creates architect/admin/customer accounts directly
// (this is how architect accounts get created; there is no public
// self-registration for that role).
function createUser(req, res) {
  const { name, email, phone, password, role } = req.body || {};
  if (!name || !email || !password || !role) {
    return sendJson(res, 400, { error: 'نام، ایمیل، رمز عبور و نقش الزامی است' });
  }
  if (!EMAIL_RE.test(email)) return sendJson(res, 400, { error: 'ایمیل معتبر نیست' });
  if (!ROLES.includes(role)) return sendJson(res, 400, { error: 'نقش نامعتبر است' });
  if (String(password).length < 8) return sendJson(res, 400, { error: 'رمز عبور باید حداقل ۸ کاراکتر باشد' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return sendJson(res, 409, { error: 'این ایمیل قبلاً ثبت شده است' });

  const password_hash = hashPassword(password);
  const info = db
    .prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, phone || null, password_hash, role);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  sendJson(res, 201, { user: publicUser(user) });
}

// PATCH /api/users/:id — admin edits name/phone/role, or resets a password.
function updateUser(req, res) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return sendJson(res, 404, { error: 'کاربر یافت نشد' });

  const { name, phone, role, password } = req.body || {};
  if (role && !ROLES.includes(role)) return sendJson(res, 400, { error: 'نقش نامعتبر است' });
  if (password && String(password).length < 8) {
    return sendJson(res, 400, { error: 'رمز عبور باید حداقل ۸ کاراکتر باشد' });
  }

  db.prepare(`
    UPDATE users SET
      name = ?, phone = ?, role = ?,
      password_hash = ?
    WHERE id = ?
  `).run(
    name ?? user.name,
    phone ?? user.phone,
    role ?? user.role,
    password ? hashPassword(password) : user.password_hash,
    user.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  sendJson(res, 200, { user: publicUser(updated) });
}

function deleteUser(req, res) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return sendJson(res, 404, { error: 'کاربر یافت نشد' });
  if (req.user.id === user.id) return sendJson(res, 400, { error: 'نمی‌توانید حساب خودتان را حذف کنید' });

  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  sendJson(res, 200, { ok: true });
}

function register_routes(router) {
  router.get('/api/users', authenticate, requireRole('admin'), listUsers);
  router.get('/api/users/:id', authenticate, requireRole('admin'), getUser);
  router.post('/api/users', authenticate, requireRole('admin'), createUser);
  router.patch('/api/users/:id', authenticate, requireRole('admin'), updateUser);
  router.delete('/api/users/:id', authenticate, requireRole('admin'), deleteUser);
}

module.exports = { register_routes };
