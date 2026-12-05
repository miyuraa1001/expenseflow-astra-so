/**
 * js/modules/auth.js
 * ExpenseFlow — Secure Workspace Access Controller (Astra Daihatsu Lampung)
 *
 * Prinsip Keamanan:
 * - Autentikasi memvalidasi akses aplikasi internal (bukan HRIS / profil karyawan).
 * - Password TIDAK PERNAH disimpan dalam plaintext, source code frontend, atau localStorage.
 * - localStorage TIDAK pernah menjadi satu-satunya mekanisme validasi akses:
 *   setiap startup, re-focus tab, dan panggilan API divalidasi oleh server (/api/auth atau GAS).
 * - Mendukung:
 *   1. Vercel Serverless HttpOnly Cookie Session (/api/auth + protected /api/proxy)
 *   2. Direct Google Apps Script Server-Issued Expiring Session Token (AUTH_LOGIN / AUTH_VERIFY / AUTH_LOGOUT)
 * - Penanganan sesi kedaluwarsa (401 / SESSION_EXPIRED), protected routes, dan offline read-only grace
 *   khusus untuk sesi server yang valid dan belum kedaluwarsa.
 */

const AUTH_SESSION_META_KEY = 'EF_WORKSPACE_SESSION_META_V1';
const AUTH_DIRECT_TOKEN_KEY = 'EF_WORKSPACE_DIRECT_TOKEN_V1';
const AUTH_REMEMBER_PREF_KEY = 'EF_WORKSPACE_REMEMBER_PREF_V1';
const AUTH_SESSION_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const authState = {
  initialized: false,
  authenticated: false,
  checking: false,
  submitting: false,
  session: null,      // { workspace, role, remember, issuedAt, expiresAt, provider }
  lastError: '',
  expiredReason: '',
  _directToken: ''    // Hanya digunakan jika memakai mode direct Apps Script (non-cookie)
};

let _authCheckTimer = null;

function isVercelAuthOrigin() {
  const host = window.location.hostname || '';
  return (
    (window.location.protocol === 'https:' || window.location.protocol === 'http:') &&
    !host.endsWith('github.io') &&
    window.location.protocol !== 'file:'
  );
}

function getAuthSessionStore(remember) {
  return remember ? localStorage : sessionStorage;
}

function readStoredSessionMeta() {
  try {
    const rawSession = sessionStorage.getItem(AUTH_SESSION_META_KEY);
    if (rawSession) return JSON.parse(rawSession);
    const rawLocal = localStorage.getItem(AUTH_SESSION_META_KEY);
    if (rawLocal) return JSON.parse(rawLocal);
  } catch (_) {}
  return null;
}

function readStoredDirectToken() {
  try {
    return (
      authState._directToken ||
      sessionStorage.getItem(AUTH_DIRECT_TOKEN_KEY) ||
      localStorage.getItem(AUTH_DIRECT_TOKEN_KEY) ||
      ''
    );
  } catch (_) {
    return authState._directToken || '';
  }
}

function persistClientSessionMeta(session, directToken = '') {
  clearClientSessionMeta();
  if (!session) return;
  const remember = Boolean(session.remember);
  const store = getAuthSessionStore(remember);
  try {
    store.setItem(AUTH_SESSION_META_KEY, JSON.stringify({
      workspace: session.workspace || 'Astra Daihatsu Lampung',
      role: session.role || 'member',
      remember,
      issuedAt: session.issuedAt || new Date().toISOString(),
      expiresAt: session.expiresAt || '',
      provider: session.provider || 'server-session'
    }));
    if (directToken) {
      authState._directToken = directToken;
      store.setItem(AUTH_DIRECT_TOKEN_KEY, directToken);
    }
    localStorage.setItem(AUTH_REMEMBER_PREF_KEY, remember ? '1' : '0');
  } catch (_) {}
}

function clearClientSessionMeta() {
  authState._directToken = '';
  try {
    sessionStorage.removeItem(AUTH_SESSION_META_KEY);
    sessionStorage.removeItem(AUTH_DIRECT_TOKEN_KEY);
    localStorage.removeItem(AUTH_SESSION_META_KEY);
    localStorage.removeItem(AUTH_DIRECT_TOKEN_KEY);
  } catch (_) {}
}

function getActiveDirectSessionToken() {
  return readStoredDirectToken();
}

function isUserAuthenticated() {
  return Boolean(authState.authenticated && authState.session);
}

function isUserAdmin() {
  return Boolean(authState.authenticated && authState.session?.role === 'admin');
}

function getAuthStateSnapshot() {
  return {
    authenticated: authState.authenticated,
    session: authState.session ? { ...authState.session } : null,
    expiredReason: authState.expiredReason || ''
  };
}

function setLoginErrorMessage(msg = '', tone = 'error') {
  const box = document.getElementById('authLoginAlert');
  const txt = document.getElementById('authLoginAlertText');
  if (!box || !txt) return;
  if (!msg) {
    box.classList.add('hidden');
    txt.textContent = '';
    return;
  }
  txt.textContent = msg;
  box.className = tone === 'warning'
    ? 'ef-alert-warning rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2'
    : 'ef-alert-danger rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2';
  box.classList.remove('hidden');
}

function setLoginLoading(loading) {
  authState.submitting = Boolean(loading);
  const btn = document.getElementById('authLoginSubmitBtn');
  const label = document.getElementById('authLoginSubmitLabel');
  const spinner = document.getElementById('authLoginSpinner');
  const userInp = document.getElementById('authUsernameInput');
  const passInp = document.getElementById('authPasswordInput');

  if (btn) btn.disabled = authState.submitting;
  if (userInp) userInp.disabled = authState.submitting;
  if (passInp) passInp.disabled = authState.submitting;
  if (spinner) spinner.classList.toggle('hidden', !authState.submitting);
  if (label) label.textContent = authState.submitting ? 'Memverifikasi Akses...' : 'Masuk ke Workspace';
}

function showAuthLoginScreen(message = '', tone = 'warning') {
  const loginScreen = document.getElementById('authLoginScreen');
  const appShell = document.getElementById('appWorkspaceShell');
  const bootLoader = document.getElementById('authBootOverlay');

  if (bootLoader) bootLoader.classList.add('hidden');
  if (appShell) {
    appShell.classList.add('hidden');
    appShell.setAttribute('aria-hidden', 'true');
  }
  if (loginScreen) {
    loginScreen.classList.remove('hidden');
  }

  // Isi preferensi "Ingat perangkat" terakhir & prefill GAS endpoint bila dibuka di static host
  const rememberEl = document.getElementById('authRememberCheckbox');
  if (rememberEl) {
    try {
      rememberEl.checked = localStorage.getItem(AUTH_REMEMBER_PREF_KEY) === '1';
    } catch (_) {}
  }
  const gasInp = document.getElementById('authGasEndpointInput');
  if (gasInp && typeof StorageManager !== 'undefined') {
    gasInp.value = StorageManager.getGasUrl() || '';
  }

  setLoginErrorMessage(message, tone);
  if (typeof refreshLucideIcons === 'function' && loginScreen) {
    refreshLucideIcons(loginScreen, true);
  }
  requestAnimationFrame(() => {
    document.getElementById('authUsernameInput')?.focus();
  });
}

function unlockWorkspaceShell(session, directToken = '') {
  authState.authenticated = true;
  authState.session = session;
  authState.expiredReason = '';
  persistClientSessionMeta(session, directToken);

  const loginScreen = document.getElementById('authLoginScreen');
  const appShell = document.getElementById('appWorkspaceShell');
  const bootLoader = document.getElementById('authBootOverlay');

  if (bootLoader) bootLoader.classList.add('hidden');
  if (loginScreen) loginScreen.classList.add('hidden');
  if (appShell) {
    appShell.classList.remove('hidden');
    appShell.removeAttribute('aria-hidden');
  }

  // Kosongkan field password di DOM setelah login berhasil
  const passInp = document.getElementById('authPasswordInput');
  if (passInp) passInp.value = '';
  setLoginErrorMessage('');

  if (typeof window.onWorkspaceAuthenticated === 'function') {
    window.onWorkspaceAuthenticated(session);
  }
  if (typeof renderSettingsView === 'function') {
    renderSettingsView();
  }
}

function handleSessionExpired(reason = 'Sesi Anda telah kedaluwarsa. Silakan masuk kembali.') {
  const wasAuthenticated = authState.authenticated;
  authState.authenticated = false;
  authState.session = null;
  authState.expiredReason = reason;
  clearClientSessionMeta();

  // Tutup seluruh modal yang mungkin sedang terbuka tanpa menghapus data catatan pribadi
  if (typeof closeBphGenerator === 'function') closeBphGenerator();
  if (typeof closeSearchModal === 'function') closeSearchModal();
  if (typeof closeBookDetailPanel === 'function') closeBookDetailPanel();
  if (typeof closeNoteModal === 'function') closeNoteModal();
  if (typeof closeContributeModal === 'function') closeContributeModal();
  if (typeof closeResetCacheModal === 'function') closeResetCacheModal();

  showAuthLoginScreen(reason, 'warning');
  if (wasAuthenticated && typeof showToast === 'function') {
    showToast('Sesi berakhir. Silakan login kembali.', 'info');
  }
}

function toggleLoginPasswordVisibility() {
  const inp = document.getElementById('authPasswordInput');
  const btn = document.getElementById('authTogglePassBtn');
  const icon = document.getElementById('authTogglePassIcon');
  if (!inp || !btn) return;
  const showing = inp.type === 'text';
  inp.type = showing ? 'password' : 'text';
  btn.setAttribute('aria-pressed', showing ? 'false' : 'true');
  btn.setAttribute('aria-label', showing ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi');
  if (icon) {
    icon.setAttribute('data-lucide', showing ? 'eye' : 'eye-off');
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btn, true);
  }
}

function toggleLoginServerConfig() {
  const box = document.getElementById('authServerConfigBox');
  if (box) box.classList.toggle('hidden');
}

// =========================================================================
// SERVER SESSION VERIFICATION (VERCEL /api/auth -> DIRECT GAS AUTH_VERIFY)
// =========================================================================
async function verifySessionWithServer(silent = false) {
  if (authState.checking) return authState.authenticated;
  authState.checking = true;

  try {
    // 1. Cek jalur Vercel Serverless (/api/auth) dengan HttpOnly cookie
    if (isVercelAuthOrigin()) {
      try {
        const res = await fetch('/api/auth', {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store'
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.authenticated && data.session) {
            unlockWorkspaceShell(data.session);
            return true;
          }
          if (res.status === 401) {
            if (data.code === 'SESSION_EXPIRED') {
              handleSessionExpired(data.message || 'Sesi Anda telah kedaluwarsa. Silakan masuk kembali.');
            } else {
              authState.authenticated = false;
              authState.session = null;
              clearClientSessionMeta();
              if (!silent) showAuthLoginScreen('');
            }
            return false;
          }
        }
      } catch (networkErr) {
        // Fallback offline check atau GAS direct mode di bawah
        if (!navigator.onLine) {
          return tryOfflineGraceSession(silent);
        }
      }
    }

    // 2. Jalur Direct Google Apps Script (untuk static hosting / custom GAS endpoint)
    const gasUrl = (typeof StorageManager !== 'undefined') ? StorageManager.getGasUrl() : '';
    const directToken = readStoredDirectToken();
    if (gasUrl && directToken) {
      if (!navigator.onLine) {
        return tryOfflineGraceSession(silent);
      }
      try {
        const sep = gasUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${gasUrl}${sep}action=AUTH_VERIFY&sessionToken=${encodeURIComponent(directToken)}`, {
          method: 'GET',
          cache: 'no-store'
        });
        const data = await res.json();
        if (data && data.status === 'success' && data.authenticated) {
          const sess = {
            workspace: data.workspace || 'Astra Daihatsu Lampung',
            role: data.role === 'admin' ? 'admin' : 'member',
            remember: Boolean(readStoredSessionMeta()?.remember),
            issuedAt: data.issuedAt || new Date().toISOString(),
            expiresAt: data.expiresAt || '',
            provider: 'apps-script-auth'
          };
          unlockWorkspaceShell(sess, directToken);
          return true;
        }
        handleSessionExpired(data?.message || 'Sesi login tidak valid atau telah kedaluwarsa.');
        return false;
      } catch (_) {
        return tryOfflineGraceSession(silent);
      }
    }

    // Tidak ada sesi server valid -> kunci ke halaman login
    authState.authenticated = false;
    authState.session = null;
    if (!silent) showAuthLoginScreen('');
    return false;
  } finally {
    authState.checking = false;
  }
}

/**
 * Mode Offline Grace: HANYA izinkan akses baca cache bila perangkat benar-benar offline
 * DAN sesi server sebelumnya belum kedaluwarsa (expiresAt > Date.now()).
 * Segera re-verifikasi ke server begitu koneksi online kembali.
 */
function tryOfflineGraceSession(silent = false) {
  const meta = readStoredSessionMeta();
  if (meta && meta.expiresAt && new Date(meta.expiresAt).getTime() > Date.now()) {
    unlockWorkspaceShell({ ...meta, offlineGrace: true }, readStoredDirectToken());
    return true;
  }
  if (meta && meta.expiresAt && new Date(meta.expiresAt).getTime() <= Date.now()) {
    handleSessionExpired('Sesi offline telah kedaluwarsa. Sambungkan internet dan masuk kembali.');
    return false;
  }
  authState.authenticated = false;
  authState.session = null;
  if (!silent) showAuthLoginScreen('');
  return false;
}

// =========================================================================
// LOGIN SUBMISSION HANDLER
// =========================================================================
async function handleWorkspaceLoginSubmit(event) {
  event.preventDefault();
  if (authState.submitting) return;

  const username = (document.getElementById('authUsernameInput')?.value || '').trim();
  const password = document.getElementById('authPasswordInput')?.value || '';
  const rememberDevice = Boolean(document.getElementById('authRememberCheckbox')?.checked);
  const customGasUrl = (document.getElementById('authGasEndpointInput')?.value || '').trim();

  if (!username || !password) {
    setLoginErrorMessage('Masukkan username/email dan kata sandi akses workspace.', 'error');
    return;
  }

  if (customGasUrl && typeof StorageManager !== 'undefined') {
    StorageManager.setGasUrl(customGasUrl);
  }

  setLoginErrorMessage('');
  setLoginLoading(true);

  try {
    let handledByVercel = false;

    // Prioritas 1: Vercel Serverless /api/auth (HttpOnly signed cookie)
    if (isVercelAuthOrigin() && !customGasUrl) {
      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'LOGIN', username, password, rememberDevice })
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          handledByVercel = true;
          const data = await res.json();
          if (res.ok && data.status === 'success' && data.authenticated && data.session) {
            unlockWorkspaceShell(data.session);
            if (typeof showToast === 'function') {
              showToast('Akses workspace terverifikasi.', 'success');
            }
            return;
          }
          setLoginErrorMessage(data.message || 'Username/email atau kata sandi tidak valid.', 'error');
          return;
        }
      } catch (err) {
        if (!navigator.onLine) {
          setLoginErrorMessage('Perangkat sedang offline. Sambungkan internet untuk masuk.', 'error');
          return;
        }
      }
    }

    // Prioritas 2: Direct Google Apps Script Auth (kode.gs -> AUTH_LOGIN)
    const gasUrl = customGasUrl || (typeof StorageManager !== 'undefined' ? StorageManager.getGasUrl() : '');
    if (!handledByVercel && gasUrl) {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'AUTH_LOGIN',
          payload: { username, password, rememberDevice }
        })
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { status: 'error', message: 'Respons server autentikasi tidak valid.' };
      }

      if (data && data.status === 'success' && data.authenticated && data.sessionToken) {
        const sess = {
          workspace: data.workspace || 'Astra Daihatsu Lampung',
          role: data.role === 'admin' ? 'admin' : 'member',
          remember: rememberDevice,
          issuedAt: data.issuedAt || new Date().toISOString(),
          expiresAt: data.expiresAt || '',
          provider: 'apps-script-auth'
        };
        unlockWorkspaceShell(sess, data.sessionToken);
        if (typeof showToast === 'function') {
          showToast('Akses workspace terverifikasi.', 'success');
        }
        return;
      }

      setLoginErrorMessage(data?.message || 'Username/email atau kata sandi tidak valid.', 'error');
      return;
    }

    setLoginErrorMessage(
      'Layanan autentikasi server belum terhubung. Pastikan deploy melalui Vercel (/api/auth) atau atur URL Web App Apps Script di "Konfigurasi Endpoint Server".',
      'error'
    );
    document.getElementById('authServerConfigBox')?.classList.remove('hidden');
  } catch (err) {
    setLoginErrorMessage('Gagal menghubungi server autentikasi: ' + (err.message || 'Koneksi terputus.'), 'error');
  } finally {
    setLoginLoading(false);
  }
}

// =========================================================================
// LOGOUT & PROTECTED ROUTE GUARD
// =========================================================================
async function logoutWorkspace(showNotice = true) {
  const directToken = readStoredDirectToken();
  const gasUrl = (typeof StorageManager !== 'undefined') ? StorageManager.getGasUrl() : '';

  try {
    if (isVercelAuthOrigin()) {
      await fetch('/api/auth', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'LOGOUT' })
      }).catch(() => {});
    }
    if (gasUrl && directToken) {
      await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'AUTH_LOGOUT', sessionToken: directToken })
      }).catch(() => {});
    }
  } finally {
    authState.authenticated = false;
    authState.session = null;
    clearClientSessionMeta();

    // Tutup semua panel aktif (catatan pribadi dan preferensi tampilan tetap aman)
    if (typeof closeBphGenerator === 'function') closeBphGenerator();
    if (typeof closeSearchModal === 'function') closeSearchModal();
    if (typeof closeBookDetailPanel === 'function') closeBookDetailPanel();
    if (typeof closeResetCacheModal === 'function') closeResetCacheModal();

    showAuthLoginScreen(showNotice ? 'Anda telah keluar dari ExpenseFlow.' : '', 'warning');
  }
}

function requireAuthenticatedRoute() {
  if (isUserAuthenticated()) {
    // Cek kedaluwarsa sisi klien sebelum navigasi; jika habis, langsung kunci & verifikasi
    const exp = authState.session?.expiresAt ? new Date(authState.session.expiresAt).getTime() : 0;
    if (exp && Date.now() >= exp) {
      handleSessionExpired('Sesi akses Anda telah kedaluwarsa. Silakan masuk kembali.');
      return false;
    }
    return true;
  }
  showAuthLoginScreen('Silakan masuk terlebih dahulu untuk mengakses workspace.', 'warning');
  return false;
}

async function initAuthGate() {
  if (authState.initialized) return authState.authenticated;
  authState.initialized = true;

  const ok = await verifySessionWithServer(false);

  // Re-validasi otomatis saat koneksi kembali online atau tab kembali aktif
  window.addEventListener('online', () => {
    if (authState.authenticated) {
      verifySessionWithServer(true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && authState.authenticated) {
      verifySessionWithServer(true);
    }
  });

  if (!_authCheckTimer) {
    _authCheckTimer = setInterval(() => {
      if (!document.hidden && authState.authenticated && navigator.onLine) {
        verifySessionWithServer(true);
      }
    }, AUTH_SESSION_CHECK_INTERVAL_MS);
  }

  return ok;
}

window.initAuthGate = initAuthGate;
window.verifySessionWithServer = verifySessionWithServer;
window.handleWorkspaceLoginSubmit = handleWorkspaceLoginSubmit;
window.logoutWorkspace = logoutWorkspace;
window.handleSessionExpired = handleSessionExpired;
window.requireAuthenticatedRoute = requireAuthenticatedRoute;
window.toggleLoginPasswordVisibility = toggleLoginPasswordVisibility;
window.toggleLoginServerConfig = toggleLoginServerConfig;
window.isUserAuthenticated = isUserAuthenticated;
window.isUserAdmin = isUserAdmin;
window.getAuthStateSnapshot = getAuthStateSnapshot;
window.getActiveDirectSessionToken = getActiveDirectSessionToken;
