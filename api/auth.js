// api/auth.js - Vercel Serverless NPK Workspace Access Endpoint
// Validasi akses internal Astra Daihatsu Lampung berbasis NPK (Master_Karyawan di Google Sheets)
// - TIDAK menyimpan atau mengunduh daftar Master_Karyawan ke frontend
// - TIDAK menampilkan nama atau biodata karyawan
// - Rate limiting anti-brute-force + pesan penolakan umum
// - Sesi disimpan pada HttpOnly HMAC-SHA256 Signed Cookie (ef_session)
// - Mendukung re-validasi berkala agar NPK yang dinonaktifkan langsung ditolak

import crypto from 'crypto';

const COOKIE_NAME = 'ef_session';
const SESSION_TTL_SEC = 30 * 24 * 60 * 60; // 30 hari sesi kerja persisten dengan sliding refresh
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_MS = 5 * 60 * 1000;

const failedAttempts = new Map();

function getSessionSecret() {
  return process.env.AUTH_SESSION_SECRET || process.env.GAS_SECRET_TOKEN || '';
}

function normalizeNpkString(raw) {
  // Pertahankan string apa adanya (termasuk angka nol di awal, misal "001234")
  return String(raw === null || raw === undefined ? '' : raw).trim().toUpperCase();
}

function isValidNpkFormat(npk) {
  return Boolean(npk && npk.length >= 3 && npk.length <= 24 && /^[A-Z0-9._/-]+$/.test(npk));
}

function computeOpaqueScopeId(npk) {
  const secret = getSessionSecret() || 'ef-scope-fallback';
  return crypto
    .createHmac('sha256', secret)
    .update(`npk-scope:${npk}`)
    .digest('hex')
    .slice(0, 16);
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

function getClientRateKey(req) {
  const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  return `ip::${ip}`;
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

/**
 * Opsional: Validasi NPK dari server-only env AUTH_NPK_ALLOWLIST_JSON
 * Format JSON: [{"npk":"001234","status":"AKTIF","akses":"ADMIN"}]
 * TIDAK pernah di-hardcode di source code.
 */
function lookupEnvNpkRecord(npk) {
  if (!process.env.AUTH_NPK_ALLOWLIST_JSON) return null;
  try {
    const parsed = JSON.parse(process.env.AUTH_NPK_ALLOWLIST_JSON);
    if (!Array.isArray(parsed)) return null;
    for (const row of parsed) {
      const rowNpk = normalizeNpkString(row?.npk ?? row?.NPK);
      if (rowNpk && timingSafeCompare(rowNpk, npk)) {
        const status = String(row?.status ?? row?.STATUS ?? '').trim().toUpperCase();
        const active = status === 'AKTIF' || status === 'ACTIVE';
        const akses = String(row?.akses ?? row?.AKSES ?? '').trim().toUpperCase();
        return {
          found: true,
          active,
          role: akses === 'ADMIN' ? 'admin' : 'member'
        };
      }
    }
    return { found: false, active: false, role: 'member' };
  } catch {
    return null;
  }
}

async function callGasNpkAuth(action, payloadObj = {}, sessionToken = '') {
  const gasUrl = process.env.GAS_WEBAPP_URL;
  if (!gasUrl) return null;

  const response = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      token: process.env.GAS_SECRET_TOKEN || '',
      sessionToken,
      payload: payloadObj
    }),
    redirect: 'follow'
  });

  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { status: 'error', message: 'Respons layanan validasi tidak valid.' };
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET /api/auth -> Verifikasi sesi aktif + re-check status NPK aktif pada backend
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
          ? 'Sesi akses Anda telah berakhir. Masukkan NPK Anda kembali.'
          : 'Validasi NPK diperlukan untuk mengakses workspace.'
      });
    }

    const p = check.payload;

    // Re-verifikasi status NPK aktif pada Master_Karyawan (GAS) atau env allowlist
    // Hanya cabut sesi bila admin benar-benar menonaktifkan NPK (NPK_INACTIVE);
    // jangan logout paksa akibat cache GAS kedaluwarsa/redeploy atau gangguan jaringan sementara.
    if (p.gasSessionToken && process.env.GAS_WEBAPP_URL) {
      try {
        const gasVerify = await callGasNpkAuth('AUTH_VERIFY', {}, p.gasSessionToken);
        const gasCode = String(gasVerify?.code || '').toUpperCase();
        if (gasVerify && gasVerify.authenticated === false && gasCode === 'NPK_INACTIVE') {
          res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
          return res.status(401).json({
            status: 'error',
            authenticated: false,
            code: 'NPK_INACTIVE',
            message: 'Akses workspace telah dinonaktifkan. Hubungi administrator.'
          });
        }
      } catch (err) {
        console.warn('Re-verify GAS warning:', err?.message);
      }
    } else if (process.env.AUTH_NPK_ALLOWLIST_JSON && p.scopeId) {
      // Pastikan NPK untuk scopeId ini masih berstatus AKTIF di env allowlist
      try {
        const list = JSON.parse(process.env.AUTH_NPK_ALLOWLIST_JSON);
        if (Array.isArray(list)) {
          const match = list.find((r) => computeOpaqueScopeId(normalizeNpkString(r?.npk ?? r?.NPK)) === p.scopeId);
          const status = String(match?.status ?? match?.STATUS ?? '').trim().toUpperCase();
          if (!match || (status !== 'AKTIF' && status !== 'ACTIVE')) {
            res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
            return res.status(401).json({
              status: 'error',
              authenticated: false,
              code: 'NPK_INACTIVE',
              message: 'Akses workspace telah dinonaktifkan. Hubungi administrator.'
            });
          }
        }
      } catch (_) {}
    }

    // Sliding refresh: perpanjang sesi 30 hari otomatis setiap kunjungan aktif
    const now = Date.now();
    const refreshedExp = now + SESSION_TTL_SEC * 1000;
    let refreshedToken = '';
    try {
      refreshedToken = signSessionToken({
        scopeId: p.scopeId,
        role: p.role || 'member',
        ws: p.ws || 'Astra Daihatsu Lampung',
        provider: p.provider || 'master-karyawan',
        gasSessionToken: p.gasSessionToken || '',
        iat: p.iat || now,
        exp: refreshedExp
      });
      res.setHeader('Set-Cookie', buildSessionCookie(refreshedToken, SESSION_TTL_SEC, req));
    } catch (_) {}

    return res.status(200).json({
      status: 'success',
      authenticated: true,
      sessionToken: refreshedToken || undefined,
      session: {
        workspace: p.ws || 'Astra Daihatsu Lampung',
        method: 'NPK Karyawan',
        role: p.role || 'member',
        scopeId: p.scopeId || '',
        issuedAt: new Date(p.iat || now).toISOString(),
        expiresAt: new Date(refreshedExp).toISOString(),
        provider: p.provider || 'master-karyawan'
      }
    });
  }

  // POST /api/auth -> LOGIN_NPK atau LOGOUT
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = String(body.action || 'LOGIN_NPK').toUpperCase();

    if (action === 'LOGOUT') {
      const check = verifyRequestSession(req);
      if (check.valid && check.payload?.gasSessionToken && process.env.GAS_WEBAPP_URL) {
        await callGasNpkAuth('AUTH_LOGOUT', {}, check.payload.gasSessionToken).catch(() => {});
      }
      res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
      return res.status(200).json({
        status: 'success',
        authenticated: false,
        message: 'Anda telah keluar dari ExpenseFlow.'
      });
    }

    if (action !== 'LOGIN_NPK' && action !== 'LOGIN') {
      return res.status(400).json({ status: 'error', message: 'Aksi validasi tidak dikenali.' });
    }

    const npk = normalizeNpkString(body.npk);
    if (!npk) {
      return res.status(400).json({
        status: 'error',
        code: 'EMPTY_NPK',
        message: 'Masukkan NPK Anda terlebih dahulu.'
      });
    }

    const rateKey = getClientRateKey(req);
    const rate = checkRateLimit(rateKey);
    if (rate.blocked) {
      return res.status(429).json({
        status: 'error',
        code: 'RATE_LIMITED',
        message: `Terlalu banyak percobaan gagal. Silakan coba lagi dalam ${rate.waitSec} detik.`
      });
    }

    if (!isValidNpkFormat(npk)) {
      recordFailedAttempt(rateKey);
      return res.status(401).json({
        status: 'error',
        code: 'ACCESS_DENIED',
        message: 'Akses ditolak. Pastikan NPK Anda terdaftar dan berstatus aktif.'
      });
    }

    let verified = null;
    let provider = 'master-karyawan';
    let gasSessionToken = '';

    // Jalur 1: Validasi langsung ke tab Google Sheets "Master_Karyawan" via Apps Script
    if (process.env.GAS_WEBAPP_URL) {
      try {
        const gasRes = await callGasNpkAuth('AUTH_NPK_LOGIN', { npk });
        if (gasRes && gasRes.status === 'success' && gasRes.authenticated) {
          verified = {
            role: gasRes.role === 'admin' ? 'admin' : 'member',
            scopeId: gasRes.scopeId || computeOpaqueScopeId(npk)
          };
          gasSessionToken = gasRes.sessionToken || '';
          provider = 'master-karyawan-sheets';
        }
      } catch (err) {
        return res.status(503).json({
          status: 'error',
          code: 'CONNECTION_ERROR',
          message: 'Gagal terhubung ke server validasi Master Karyawan. Silakan coba lagi.'
        });
      }
    }

    // Jalur 2: Server-only env allowlist (opsional untuk staging/testing terisolasi)
    if (!verified && process.env.AUTH_NPK_ALLOWLIST_JSON) {
      const envCheck = lookupEnvNpkRecord(npk);
      if (envCheck && envCheck.found && envCheck.active) {
        verified = {
          role: envCheck.role,
          scopeId: computeOpaqueScopeId(npk)
        };
        provider = 'server-allowlist';
      }
    }

    if (!verified) {
      if (!process.env.GAS_WEBAPP_URL && !process.env.AUTH_NPK_ALLOWLIST_JSON) {
        return res.status(503).json({
          status: 'error',
          code: 'AUTH_NOT_CONFIGURED',
          message: 'Layanan validasi Master_Karyawan belum dikonfigurasi pada server.'
        });
      }
      recordFailedAttempt(rateKey);
      // Pesan penolakan umum agar tidak membocorkan daftar NPK terdaftar
      return res.status(401).json({
        status: 'error',
        code: 'ACCESS_DENIED',
        message: 'Akses ditolak. Pastikan NPK Anda terdaftar dan berstatus aktif.'
      });
    }

    failedAttempts.delete(rateKey);
    const now = Date.now();
    const exp = now + SESSION_TTL_SEC * 1000;

    let signedToken;
    try {
      signedToken = signSessionToken({
        scopeId: verified.scopeId,
        role: verified.role,
        ws: 'Astra Daihatsu Lampung',
        provider,
        gasSessionToken,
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

    res.setHeader('Set-Cookie', buildSessionCookie(signedToken, SESSION_TTL_SEC, req));
    return res.status(200).json({
      status: 'success',
      authenticated: true,
      sessionToken: signedToken,
      session: {
        workspace: 'Astra Daihatsu Lampung',
        method: 'NPK Karyawan',
        role: verified.role,
        scopeId: verified.scopeId,
        issuedAt: new Date(now).toISOString(),
        expiresAt: new Date(exp).toISOString(),
        provider
      }
    });
  }

  return res.status(405).json({ status: 'error', message: 'Method Not Allowed' });
}
