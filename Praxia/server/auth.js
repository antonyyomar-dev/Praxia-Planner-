import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { db, nowIso } from './db.js';

export const COOKIE_NAME = 'praxia_session';
const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('scrypt:')) return false;
  const [, salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expected, 'hex');
  if (actual.length !== expectedBuf.length) return false;
  return timingSafeEqual(actual, expectedBuf);
}

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function createSession(res, userId, remember = true) {
  const token = randomBytes(32).toString('hex');
  const lifetimeMs = remember ? SESSION_DAYS * 86400 * 1000 : 12 * 60 * 60 * 1000;
  const expires = new Date(Date.now() + lifetimeMs);
  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .run(userId, hashToken(token), expires.toISOString());

  const secure = reqIsSecure(res.req) ? '; Secure' : '';
  const maxAge = remember ? `; Max-Age=${SESSION_DAYS * 86400}` : '';
  res.setHeader('Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/${maxAge}${secure}`);
  return token;
}

function reqIsSecure(req) {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

export function destroySession(req, res) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

export function getUserFromRequest(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.name, u.email, u.created_at, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hashToken(token));
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }
  return { id: row.id, name: row.name, email: row.email, created_at: row.created_at };
}

export function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Tu sesión ha expirado. Inicia sesión de nuevo.' });
  req.user = user;
  next();
}

export function createResetToken(userId) {
  const token = randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hora
  db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .run(userId, hashToken(token), expires);
  return { token, expires };
}

export function consumeResetToken(token) {
  const row = db.prepare(`
    SELECT r.id, r.user_id, r.expires_at
    FROM password_resets r
    WHERE r.token_hash = ? AND r.used_at IS NULL
  `).get(hashToken(token));
  if (!row || new Date(row.expires_at).getTime() <= Date.now()) return null;
  db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(nowIso(), row.id);
  return row;
}

// Limitador simple en memoria para endpoints de autenticación
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

export function authRateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = attempts.get(key) || [];
  const recent = entry.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.' });
  }
  recent.push(now);
  attempts.set(key, recent);
  next();
}
