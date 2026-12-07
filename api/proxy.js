// api/proxy.js - Protected Vercel Serverless Proxy untuk Google Apps Script (GAS)
// Seluruh endpoint database dan perubahan data dilindungi validasi sesi server-side.

import { verifyRequestSession } from './auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 1. Wajib validasi sesi server-side sebelum mengakses endpoint database / mutasi
  const sessionCheck = verifyRequestSession(req);
  if (!sessionCheck.valid) {
    return res.status(401).json({
      status: 'error',
      code: sessionCheck.code || 'UNAUTHORIZED',
      message: sessionCheck.code === 'SESSION_EXPIRED'
        ? 'Sesi login telah kedaluwarsa. Silakan masuk kembali.'
        : 'Akses ditolak: Anda harus masuk untuk mengakses database ExpenseFlow.'
    });
  }

  const isAdmin = sessionCheck.payload?.role === 'admin';

  // 2. Ambil URL Web App GAS & Secret Token (override endpointUrl dibatasi hanya untuk admin)
  const requestedEndpoint = req.body?.endpointUrl || req.query?.endpointUrl;
  if (requestedEndpoint && !isAdmin) {
    return res.status(403).json({
      status: 'error',
      code: 'FORBIDDEN_CONFIG',
      message: 'Hanya administrator terotorisasi yang dapat mengubah endpoint Apps Script.'
    });
  }

  const gasWebAppUrl = (isAdmin && requestedEndpoint) ? requestedEndpoint : process.env.GAS_WEBAPP_URL;
  const gasSecretToken = process.env.GAS_SECRET_TOKEN || '';

  if (!gasWebAppUrl) {
    return res.status(400).json({
      status: 'error',
      message: 'GAS Web App URL belum dikonfigurasi pada server.'
    });
  }

  try {
    if (req.method === 'GET') {
      const queryParams = new URLSearchParams(req.query);
      queryParams.delete('endpointUrl');
      const getAction = String(queryParams.get('action') || '').trim().toUpperCase();
      if (getAction === 'GET_USER_NOTES' && sessionCheck.payload?.scopeId) {
        queryParams.set('scopeId', sessionCheck.payload.scopeId);
      }
      if (gasSecretToken && !queryParams.has('token')) {
        queryParams.append('token', gasSecretToken);
      }

      const targetUrl = `${gasWebAppUrl}?${queryParams.toString()}`;
      const response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow'
      });

      const data = await response.json();
      return res.status(response.status).json(data);
    }

    if (req.method === 'POST') {
      const bodyObj = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : { ...(req.body || {}) };
      delete bodyObj.endpointUrl;

      // RBAC Server-Side: Hanya admin (AKSES = admin di Master_Karyawan) yang boleh ubah/tambah Master BPH, YYY, & Aturan Pajak
      const action = String(bodyObj.action || '').trim().toUpperCase();
      const ADMIN_ONLY_ACTIONS = new Set([
        'ADD_BPH_PATTERN',
        'UPDATE_BPH_PATTERN',
        'ADD_KODE_AKTIVITAS',
        'UPDATE_TAX_RULE',
        'ADD_SPC_TYPE',
        'DELETE_SPC_TYPE'
      ]);
      if (ADMIN_ONLY_ACTIONS.has(action) && !isAdmin) {
        return res.status(403).json({
          status: 'error',
          code: 'FORBIDDEN_ADMIN_ONLY',
          message: 'Akses ditolak: hanya administrator yang dapat mengubah atau menambahkan Master BPH, Kode YYY, atau Aturan Pajak.'
        });
      }

      if (action === 'SAVE_USER_NOTES' && sessionCheck.payload?.scopeId) {
        bodyObj.payload = {
          ...(bodyObj.payload || {}),
          scopeId: sessionCheck.payload.scopeId
        };
      }

      if (gasSecretToken) {
        bodyObj.token = gasSecretToken;
      }

      const response = await fetch(gasWebAppUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(bodyObj),
        redirect: 'follow'
      });

      const responseText = await response.text();
      try {
        const data = JSON.parse(responseText);
        return res.status(response.status).json(data);
      } catch {
        return res.status(200).send(responseText);
      }
    }

    return res.status(405).json({ status: 'error', message: 'Method Not Allowed' });
  } catch (error) {
    console.error('Proxy Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menghubungi Google Apps Script: ' + error.message
    });
  }
}
