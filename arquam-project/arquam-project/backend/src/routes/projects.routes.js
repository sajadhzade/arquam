// src/routes/projects.routes.js
'use strict';

const db = require('../db');
const { sendJson } = require('../router');
const { authenticate, requireRole } = require('../middleware/auth');

const STATUSES = ['new', 'in_review', 'assigned', 'in_progress', 'done', 'cancelled'];

function withPeople(row) {
  const customer = row.customer_id
    ? db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(row.customer_id)
    : null;
  const architect = row.architect_id
    ? db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(row.architect_id)
    : null;
  return { ...row, customer, architect };
}

// POST /api/projects — a logged-in customer submits a project/consultation request.
function createProject(req, res) {
  if (req.user.role !== 'customer') {
    return sendJson(res, 403, { error: 'فقط مشتریان می‌توانند درخواست پروژه ثبت کنند' });
  }
  const { project_type, area, budget, message } = req.body || {};
  const info = db.prepare(`
    INSERT INTO projects (customer_id, project_type, area, budget, message)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, project_type || null, area || null, budget || null, message || null);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid);
  sendJson(res, 201, { project: withPeople(project) });
}

// GET /api/projects — role-based visibility:
//   admin      -> every project (this is the "managers see everything" rule)
//   architect  -> only projects assigned to them
//   customer   -> only their own submitted projects
function listProjects(req, res) {
  let rows;
  if (req.user.role === 'admin') {
    rows = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  } else if (req.user.role === 'architect') {
    rows = db.prepare('SELECT * FROM projects WHERE architect_id = ? ORDER BY created_at DESC').all(req.user.id);
  } else {
    rows = db.prepare('SELECT * FROM projects WHERE customer_id = ? ORDER BY created_at DESC').all(req.user.id);
  }
  sendJson(res, 200, { projects: rows.map(withPeople) });
}

function getProject(req, res) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return sendJson(res, 404, { error: 'پروژه یافت نشد' });

  const isOwnerCustomer = req.user.role === 'customer' && project.customer_id === req.user.id;
  const isAssignedArchitect = req.user.role === 'architect' && project.architect_id === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isAdmin && !isOwnerCustomer && !isAssignedArchitect) {
    return sendJson(res, 403, { error: 'دسترسی به این پروژه ندارید' });
  }
  sendJson(res, 200, { project: withPeople(project) });
}

// PATCH /api/projects/:id
//   admin     -> can change anything, including assigning an architect
//   architect -> can only update status/message on a project assigned to them
//   customer  -> cannot edit after submission (contact the studio instead)
function updateProject(req, res) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return sendJson(res, 404, { error: 'پروژه یافت نشد' });

  const { status, architect_id, project_type, area, budget, message } = req.body || {};
  if (status && !STATUSES.includes(status)) return sendJson(res, 400, { error: 'وضعیت نامعتبر است' });

  if (req.user.role === 'admin') {
    if (architect_id !== undefined) {
      if (architect_id !== null) {
        const arch = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'architect'").get(architect_id);
        if (!arch) return sendJson(res, 400, { error: 'معمار مورد نظر یافت نشد' });
      }
    }
    db.prepare(`
      UPDATE projects SET
        status = ?, architect_id = ?, project_type = ?, area = ?, budget = ?, message = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      status ?? project.status,
      architect_id !== undefined ? architect_id : project.architect_id,
      project_type ?? project.project_type,
      area ?? project.area,
      budget ?? project.budget,
      message ?? project.message,
      project.id
    );
  } else if (req.user.role === 'architect') {
    if (project.architect_id !== req.user.id) {
      return sendJson(res, 403, { error: 'این پروژه به شما تخصیص نیافته است' });
    }
    db.prepare(`UPDATE projects SET status = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(status ?? project.status, project.id);
  } else {
    return sendJson(res, 403, { error: 'مشتریان اجازه ویرایش پروژه را ندارند' });
  }

  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(project.id);
  sendJson(res, 200, { project: withPeople(updated) });
}

function deleteProject(req, res) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return sendJson(res, 404, { error: 'پروژه یافت نشد' });
  db.prepare('DELETE FROM projects WHERE id = ?').run(project.id);
  sendJson(res, 200, { ok: true });
}

function register_routes(router) {
  router.post('/api/projects', authenticate, createProject);
  router.get('/api/projects', authenticate, listProjects);
  router.get('/api/projects/:id', authenticate, getProject);
  router.patch('/api/projects/:id', authenticate, updateProject);
  router.delete('/api/projects/:id', authenticate, requireRole('admin'), deleteProject);
}

module.exports = { register_routes };
