// server.js
'use strict';

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { Router, sendJson } = require('./src/router');

const router = new Router();

require('./src/routes/auth.routes').register_routes(router);
require('./src/routes/users.routes').register_routes(router);
require('./src/routes/projects.routes').register_routes(router);

// Health check
router.get('/api/health', (req, res) => sendJson(res, 200, { ok: true, time: new Date().toISOString() }));

// --- Static file serving for the admin panel (admin-panel/) ---
const ADMIN_DIR = path.join(__dirname, 'admin-panel');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript' };

function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let filePath = url.pathname === '/' || url.pathname === '/admin' || url.pathname === '/admin/'
    ? path.join(ADMIN_DIR, 'index.html')
    : path.join(ADMIN_DIR, url.pathname.replace(/^\/admin\//, ''));

  if (!filePath.startsWith(ADMIN_DIR)) { res.writeHead(403); return res.end('Forbidden'); }

  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) {
    return serveStatic(req, res);
  }
  await router.handle(req, res);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`آرکوام بک‌اند در حال اجراست: http://localhost:${PORT}`);
  console.log(`پنل مدیریت:                http://localhost:${PORT}/admin`);
});
