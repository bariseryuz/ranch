/**
 * Single event-manager account from env vars. Session is an HMAC-signed cookie.
 *
 * EVENT_MANAGER_EMAIL
 * EVENT_MANAGER_PASSWORD_HASH  — scrypt:salt:hash (see npm run staff:hash-password)
 * EVENT_MANAGER_PASSWORD       — plaintext fallback for local only; unused if hash is set
 * EVENT_MANAGER_SESSION_SECRET — required in production; a local default is used if unset
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const STAFF_COOKIE = 'ranch_staff';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const loginAttempts = new Map();

export const CATEGORIES = ['clinic', 'show', 'banquet', 'other'];

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyScrypt(password, stored) {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hash] = parts;
  let expected;
  let candidate;
  try {
    expected = Buffer.from(hash, 'hex');
    candidate = scryptSync(password, salt, 64);
  } catch {
    return false;
  }
  if (expected.length !== candidate.length) return false;
  return timingSafeEqual(expected, candidate);
}

function safeEqualString(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function staffConfigured() {
  const email = (process.env.EVENT_MANAGER_EMAIL || '').trim();
  const hash = (process.env.EVENT_MANAGER_PASSWORD_HASH || '').trim();
  const password = process.env.EVENT_MANAGER_PASSWORD || '';
  return Boolean(email && (hash || password));
}

export function verifyStaffCredentials(email, password) {
  if (!staffConfigured()) return false;
  const expectedEmail = process.env.EVENT_MANAGER_EMAIL.trim().toLowerCase();
  const givenEmail = String(email || '').trim().toLowerCase();
  if (!safeEqualString(expectedEmail, givenEmail)) return false;

  const hash = (process.env.EVENT_MANAGER_PASSWORD_HASH || '').trim();
  if (hash) return verifyScrypt(password, hash);
  return safeEqualString(process.env.EVENT_MANAGER_PASSWORD, password);
}

function sessionSecret() {
  return (
    process.env.EVENT_MANAGER_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    'ranch-staff-dev-secret-change-me'
  );
}

function sign(payloadB64) {
  return createHmac('sha256', sessionSecret()).update(payloadB64).digest('base64url');
}

export function createSessionToken(email) {
  const payload = Buffer.from(
    JSON.stringify({
      e: String(email).trim().toLowerCase(),
      exp: Date.now() + COOKIE_MAX_AGE_MS,
    }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(payload);
  if (!safeEqualString(expected, sig)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.e || typeof data.exp !== 'number' || Date.now() > data.exp) return null;
    const expectedEmail = (process.env.EVENT_MANAGER_EMAIL || '').trim().toLowerCase();
    if (!expectedEmail || !safeEqualString(expectedEmail, String(data.e).toLowerCase())) {
      return null;
    }
    return { email: data.e };
  } catch {
    return null;
  }
}

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

export function sessionCookie(token, { clear = false } = {}) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  if (clear) {
    return `${STAFF_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  }
  const maxAge = Math.floor(COOKIE_MAX_AGE_MS / 1000);
  return `${STAFF_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function getStaffSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  return readSessionToken(cookies[STAFF_COOKIE]);
}

export function requireStaff(req, res, next) {
  const session = getStaffSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Sign in required' });
  }
  req.staff = session;
  next();
}

export function loginRateLimited(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const max = 8;
  const key = ip || 'unknown';
  const stamps = (loginAttempts.get(key) || []).filter((t) => now - t < windowMs);
  if (stamps.length >= max) {
    loginAttempts.set(key, stamps);
    return true;
  }
  stamps.push(now);
  loginAttempts.set(key, stamps);
  return false;
}

export function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (typeof xf === 'string' && xf.trim()) return xf.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}
