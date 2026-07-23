// src/router.js
// A tiny dependency-free router for node:http, supporting path params
// (e.g. '/api/users/:id'), JSON bodies, and middleware chains.
'use strict';

class Router {
  constructor() {
    this.routes = []; // { method, regex, keys, handlers }
  }

  _register(method, path, handlers) {
    const keys = [];
    const pattern = path.replace(/:[^/]+/g, (match) => {
      keys.push(match.slice(1));
      return '([^/]+)';
    });
    const regex = new RegExp(`^${pattern}$`);
    this.routes.push({ method, regex, keys, handlers });
  }

  get(path, ...handlers) { this._register('GET', path, handlers); }
  post(path, ...handlers) { this._register('POST', path, handlers); }
  patch(path, ...handlers) { this._register('PATCH', path, handlers); }
  delete(path, ...handlers) { this._register('DELETE', path, handlers); }

  async handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);

    // CORS (adjust origin in production as needed)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    for (const route of this.routes) {
      if (route.method !== req.method) continue;
      const match = pathname.match(route.regex);
      if (!match) continue;

      req.params = {};
      route.keys.forEach((key, i) => { req.params[key] = match[i + 1]; });
      req.query = Object.fromEntries(url.searchParams);

      if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
        req.body = await parseJsonBody(req);
      } else {
        req.body = {};
      }

      try {
        for (const handler of route.handlers) {
          let nextCalled = false;
          const next = () => { nextCalled = true; };
          await handler(req, res, next);
          if (res.writableEnded) return;
          if (!nextCalled) return; // handler chose to end response itself
        }
      } catch (err) {
        sendJson(res, err.statusCode || 500, { error: err.message || 'خطای داخلی سرور' });
      }
      return;
    }

    sendJson(res, 404, { error: 'مسیر یافت نشد' });
  }
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) { req.destroy(); reject(new Error('حجم درخواست بیش از حد مجاز است')); }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch { reject(Object.assign(new Error('بدنه درخواست JSON معتبر نیست'), { statusCode: 400 })); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

module.exports = { Router, sendJson };
