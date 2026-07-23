// src/utils/crypto.js
// Password hashing (scrypt) and a minimal JWT-compatible token
// implementation, both using only Node's built-in `crypto` module.
'use strict';

const crypto = require('node:crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE-THIS-SECRET-BEFORE-PRODUCTION';
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// ---------- Passwords ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hashHex] = String(stored).split(':');
  if (!salt || !hashHex) return false;
  const hashBuffer = Buffer.from(hashHex, 'hex');
  const testBuffer = crypto.scryptSync(password, salt, 64);
  if (hashBuffer.length !== testBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, testBuffer);
}

// ---------- Tokens (JWT-compatible: header.payload.signature, HS256) ----------
function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64urlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64').toString('utf8');
}

function signToken(payload) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat: now, exp: now + TOKEN_TTL_SECONDS };
  const data = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(fullPayload))}`;
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(data).digest();
  return `${data}.${base64url(signature)}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') throw new Error('توکن نامعتبر است');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('توکن نامعتبر است');
  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest();
  const actualSig = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    throw new Error('امضای توکن نامعتبر است');
  }
  const payload = JSON.parse(base64urlDecode(payloadB64));
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
    throw new Error('توکن منقضی شده است');
  }
  return payload;
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken };
