// api/auth.js - Vercel Serverless Workspace Authentication Endpoint
// Validasi akses internal Astra Daihatsu Lampung (Tanpa profil karyawan / HRIS, tanpa plaintext password)
// Mendukung:
//   1. Kredensial ter-hash di Environment Variables Vercel (AUTH_USERS_JSON atau AUTH_USERNAME + AUTH_PASSWORD_HASH)
//   2. Delegasi autentikasi aman ke Google Apps Script (kode.gs) via GAS_WEBAPP_URL
// Sesi disimpan pada HttpOnly HMAC-SHA256 Signed Cookie (ef_session)

import crypto from 'crypto';

const COOKIE_NAME = 'ef_session';
const DEFAULT_TTL_SEC = 8 * 60 * 60;       // 8 jam sesi standar kerja
const REMEMBER_TTL_SEC = 14 * 24 * 60 * 60; // 14 hari jika "Ingat perangkat ini"
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_MS = 5 * 60 * 1000;

const failedAttempts = new Map();

function getSessionSecret() {
  return process.env.AUTH_SESSION_SECRET || process.env.GAS_SECRET_TOKEN || '';
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function timingSafeCompare(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(payloadObj) {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('AUTH_SESSION_SECRET belum dikonfigurasi pada server.');
  }
  const encoded = base64UrlEncode(JSON.stringify(payloadObj));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${encoded}.${sig}`;
}

export function verifySignedSessionToken(token) {
  const secret = getSessionSecret();
  if (!secret || !token || typeof token !== 'string') {
    return { valid: false, code: 'UNAUTHENTICATED' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, code: 'INVALID_TOKEN' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  if (!timingSafeCompare(sig, expectedSig)) {
    return { valid: false, code: 'INVALID_SIGNATURE' };
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded));
    if (!payload || typeof payload.exp !== 'number') {
      return { valid: false, code: 'INVALID_TOKEN' };
    }
    if (Date.now() >= payload.exp) {
      return { valid: false, code: 'SESSION_EXPIRED' };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, code: 'INVALID_TOKEN' };
  }
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

export function verifyRequestSession(req) {
  const cookies = parseCookies(req.headers?.cookie || '');
  const cookieToken = cookies[COOKIE_NAME];
  if (cookieToken) {
    return verifySignedSessionToken(cookieToken);
  }
  const authHeader = String(req.headers?.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    return verifySignedSessionToken(bearer);
  }
  return { valid: false, code: 'UNAUTHENTICATED' };
}

function buildSessionCookie(value, maxAgeSec, req) {
  const isHttps = req.headers?.['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function verifyPasswordHash(password, storedHash) {
  const raw = String(storedHash || '').trim();
  if (!raw || !password) return false;

  // Format 1: scrypt$<salt>$<hexDerivedKey> (Direkomendasikan)
  if (raw.startsWith('scrypt$')) {
    const [, salt, hexHash] = raw.split('$');
    if (!salt || !hexHash) return false;
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return timingSafeCompare(derived, hexHash);
  }

  // Format 2: sha256$<salt>$<hexHash> (Kompatibel dengan Apps Script)
  if (raw.startsWith('sha256$')) {
    const [, salt, hexHash] = raw.split('$');
    if (!salt || !hexHash) return false;
    const derived = crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
    return timingSafeCompare(derived, hexHash);
  }

  return false;
}

function loadEnvAuthUsers() {
  const users = [];
  if (process.env.AUTH_USERS_JSON) {
    try {
      const parsed = JSON.parse(process.env.AUTH_USERS_JSON);
      if (Array.isArray(parsed)) {
        parsed.forEach((u) => {
          if (u && u.username && u.passwordHash) {
            users.push({
              username: String(u.username).trim().toLowerCase(),
              passwordHash: String(u.passwordHash).trim(),
              role: u.role === 'admin' ? 'admin' : 'member'
            });
          }
        });
      }
    } catch {
      console.error('AUTH_USERS_JSON tidak valid.');
    }
  }
  if (process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD_HASH) {
    users.push({
      username: String(process.env.AUTH_USERNAME).trim().toLowerCase(),
      passwordHash: String(process.env.AUTH_PASSWORD_HASH).trim(),
      role: 'admin'
    });
  }
  return users;
}

function getClientKey(req, identifier = '') {
  const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  return `${ip}::${String(identifier || '').toLowerCase()}`;
}

function checkRateLimit(key) {
  const entry = failedAttempts.get(key);
  if (!entry) return { blocked: false };
  if (entry.lockUntil && Date.now() < entry.lockUntil) {
    const waitSec = Math.ceil((entry.lockUntil - Date.now()) / 1000);
    return { blocked: true, waitSec };
  }
  if (entry.lockUntil && Date.now() >= entry.lockUntil) {
    failedAttempts.delete(key);
  }
  return { blocked: false };
}

function recordFailedAttempt(key) {
  const cur = failedAttempts.get(key) || { count: 0, lockUntil: 0 };
  cur.count += 1;
  if (cur.count >= MAX_FAILED_ATTEMPTS) {
    cur.lockUntil = Date.now() + LOCKOUT_MS;
  }
  failedAttempts.set(key, cur);
}

async function delegateLoginToGas(username, password, rememberDevice) {
  const gasUrl = process.env.GAS_WEBAPP_URL;
  if (!gasUrl) return null;

  const response = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'AUTH_LOGIN',
      token: process.env.GAS_SECRET_TOKEN || '',
      payload: { username, password, rememberDevice: Boolean(rememberDevice) }
    }),
    redirect: 'follow'
  });

  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { status: 'error', message: 'Respons layanan autentikasi tidak valid.' };
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET /api/auth -> Verifikasi sesi aktif server-side
  if (req.method === 'GET') {
    const check = verifyRequestSession(req);
    if (!check.valid) {
      if (check.code === 'SESSION_EXPIRED') {
        res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
      }
      return res.status(401).json({
        status: 'error',
        authenticated: false,
        code: check.code,
        message: check.code === 'SESSION_EXPIRED'
          ? 'Sesi Anda telah kedaluwarsa. Silakan masuk kembali.'
          : 'Autentikasi diperlukan untuk mengakses workspace.'
      });
    }

    const p = check.payload;
    return res.status(200).json({
      status: 'success',
      authenticated: true,
      session: {
        workspace: p.ws || 'Astra Daihatsu Lampung',
        role: p.role || 'member',
        remember: Boolean(p.remember),
        issuedAt: new Date(p.iat).toISOString(),
        expiresAt: new Date(p.exp).toISOString(),
        provider: p.provider || 'server-session'
      }
    });
  }

  // POST /api/auth -> LOGIN atau LOGOUT
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = String(body.action || 'LOGIN').toUpperCase();

    if (action === 'LOGOUT') {
      res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
      return res.status(200).json({
        status: 'success',
        authenticated: false,
        message: 'Anda telah keluar dari ExpenseFlow.'
      });
    }

    if (action !== 'LOGIN') {
      return res.status(400).json({ status: 'error', message: 'Aksi autentikasi tidak dikenali.' });
    }

    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const remember = Boolean(body.rememberDevice);

    if (!username || !password) {
      return res.status(400).json({
        status: 'error',
        code: 'MISSING_CREDENTIALS',
        message: 'Username/email dan kata sandi wajib diisi.'
      });
    }

    const rateKey = getClientKey(req, username);
    const rate = checkRateLimit(rateKey);
    if (rate.blocked) {
      return res.status(429).json({
        status: 'error',
        code: 'RATE_LIMITED',
        message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${rate.waitSec} detik.`
      });
    }

    const envUsers = loadEnvAuthUsers();
    let authenticatedUser = null;
    let provider = 'vercel-env';

    // Jalur 1: Verifikasi terhadap kredensial ter-hash di Environment Variables Vercel
    if (envUsers.length > 0) {
      const matched = envUsers.find((u) => u.username === username);
      if (matched && verifyPasswordHash(password, matched.passwordHash)) {
        authenticatedUser = { sub: matched.username, role: matched.role };
      }
    }

    // Jalur 2: Delegasi ke Apps Script (kode.gs) jika tidak cocok di env atau env belum diisi
    if (!authenticatedUser && process.env.GAS_WEBAPP_URL) {
      try {
        const gasRes = await delegateLoginToGas(username, password, remember);
        if (gasRes && gasRes.status === 'success' && gasRes.authenticated) {
          authenticatedUser = {
            sub: username,
            role: gasRes.role === 'admin' ? 'admin' : 'member'
          };
          provider = 'apps-script-auth';
        }
      } catch (err) {
        console.error('GAS auth delegation error:', err);
      }
    }

    if (!authenticatedUser) {
      if (envUsers.length === 0 && !process.env.GAS_WEBAPP_URL) {
        return res.status(503).json({
          status: 'error',
          code: 'AUTH_NOT_CONFIGURED',
          message: 'Layanan autentikasi server belum dikonfigurasi. Atur AUTH_USERS_JSON / AUTH_SESSION_SECRET atau GAS_WEBAPP_URL pada server.'
        });
      }
      recordFailedAttempt(rateKey);
      return res.status(401).json({
        status: 'error',
        code: 'INVALID_CREDENTIALS',
        message: 'Username/email atau kata sandi tidak valid.'
      });
    }

    failedAttempts.delete(rateKey);
    const ttlSec = remember ? REMEMBER_TTL_SEC : DEFAULT_TTL_SEC;
    const now = Date.now();
    const exp = now + ttlSec * 1000;

    let signedToken;
    try {
      signedToken = signSessionToken({
        sub: authenticatedUser.sub,
        role: authenticatedUser.role,
        ws: 'Astra Daihatsu Lampung',
        remember,
        provider,
        iat: now,
        exp
      });
    } catch (err) {
      return res.status(503).json({
        status: 'error',
        code: 'AUTH_MISCONFIGURED',
        message: err.message
      });
    }

    res.setHeader('Set-Cookie', buildSessionCookie(signedToken, ttlSec, req));
    return res.status(200).json({
      status: 'success',
      authenticated: true,
      session: {
        workspace: 'Astra Daihatsu Lampung',
        role: authenticatedUser.role,
        remember,
        issuedAt: new Date(now).toISOString(),
        expiresAt: new Date(exp).toISOString(),
        provider
      }
    });
  }

  return res.status(405).json({ status: 'error', message: 'Method Not Allowed' });
}
