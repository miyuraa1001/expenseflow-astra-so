/**
 * js/modules/auth.js
 * ExpenseFlow — NPK Workspace Access Controller (Astra Daihatsu Lampung)
 *
 * Arsitektur Validasi Akses Berbasis NPK (Master_Karyawan di Google Sheets):
 * - Satu input NPK (string, mempertahankan angka nol di awal).
 * - TIDAK pernah mengunduh Master_Karyawan atau menampilkan nama/biodata karyawan.
 * - Validasi sesi dikelola backend (HttpOnly cookie /api/auth atau server token Apps Script).
 * - Re-validasi sesi secara berkala ke backend: NPK yang dinonaktifkan langsung ditolak.
 * - Isolasi ketat catatan pribadi & cache lokal per-NPK via opaque scopeId.
 * - Logout menghapus sesi akses & in-memory state tanpa menghapus catatan milik NPK tsb.
 */

const AUTH_SESSION_META_KEY = 'EF_NPK_SESSION_META_V2';
const AUTH_DIRECT_TOKEN_KEY = 'EF_NPK_DIRECT_TOKEN_V2';
const AUTH_REVERIFY_INTERVAL_MS = 15 * 60 * 1000; // Re-validasi berkala tiap 15 menit

const authState = {
  initialized: false,
  authenticated: false,
  checking: false,
  submitting: false,
  session: null,      // { workspace, method, role, scopeId, issuedAt, expiresAt, provider }
  lastNpkAttempt: '',
  _directToken: ''
};

let _authReverifyTimer = null;

function isVercelAuthOrigin() {
  const host = window.location.hostname || '';
  return (
    (window.location.protocol === 'https:' || window.location.protocol === 'http:') &&
    !host.endsWith('github.io') &&
    window.location.protocol !== 'file:'
  );
}

function readStoredSessionMeta() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function readStoredDirectToken() {
  try {
    return authState._directToken || localStorage.getItem(AUTH_DIRECT_TOKEN_KEY) || '';
  } catch (_) {
    return authState._directToken || '';
  }
}

function persistSessionHint(session, directToken = '') {
  clearSessionHint();
  if (!session) return;
  try {
    localStorage.setItem(AUTH_SESSION_META_KEY, JSON.stringify({
      workspace: session.workspace || 'Astra Daihatsu Lampung',
      method: 'NPK Karyawan',
      role: session.role || 'member',
      scopeId: session.scopeId || '',
      issuedAt: session.issuedAt || new Date().toISOString(),
      expiresAt: session.expiresAt || '',
      provider: session.provider || 'master-karyawan'
    }));
    if (directToken) {
      authState._directToken = directToken;
      localStorage.setItem(AUTH_DIRECT_TOKEN_KEY, directToken);
    }
  } catch (_) {}
}

function clearSessionHint() {
  authState._directToken = '';
  try {
    localStorage.removeItem(AUTH_SESSION_META_KEY);
    localStorage.removeItem(AUTH_DIRECT_TOKEN_KEY);
    sessionStorage.removeItem('EF_WORKSPACE_SESSION_META_V1');
    sessionStorage.removeItem('EF_WORKSPACE_DIRECT_TOKEN_V1');
    localStorage.removeItem('EF_WORKSPACE_SESSION_META_V1');
    localStorage.removeItem('EF_WORKSPACE_DIRECT_TOKEN_V1');
  } catch (_) {}
}

function getActiveDirectSessionToken() {
  return readStoredDirectToken();
}

function getAuthRequestHeaders(extraHeaders = {}) {
  const headers = { ...extraHeaders };
  const token = readStoredDirectToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function isUserAuthenticated() {
  return Boolean(authState.authenticated && authState.session && authState.session.scopeId);
}

function isUserAdmin() {
  return Boolean(isUserAuthenticated() && authState.session?.role === 'admin');
}

function syncAdminOnlyUi() {
  const admin = isUserAdmin();
  document.documentElement.dataset.userRole = admin ? 'admin' : 'member';
  document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
    el.classList.toggle('hidden', !admin);
  });
}

function getAuthStateSnapshot() {
  return {
    authenticated: isUserAuthenticated(),
    session: authState.session ? { ...authState.session } : null
  };
}

function setLoginFeedback(msg = '', opts = {}) {
  const { tone = 'error', allowRetry = false } = opts;
  const box = document.getElementById('authLoginAlert');
  const txt = document.getElementById('authLoginAlertText');
  const retryBtn = document.getElementById('authRetryBtn');
  if (!box || !txt) return;

  if (!msg) {
    box.classList.add('hidden');
    txt.textContent = '';
    if (retryBtn) retryBtn.classList.add('hidden');
    return;
  }

  txt.textContent = msg;
  box.className = tone === 'warning'
    ? 'ef-alert-warning ef-login-error-in rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start justify-between gap-2'
    : 'ef-alert-danger ef-login-error-in rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start justify-between gap-2';
  box.classList.remove('hidden');

  if (retryBtn) {
    retryBtn.classList.toggle('hidden', !allowRetry);
  }
}

function setLoginLoading(loading) {
  authState.submitting = Boolean(loading);
  const btn = document.getElementById('authLoginSubmitBtn');
  const label = document.getElementById('authLoginSubmitLabel');
  const spinner = document.getElementById('authLoginSpinner');
  const npkInp = document.getElementById('authNpkInput');

  if (btn) btn.disabled = authState.submitting;
  if (npkInp) npkInp.disabled = authState.submitting;
  if (spinner) spinner.classList.toggle('hidden', !authState.submitting);
  if (label) label.textContent = authState.submitting ? 'Memvalidasi NPK...' : 'Masuk ke Workspace';
}

function showAuthLoginScreen(message = '', opts = {}) {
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

  const gasInp = document.getElementById('authGasEndpointInput');
  if (gasInp && typeof StorageManager !== 'undefined') {
    gasInp.value = StorageManager.getGasUrl() || '';
  }

  setLoginFeedback(message, opts);
  if (typeof refreshLucideIcons === 'function' && loginScreen) {
    refreshLucideIcons(loginScreen, true);
  }
  requestAnimationFrame(() => {
    document.getElementById('authNpkInput')?.focus();
  });
}

function unlockWorkspaceShell(session, directToken = '') {
  const prevScopeId = authState.session?.scopeId || '';
  const wasAlreadyUnlocked = Boolean(authState.authenticated && prevScopeId && prevScopeId === (session?.scopeId || ''));

  authState.authenticated = true;
  authState.session = session;
  persistSessionHint(session, directToken || readStoredDirectToken());

  // Aktifkan scope terisolasi khusus untuk sesi NPK ini SEBELUM membaca notes/cache
  if (typeof StorageManager !== 'undefined' && typeof StorageManager.setActiveScope === 'function') {
    StorageManager.setActiveScope(session.scopeId || '');
  }

  const loginScreen = document.getElementById('authLoginScreen');
  const appShell = document.getElementById('appWorkspaceShell');
  const bootLoader = document.getElementById('authBootOverlay');

  if (bootLoader) bootLoader.classList.add('hidden');
  if (loginScreen) loginScreen.classList.add('hidden');
  if (appShell) {
    appShell.classList.remove('hidden');
    appShell.removeAttribute('aria-hidden');
    if (!wasAlreadyUnlocked) {
      appShell.classList.remove('view-enter');
      void appShell.offsetWidth;
      appShell.classList.add('view-enter');
    }
  }

  // Kosongkan input NPK di DOM setelah verifikasi berhasil
  const npkInp = document.getElementById('authNpkInput');
  if (npkInp) npkInp.value = '';
  setLoginFeedback('');
  syncAdminOnlyUi();

  if (!wasAlreadyUnlocked) {
    if (typeof window.onWorkspaceAuthenticated === 'function') {
      window.onWorkspaceAuthenticated(session);
    }
    if (typeof renderSettingsView === 'function') {
      renderSettingsView();
    }
  }
}

function lockAndClearActiveSession(reason = '', tone = 'warning') {
  const wasAuthenticated = authState.authenticated;
  authState.authenticated = false;
  authState.session = null;
  clearSessionHint();

  // Bersihkan in-memory state & scope aktif (catatan pribadi milik NPK tsb tetap tersimpan aman & terisolasi)
  if (typeof StorageManager !== 'undefined' && typeof StorageManager.clearInMemoryWorkspaceState === 'function') {
    StorageManager.clearInMemoryWorkspaceState();
  }

  // Tutup semua panel/modal terbuka
  if (typeof closeBphGenerator === 'function') closeBphGenerator();
  if (typeof closeSearchModal === 'function') closeSearchModal();
  if (typeof closeBookDetailPanel === 'function') closeBookDetailPanel();
  if (typeof closeNoteModal === 'function') closeNoteModal();
  if (typeof closeContributeModal === 'function') closeContributeModal();
  if (typeof closeResetCacheModal === 'function') closeResetCacheModal();
  if (typeof closeMobileSettingsSheet === 'function') closeMobileSettingsSheet();

  showAuthLoginScreen(reason, { tone });
  if (wasAuthenticated && reason && typeof showToast === 'function') {
    showToast(reason, 'info');
  }
}

function handleSessionExpired(reason = 'Sesi akses telah berakhir atau NPK dinonaktifkan. Masukkan NPK Anda kembali.') {
  lockAndClearActiveSession(reason, 'warning');
}

function toggleLoginServerConfig() {
  const box = document.getElementById('authServerConfigBox');
  if (box) box.classList.toggle('hidden');
}

// =========================================================================
// PERIODIC & STARTUP SERVER SESSION VERIFICATION
// =========================================================================
async function verifySessionWithServer(silent = false) {
  if (authState.checking) return authState.authenticated;
  authState.checking = true;

  try {
    // 1. Jalur Vercel Serverless (/api/auth HttpOnly cookie + Bearer fallback untuk PWA mobile)
    if (isVercelAuthOrigin()) {
      try {
        const res = await fetch('/api/auth', {
          method: 'GET',
          credentials: 'include',
          headers: getAuthRequestHeaders(),
          cache: 'no-store'
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.authenticated && data.session) {
            unlockWorkspaceShell(data.session, data.sessionToken || readStoredDirectToken());
            return true;
          }
          if (res.status === 401) {
            const msg = (data.code === 'NPK_INACTIVE' || data.code === 'SESSION_EXPIRED')
              ? (data.message || 'Akses Anda telah dinonaktifkan atau sesi berakhir.')
              : '';
            if (msg || authState.authenticated) {
              lockAndClearActiveSession(msg, 'warning');
            } else if (!silent) {
              showAuthLoginScreen('');
            }
            return false;
          }
        }
        // Respons 5xx atau non-JSON sementara -> pertahankan sesi tersimpan (jangan logout paksa)
        if (tryOfflineGraceSession(silent)) return true;
      } catch (_) {
        // Gangguan jaringan sementara / PWA wake-up -> pertahankan sesi tersimpan
        if (tryOfflineGraceSession(silent)) return true;
      }
    }

    // 2. Jalur Direct Google Apps Script (AUTH_VERIFY + re-check Master_Karyawan)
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
        if (data && data.status === 'success' && data.authenticated && data.scopeId) {
          const sess = {
            workspace: data.workspace || 'Astra Daihatsu Lampung',
            method: 'NPK Karyawan',
            role: data.role === 'admin' ? 'admin' : 'member',
            scopeId: data.scopeId,
            issuedAt: data.issuedAt || new Date().toISOString(),
            expiresAt: data.expiresAt || '',
            provider: 'master-karyawan-sheets'
          };
          unlockWorkspaceShell(sess, directToken);
          return true;
        }
        lockAndClearActiveSession(data?.message || 'Akses tidak valid atau NPK sudah dinonaktifkan.', 'warning');
        return false;
      } catch (_) {
        return tryOfflineGraceSession(silent);
      }
    }

    authState.authenticated = false;
    authState.session = null;
    if (!silent) showAuthLoginScreen('');
    return false;
  } finally {
    authState.checking = false;
  }
}

function tryOfflineGraceSession(silent = false) {
  const meta = readStoredSessionMeta();
  if (meta && meta.scopeId && meta.expiresAt && new Date(meta.expiresAt).getTime() > Date.now()) {
    unlockWorkspaceShell({ ...meta, offlineGrace: true }, readStoredDirectToken());
    return true;
  }
  if (meta && meta.expiresAt && new Date(meta.expiresAt).getTime() <= Date.now()) {
    lockAndClearActiveSession('Sesi offline telah kedaluwarsa. Sambungkan internet untuk verifikasi NPK.', 'warning');
    return false;
  }
  authState.authenticated = false;
  authState.session = null;
  if (!silent) showAuthLoginScreen('');
  return false;
}

// =========================================================================
// NPK LOGIN SUBMISSION & CONNECTION RETRY
// =========================================================================
async function handleWorkspaceLoginSubmit(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (authState.submitting) return;

  const npkInp = document.getElementById('authNpkInput');
  // Pertahankan angka nol di awal sebagai string (TIDAK pernah konversi ke Number)
  const npk = String(npkInp?.value || '').trim().toUpperCase();
  const customGasUrl = (document.getElementById('authGasEndpointInput')?.value || '').trim();

  if (!npk) {
    setLoginFeedback('Masukkan NPK Anda terlebih dahulu.', { tone: 'error', allowRetry: false });
    npkInp?.focus();
    return;
  }

  authState.lastNpkAttempt = npk;

  if (customGasUrl && typeof StorageManager !== 'undefined') {
    StorageManager.setGasUrl(customGasUrl);
  }

  if (navigator.onLine === false) {
    setLoginFeedback('Koneksi internet terputus. Periksa jaringan Anda lalu coba lagi.', { tone: 'error', allowRetry: true });
    return;
  }

  setLoginFeedback('');
  setLoginLoading(true);

  try {
    let handledByVercel = false;

    // Prioritas 1: Vercel Serverless /api/auth (HTTPS + HttpOnly Cookie)
    if (isVercelAuthOrigin() && !customGasUrl) {
      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'LOGIN_NPK', npk })
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          handledByVercel = true;
          const data = await res.json();
          if (res.ok && data.status === 'success' && data.authenticated && data.session) {
            unlockWorkspaceShell(data.session, data.sessionToken || '');
            if (typeof showToast === 'function') {
              showToast('NPK terverifikasi. Selamat datang di ExpenseFlow.', 'success');
            }
            return;
          }
          const isConnErr = res.status >= 500 || data.code === 'CONNECTION_ERROR';
          setLoginFeedback(
            data.message || 'Akses ditolak. Pastikan NPK Anda terdaftar dan berstatus aktif.',
            { tone: 'error', allowRetry: isConnErr }
          );
          return;
        }
      } catch (_) {
        setLoginFeedback('Gangguan koneksi ke server validasi. Silakan coba lagi.', { tone: 'error', allowRetry: true });
        return;
      }
    }

    // Prioritas 2: Direct Google Apps Script Web App (kode.gs -> AUTH_NPK_LOGIN -> Master_Karyawan)
    const gasUrl = customGasUrl || (typeof StorageManager !== 'undefined' ? StorageManager.getGasUrl() : '');
    if (!handledByVercel && gasUrl) {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'AUTH_NPK_LOGIN',
          payload: { npk }
        })
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { status: 'error', code: 'CONNECTION_ERROR', message: 'Respons server validasi tidak valid.' };
      }

      if (data && data.status === 'success' && data.authenticated && data.sessionToken && data.scopeId) {
        const sess = {
          workspace: data.workspace || 'Astra Daihatsu Lampung',
          method: 'NPK Karyawan',
          role: data.role === 'admin' ? 'admin' : 'member',
          scopeId: data.scopeId,
          issuedAt: data.issuedAt || new Date().toISOString(),
          expiresAt: data.expiresAt || '',
          provider: 'master-karyawan-sheets'
        };
        unlockWorkspaceShell(sess, data.sessionToken);
        if (typeof showToast === 'function') {
          showToast('NPK terverifikasi. Selamat datang di ExpenseFlow.', 'success');
        }
        return;
      }

      setLoginFeedback(
        data?.message || 'Akses ditolak. Pastikan NPK Anda terdaftar dan berstatus aktif.',
        { tone: 'error', allowRetry: data?.code === 'CONNECTION_ERROR' }
      );
      return;
    }

    setLoginFeedback(
      'Endpoint validasi Master_Karyawan belum terhubung. Atur URL Web App Apps Script pada "Endpoint Server" atau jalankan melalui Vercel.',
      { tone: 'error', allowRetry: true }
    );
    document.getElementById('authServerConfigBox')?.classList.remove('hidden');
  } catch (_) {
    setLoginFeedback('Gangguan koneksi ke server validasi. Periksa jaringan lalu coba lagi.', { tone: 'error', allowRetry: true });
  } finally {
    setLoginLoading(false);
  }
}

function retryWorkspaceLogin() {
  const npkInp = document.getElementById('authNpkInput');
  if (npkInp && !npkInp.value && authState.lastNpkAttempt) {
    npkInp.value = authState.lastNpkAttempt;
  }
  handleWorkspaceLoginSubmit();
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
    lockAndClearActiveSession(showNotice ? 'Anda telah keluar dari ExpenseFlow.' : '', 'warning');
  }
}

function requireAuthenticatedRoute() {
  if (isUserAuthenticated()) {
    const exp = authState.session?.expiresAt ? new Date(authState.session.expiresAt).getTime() : 0;
    if (exp && Date.now() >= exp) {
      handleSessionExpired('Sesi akses Anda telah berakhir. Masukkan NPK Anda kembali.');
      return false;
    }
    return true;
  }
  showAuthLoginScreen('Masukkan NPK Anda terlebih dahulu untuk mengakses workspace.', { tone: 'warning' });
  return false;
}

async function initAuthGate() {
  if (authState.initialized) return authState.authenticated;
  authState.initialized = true;

  const ok = await verifySessionWithServer(false);

  window.addEventListener('online', () => {
    if (authState.authenticated) verifySessionWithServer(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && authState.authenticated) verifySessionWithServer(true);
  });

  if (!_authReverifyTimer) {
    _authReverifyTimer = setInterval(() => {
      if (!document.hidden && authState.authenticated && navigator.onLine) {
        verifySessionWithServer(true);
      }
    }, AUTH_REVERIFY_INTERVAL_MS);
  }

  return ok;
}

window.initAuthGate = initAuthGate;
window.verifySessionWithServer = verifySessionWithServer;
window.handleWorkspaceLoginSubmit = handleWorkspaceLoginSubmit;
window.retryWorkspaceLogin = retryWorkspaceLogin;
window.logoutWorkspace = logoutWorkspace;
window.handleSessionExpired = handleSessionExpired;
window.requireAuthenticatedRoute = requireAuthenticatedRoute;
window.toggleLoginServerConfig = toggleLoginServerConfig;
window.isUserAuthenticated = isUserAuthenticated;
window.isUserAdmin = isUserAdmin;
window.syncAdminOnlyUi = syncAdminOnlyUi;
window.getAuthStateSnapshot = getAuthStateSnapshot;
window.getActiveDirectSessionToken = getActiveDirectSessionToken;
window.getAuthRequestHeaders = getAuthRequestHeaders;
