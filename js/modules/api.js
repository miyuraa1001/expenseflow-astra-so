/**
 * js/modules/api.js
 * ExpenseFlow v4 — Sinkronisasi 3-Sheet Database Realtime & Kontribusi Kolaboratif
 * 1. Master GL Reference      (12 kolom pola BPH & GL Account)
 * 2. Referensi Kode Aktivitas (88+ kode aktivitas 3-karakter YYY)
 * 3. Log_Kontribusi_BPH       (15 kolom riwayat perubahan Nama & NPK)
 */

const SPREADSHEET_ID = '1wLDVXInlhwaaFr9Hs7uIN2VuPlwIkKED2G9ejFn7Tik';
const SHEET_MASTER_GL = 'Master GL Reference';
const SHEET_ACTIVITY_CODES = 'Referensi Kode Aktivitas';
const SHEET_HISTORY_LOG = 'Log_Kontribusi_BPH';
const SHEET_TAX_RULES = 'Tax_Rules_UU_HPP';

function buildGvizUrl(sheetName) {
  return `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(sheetName)}`;
}

function cleanCellVal(cell) {
  if (!cell) return '';
  const raw = cell.f !== undefined && cell.f !== null ? cell.f : cell.v;
  return raw !== null && raw !== undefined ? String(raw).trim() : '';
}

function normalizeGlDigits(val) {
  return String(val || '').replace(/\.0$/, '').replace(/\s+/g, '').trim();
}

/**
 * Deteksi apakah halaman berjalan di origin Vercel yang memiliki /api/proxy
 */
function canUseVercelProxy() {
  return (
    window.location.protocol === 'https:' &&
    !window.location.hostname.endsWith('github.io') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  );
}

/**
 * Simpan konfigurasi GAS URL & Bearer Token dari menu Advanced Settings (Khusus Admin)
 */
function saveGasConfig() {
  if (typeof isUserAdmin === 'function' && !isUserAdmin()) {
    showToast('Hanya administrator terotorisasi yang dapat mengubah konfigurasi endpoint.', 'error');
    return;
  }
  const url = (document.getElementById('cfgGasUrl')?.value || '').trim();
  const token = (document.getElementById('cfgApiToken')?.value || '').trim();

  StorageManager.setGasUrl(url);
  StorageManager.setApiToken(token);
  showToast('Konfigurasi Endpoint Apps Script disimpan.', 'success');

  fetchFromGoogleSheets(true, true);
}

/**
 * Uji koneksi backend Apps Script (atau /api/proxy berautentikasi)
 */
async function testGasConnection() {
  const manualUrl = (document.getElementById('cfgGasUrl')?.value || '').trim();
  const useProxy = !manualUrl && canUseVercelProxy();
  const targetUrl = manualUrl || (useProxy ? '/api/proxy' : '');

  if (!targetUrl) {
    showToast('URL Endpoint Apps Script belum diatur.', 'error');
    return;
  }

  showToast('Menguji koneksi ke backend Apps Script...', 'info');
  try {
    const authHeaders = (typeof getAuthRequestHeaders === 'function') ? getAuthRequestHeaders() : {};
    const res = await fetch(targetUrl, useProxy ? { credentials: 'include', headers: authHeaders } : {});
    if (res.status === 401) {
      if (typeof handleSessionExpired === 'function') handleSessionExpired();
      return;
    }
    const data = await res.json();
    if (data && data.status === 'online') {
      const glCnt = data.counts?.masterGL ?? '-';
      const actCnt = data.counts?.activityCodes ?? '-';
      showToast(`Backend online (${data.version || 'v4'}) · ${glCnt} pola GL & ${actCnt} kode YYY.`, 'success');
      const dot = document.getElementById('sidebarSyncDot');
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    } else if (data && data.status === 'error') {
      showToast(data.message || 'Backend menolak permintaan.', 'error');
    } else {
      showToast('Backend merespons namun format tidak dikenali.', 'info');
    }
  } catch (err) {
    showToast('Koneksi gagal. Periksa jaringan atau status deploy Web App.', 'error');
  }
}

function toggleGasConfigCollapsible() {
  const panel = document.getElementById('gasConfigCollapsible');
  if (panel) panel.classList.toggle('hidden');
}

/**
 * Update statistik pada halaman Setting (delegasi ke renderSettingsView)
 */
function updateAccountViewStats() {
  if (typeof renderSettingsView === 'function') {
    const accView = document.getElementById('view-account');
    if (accView && !accView.classList.contains('hidden')) {
      renderSettingsView();
    }
  }
}

/**
 * Update status badge di halaman Book
 */
function updateCoaLiveStatusUi() {
  if (typeof updateBookHeaderStats === 'function') {
    updateBookHeaderStats();
  }
}

// ==============================================================================
// DIRECT GVIZ PARSERS (3 SHEETS)
// ==============================================================================

async function fetchGvizTable(sheetName) {
  try {
    const res = await fetch(buildGvizUrl(sheetName));
    if (!res.ok) return null;
    const text = await res.text();
    const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]+)\);/);
    if (!match) return null;
    const json = JSON.parse(match[1]);
    return (json.table && Array.isArray(json.table.rows)) ? json.table.rows : [];
  } catch (err) {
    console.warn(`GViz fetch failed for "${sheetName}":`, err);
    return null;
  }
}

async function fetchDirectGvizAll() {
  const [glRows, actRows, logRows, taxRows] = await Promise.all([
    fetchGvizTable(SHEET_MASTER_GL),
    fetchGvizTable(SHEET_ACTIVITY_CODES),
    fetchGvizTable(SHEET_HISTORY_LOG),
    fetchGvizTable(SHEET_TAX_RULES)
  ]);

  let taxRules = [];
  const taxRuleMap = {};
  if (Array.isArray(taxRows) && taxRows.length > 0) {
    taxRows.forEach((r, idx) => {
      const c = r.c || [];
      const taxFlag = cleanCellVal(c[0]).toUpperCase();
      if (!taxFlag || taxFlag === 'TAX_FLAG') return;
      const ruleObj = {
        rowNumber: idx + 2,
        taxFlag,
        jenisPajak: cleanCellVal(c[1]),
        tarifPersentase: cleanCellVal(c[2]),
        rumusCaraHitung: cleanCellVal(c[3]),
        dasarHukum: cleanCellVal(c[4]),
        ketentuanCaraPotong: cleanCellVal(c[5])
      };
      taxRules.push(ruleObj);
      taxRuleMap[taxFlag] = ruleObj;
    });
  }

  let masterGL = null;
  if (Array.isArray(glRows) && glRows.length > 0) {
    masterGL = [];
    glRows.forEach((r, idx) => {
      const c = r.c || [];
      const idPola = cleanCellVal(c[0]);
      const glAccount = normalizeGlDigits(cleanCellVal(c[1]));
      if (!idPola && !glAccount) return;
      if (idPola.toLowerCase() === 'id_pola') return;

      const kodeYYY = cleanCellVal(c[4]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
      const statusKode = cleanCellVal(c[5]) || (kodeYYY.length === 3 ? 'LENGKAP' : 'PERLU_KODE_YYY');
      const skorRaw = parseInt(cleanCellVal(c[11]).replace(/[^0-9]/g, ''), 10);

      const taxFlag = cleanCellVal(c[12]).toUpperCase();
      const matchedRule = taxFlag ? (taxRuleMap[taxFlag] || null) : null;

      masterGL.push({
        rowNumber: idx + 2,
        idPola,
        glAccount,
        namaGLAccount: cleanCellVal(c[2]),
        kategoriBab: cleanCellVal(c[3]),
        kodeYYY,
        statusKode,
        aktivitasInti: cleanCellVal(c[6]),
        konteksPilihan: cleanCellVal(c[7]),
        templateBPH: cleanCellVal(c[8]),
        contohBPHRiil: cleanCellVal(c[9]),
        catatanAuditPajak: cleanCellVal(c[10]),
        skorPopularitas: isNaN(skorRaw) ? 0 : skorRaw,
        taxFlag,
        statusPajak: taxFlag,
        jenisPajak: cleanCellVal(c[13]) || (matchedRule ? matchedRule.jenisPajak : ''),
        tarifPersentase: cleanCellVal(c[14]) || (matchedRule ? matchedRule.tarifPersentase : ''),
        rumusCaraHitung: cleanCellVal(c[15]) || (matchedRule ? matchedRule.rumusCaraHitung : ''),
        dasarHukum: cleanCellVal(c[16]) || (matchedRule ? matchedRule.dasarHukum : ''),
        ketentuanCaraPotong: cleanCellVal(c[17]) || (matchedRule ? matchedRule.ketentuanCaraPotong : '')
      });
    });
  }

  let activityCodes = null;
  if (Array.isArray(actRows) && actRows.length > 0) {
    activityCodes = [];
    actRows.forEach((r, idx) => {
      const c = r.c || [];
      const kodeYYY = cleanCellVal(c[0]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
      const keteranganAktivitas = cleanCellVal(c[1]);
      if (!kodeYYY || cleanCellVal(c[0]).toLowerCase() === 'kode_yyy') return;
      activityCodes.push({
        rowNumber: idx + 2,
        kodeYYY,
        keteranganAktivitas
      });
    });
  }

  let historyLogs = null;
  if (Array.isArray(logRows)) {
    historyLogs = [];
    for (let i = logRows.length - 1; i >= 0; i--) {
      const c = logRows[i].c || [];
      const idLog = cleanCellVal(c[0]);
      if (!idLog || idLog.toLowerCase() === 'id_log') continue;
      historyLogs.push({
        idLog,
        timestamp: cleanCellVal(c[1]),
        namaKontributor: cleanCellVal(c[2]),
        npk: cleanCellVal(c[3]),
        cabangSpc: cleanCellVal(c[4]),
        jenisAksi: cleanCellVal(c[5]),
        sheetTarget: cleanCellVal(c[6]),
        idTarget: cleanCellVal(c[7]),
        glAccount: normalizeGlDigits(cleanCellVal(c[8])),
        kodeYYY: cleanCellVal(c[9]).toUpperCase().slice(0, 3),
        ringkasanPerubahan: cleanCellVal(c[10]),
        dataSebelum: cleanCellVal(c[11]),
        dataSesudah: cleanCellVal(c[12]),
        alasanCatatan: cleanCellVal(c[13]),
        statusReview: cleanCellVal(c[14]) || 'LIVE_AUTO'
      });
    }
  }

  return { masterGL, activityCodes, historyLogs, taxRules };
}

/**
 * Terapkan seluruh data 4-sheet (Master GL, Kode YYY, Tax Rules UU HPP, Audit History)
 */
function applyDatabaseSnapshot(masterGL, activityCodes, historyLogs, taxRules) {
  if (Array.isArray(taxRules) && taxRules.length > 0) {
    window.appState.taxRules = taxRules;
    if (typeof StorageManager.saveTaxRules === 'function') StorageManager.saveTaxRules(taxRules);
  }
  if (Array.isArray(masterGL) && masterGL.length > 0) {
    window.appState.masterGL = masterGL;
    window.appState.masterCoa = masterGL;
    StorageManager.saveMasterGL(masterGL);
  }
  if (Array.isArray(activityCodes) && activityCodes.length > 0) {
    window.appState.activityCodes = activityCodes;
    StorageManager.saveActivityCodes(activityCodes);
  }
  if (Array.isArray(historyLogs)) {
    window.appState.contributionHistory = historyLogs;
    StorageManager.saveContributionHistory(historyLogs);
  }

  if (typeof updateCoaFromData === 'function') {
    updateCoaFromData(window.appState.masterGL);
  }
  const accView = document.getElementById('view-account');
  if (accView && !accView.classList.contains('hidden')) {
    updateAccountViewStats();
  }
  updateCoaLiveStatusUi();
}

let _lastSyncEpochMs = 0;

/**
 * Sinkronisasi Utama: Coba Apps Script / Proxy (?action=GET_ALL) -> Fallback Direct GViz 3-Sheet
 * Hemat baterai & jaringan: skip background sync otomatis bila tab tersembunyi atau baru sinkron < 180 dtk.
 */
async function fetchFromGoogleSheets(showNotification = true, forceSync = false) {
  if (typeof isUserAuthenticated === 'function' && !isUserAuthenticated()) {
    return;
  }

  const now = Date.now();
  const hasExistingData = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
  if (!forceSync && !showNotification && hasExistingData && (document.hidden || (now - _lastSyncEpochMs) < 180000)) {
    return;
  }

  if (navigator.onLine === false) {
    window.appState.syncMeta = {
      ...(window.appState.syncMeta || {}),
      state: hasExistingData ? 'cache' : 'error',
      errorMessage: 'Perangkat sedang offline. Menampilkan data cache lokal.'
    };
    updateAccountViewStats();
    if (showNotification) showToast('Perangkat offline. Tidak dapat menyinkronkan ke server.', 'error');
    return;
  }

  const gasUrl = StorageManager.getGasUrl();
  window.appState.coaLoading = !hasExistingData;
  window.appState.syncMeta = {
    ...(window.appState.syncMeta || {}),
    state: 'syncing',
    errorMessage: ''
  };
  updateAccountViewStats();
  if (!hasExistingData && typeof renderDashboard === 'function') {
    renderDashboard();
  }

  const syncIcon = document.getElementById('syncIconSvg');
  const accSyncIcon = document.getElementById('accSyncIcon');
  const coaSyncIcon = document.getElementById('coaSyncBtnIcon');
  const statusLabel = document.getElementById('syncStatusLabel');
  const btnAccountSync = document.getElementById('btnAccountSyncNow');

  if (syncIcon) syncIcon.classList.add('animate-spin', 'text-blue-500');
  if (accSyncIcon) accSyncIcon.classList.add('animate-spin');
  if (coaSyncIcon) coaSyncIcon.classList.add('animate-spin');
  if (statusLabel) statusLabel.textContent = 'Menyinkronkan...';
  if (btnAccountSync) btnAccountSync.classList.add('opacity-75', 'pointer-events-none');

  let synced = false;
  let syncSource = '';
  let syncErrorMsg = '';

  try {
    const useProxy = !gasUrl && canUseVercelProxy();
    const apiBase = gasUrl || (useProxy ? '/api/proxy' : '');
    if (apiBase) {
      try {
        const sep = apiBase.includes('?') ? '&' : '?';
        const directToken = (typeof getActiveDirectSessionToken === 'function') ? getActiveDirectSessionToken() : '';
        const tokParam = (!useProxy && directToken) ? `&sessionToken=${encodeURIComponent(directToken)}` : '';
        const authHeaders = (typeof getAuthRequestHeaders === 'function') ? getAuthRequestHeaders() : {};
        const res = await fetch(`${apiBase}${sep}action=GET_ALL&historyLimit=60${tokParam}`, useProxy ? { credentials: 'include', headers: authHeaders } : {});
        if (res.status === 401) {
          if (typeof handleSessionExpired === 'function') {
            handleSessionExpired('Sesi akses Anda telah kedaluwarsa. Silakan masuk kembali.');
          }
          return;
        }
        if (res.ok) {
          const json = await res.json();
          if (json && (json.code === 'SESSION_EXPIRED' || json.code === 'UNAUTHORIZED')) {
            if (typeof handleSessionExpired === 'function') handleSessionExpired(json.message);
            return;
          }
          if (json && json.status === 'success' && Array.isArray(json.masterGL) && json.masterGL.length > 0) {
            if (Array.isArray(json.customSpcTypes) && typeof applySyncedCustomSpcTypes === 'function') {
              applySyncedCustomSpcTypes(json.customSpcTypes);
            }
            applyDatabaseSnapshot(json.masterGL, json.activityCodes, json.recentHistory, json.taxRules);
            synced = true;
            syncSource = 'gas';
          }
        }
      } catch (gasErr) {
        syncErrorMsg = gasErr?.message || 'Gagal menjangkau Apps Script.';
        console.warn('GAS GET_ALL fallback ke GViz:', gasErr);
      }
    }

    if (!synced) {
      const gviz = await fetchDirectGvizAll();
      if (gviz.masterGL && gviz.masterGL.length > 0) {
        applyDatabaseSnapshot(gviz.masterGL, gviz.activityCodes, gviz.historyLogs, gviz.taxRules);
        synced = true;
        syncSource = 'gviz';
        syncErrorMsg = '';
      } else {
        syncErrorMsg = syncErrorMsg || 'Gagal menjangkau sumber Master Google Sheets.';
      }
    }

    const syncedIso = synced ? new Date().toISOString() : (window.appState.syncMeta?.lastSyncedAt || StorageManager.getLastSyncAt());
    if (synced) {
      _lastSyncEpochMs = Date.now();
      StorageManager.setLastSyncAt(syncedIso);
    }
    const hasCached = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
    window.appState.syncMeta = {
      state: synced ? 'live' : 'error',
      source: synced ? syncSource : (hasCached ? 'cache' : ''),
      lastSyncedAt: syncedIso,
      errorMessage: synced ? '' : syncErrorMsg
    };

    const dot = document.getElementById('sidebarSyncDot');
    if (dot) {
      dot.className = synced
        ? 'w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0'
        : (hasCached ? 'w-2 h-2 rounded-full bg-amber-500 flex-shrink-0' : 'w-2 h-2 rounded-full bg-rose-500 flex-shrink-0');
    }
    if (statusLabel) statusLabel.textContent = synced ? 'Tersinkron' : (hasCached ? 'Cache Lokal' : 'Gagal Sinkron');

    if (showNotification) {
      if (synced) {
        showToast(
          `Sinkron selesai: ${window.appState.masterGL.length} pola GL & ${window.appState.activityCodes.length} kode YYY.`,
          'success'
        );
      } else {
        showToast(syncErrorMsg || 'Sinkronisasi gagal. Menampilkan cache lokal.', 'error');
      }
    }
  } catch (err) {
    console.warn('Sync error:', err);
    const hasCached = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
    window.appState.syncMeta = {
      state: 'error',
      source: hasCached ? 'cache' : '',
      lastSyncedAt: window.appState.syncMeta?.lastSyncedAt || StorageManager.getLastSyncAt(),
      errorMessage: err?.message || 'Koneksi sinkronisasi gagal.'
    };
    if (statusLabel) statusLabel.textContent = hasCached ? 'Cache Lokal' : 'Gagal Sinkron';
    if (showNotification) {
      showToast('Sinkronisasi gagal. Menampilkan data tersimpan lokal.', 'error');
    }
  } finally {
    window.appState.coaLoading = false;
    const dashView = document.getElementById('view-dashboard');
    if (dashView && !dashView.classList.contains('hidden') && typeof renderDashboard === 'function') {
      renderDashboard();
    }
    updateAccountViewStats();
    if (syncIcon) syncIcon.classList.remove('animate-spin');
    if (accSyncIcon) accSyncIcon.classList.remove('animate-spin');
    if (coaSyncIcon) coaSyncIcon.classList.remove('animate-spin');
    if (btnAccountSync) btnAccountSync.classList.remove('opacity-75', 'pointer-events-none');
  }
}

/**
 * Kirim Kontribusi Kolaboratif (Tambah Pola, Lengkapi Kode YYY, Tambah Kode Aktivitas) ke kode.gs
 * Wajib menyertakan Nama & NPK tanpa perlu login.
 */
async function submitContributionToBackend(action, payload) {
  const gasUrl = StorageManager.getGasUrl();
  const token = StorageManager.getApiToken();
  const useProxy = !gasUrl && canUseVercelProxy();

  if (!gasUrl && !useProxy) {
    return {
      status: 'error',
      needsConfig: true,
      message: 'URL Web App Google Apps Script belum diatur. Silakan tempel URL & Token di menu Setting terlebih dahulu.'
    };
  }

  try {
    const endpoint = useProxy ? '/api/proxy' : gasUrl;
    const reqBody = { action, payload };
    const directToken = (typeof getActiveDirectSessionToken === 'function') ? getActiveDirectSessionToken() : '';
    if (!useProxy && directToken) reqBody.sessionToken = directToken;
    if (!useProxy && token) reqBody.token = token;

    const postHeaders = {
      'Content-Type': useProxy ? 'application/json' : 'text/plain;charset=utf-8',
      ...(useProxy && typeof getAuthRequestHeaders === 'function' ? getAuthRequestHeaders() : {})
    };
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: useProxy ? 'include' : 'same-origin',
      headers: postHeaders,
      body: JSON.stringify(reqBody)
    });

    if (response.status === 401) {
      if (typeof handleSessionExpired === 'function') {
        handleSessionExpired('Sesi Anda telah kedaluwarsa. Silakan masuk kembali untuk menyimpan perubahan.');
      }
      return { status: 'error', code: 'SESSION_EXPIRED', message: 'Sesi telah kedaluwarsa.' };
    }

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { status: 'error', message: 'Respons backend tidak valid.' };
    }

    if (parsed.code === 'SESSION_EXPIRED' || parsed.code === 'UNAUTHORIZED') {
      if (typeof handleSessionExpired === 'function') handleSessionExpired(parsed.message);
      return parsed;
    }

    if (parsed.status === 'success') {
      fetchFromGoogleSheets(false, true);
    }
    return parsed;
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal mengirim perubahan ke Google Spreadsheet: ' + err.message
    };
  }
}

// =========================================================================
// CLOUD SYNC CATATAN PRIBADI PER-NPK (User_Notes di Google Sheets)
// =========================================================================
let _notesCloudSyncTimer = null;

function mergeCloudAndLocalNotes(cloudNotes, localNotes) {
  const byId = new Map();
  (Array.isArray(cloudNotes) ? cloudNotes : []).forEach(n => {
    if (n && n.id) byId.set(n.id, n);
  });
  let localHadNewer = false;
  (Array.isArray(localNotes) ? localNotes : []).forEach(local => {
    if (!local || !local.id) return;
    const existing = byId.get(local.id);
    if (!existing) {
      byId.set(local.id, local);
      localHadNewer = true;
    } else {
      const localTs = new Date(local.updatedAt || local.createdAt || 0).getTime();
      const cloudTs = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      if (localTs > cloudTs) {
        byId.set(local.id, local);
        localHadNewer = true;
      }
    }
  });
  return { merged: Array.from(byId.values()), localHadNewer };
}

async function fetchUserNotesFromCloud() {
  if (typeof isUserAuthenticated === 'function' && !isUserAuthenticated()) return;
  if (navigator.onLine === false) return;

  const gasUrl = StorageManager.getGasUrl();
  const useProxy = !gasUrl && canUseVercelProxy();
  const apiBase = gasUrl || (useProxy ? '/api/proxy' : '');
  if (!apiBase) return;

  try {
    const sep = apiBase.includes('?') ? '&' : '?';
    const directToken = (typeof getActiveDirectSessionToken === 'function') ? getActiveDirectSessionToken() : '';
    const tokParam = (!useProxy && directToken) ? `&sessionToken=${encodeURIComponent(directToken)}` : '';
    const authHeaders = (typeof getAuthRequestHeaders === 'function') ? getAuthRequestHeaders() : {};
    const res = await fetch(`${apiBase}${sep}action=GET_USER_NOTES${tokParam}`, useProxy ? { credentials: 'include', headers: authHeaders } : {});
    if (!res.ok) return;
    const data = await res.json();
    if (!data || data.status !== 'success' || !Array.isArray(data.notes)) return;

    const localNotes = Array.isArray(window.appState.notes) ? window.appState.notes : StorageManager.loadNotes();
    const { merged, localHadNewer } = mergeCloudAndLocalNotes(data.notes, localNotes);

    window.appState.notes = merged;
    StorageManager.saveNotes(merged);
    if (typeof renderNotesView === 'function') renderNotesView();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof updateNotesBadges === 'function') updateNotesBadges();

    // Jika perangkat ini punya catatan lokal yang belum ada di cloud, kirim balik agar sinkron
    if (localHadNewer && merged.length > 0) {
      syncUserNotesToCloud(merged);
    }
  } catch (err) {
    console.warn('Cloud notes fetch warning:', err?.message || err);
  }
}

async function syncUserNotesToCloud(notesArr) {
  if (typeof isUserAuthenticated === 'function' && !isUserAuthenticated()) return { status: 'skipped' };
  if (navigator.onLine === false) return { status: 'offline' };

  const gasUrl = StorageManager.getGasUrl();
  const token = StorageManager.getApiToken();
  const useProxy = !gasUrl && canUseVercelProxy();
  const endpoint = useProxy ? '/api/proxy' : gasUrl;
  if (!endpoint) return { status: 'unconfigured' };

  try {
    const reqBody = {
      action: 'SAVE_USER_NOTES',
      payload: { notes: Array.isArray(notesArr) ? notesArr : [] }
    };
    const directToken = (typeof getActiveDirectSessionToken === 'function') ? getActiveDirectSessionToken() : '';
    if (!useProxy && directToken) reqBody.sessionToken = directToken;
    if (!useProxy && token) reqBody.token = token;

    const headers = {
      'Content-Type': useProxy ? 'application/json' : 'text/plain;charset=utf-8',
      ...(useProxy && typeof getAuthRequestHeaders === 'function' ? getAuthRequestHeaders() : {})
    };
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: useProxy ? 'include' : 'same-origin',
      headers,
      body: JSON.stringify(reqBody)
    });
    if (!res.ok) return { status: 'error' };
    return await res.json();
  } catch (err) {
    console.warn('Cloud notes sync warning:', err?.message || err);
    return { status: 'error' };
  }
}

function scheduleCloudNotesSync(notesArr) {
  if (_notesCloudSyncTimer) clearTimeout(_notesCloudSyncTimer);
  _notesCloudSyncTimer = setTimeout(() => {
    syncUserNotesToCloud(notesArr);
  }, 450);
}

function triggerManualSync() {
  fetchFromGoogleSheets(true, true);
  fetchUserNotesFromCloud();
}

// Expose globally
window.normalizeGlDigits = normalizeGlDigits;
window.saveGasConfig = saveGasConfig;
window.testGasConnection = testGasConnection;
window.toggleGasConfigCollapsible = toggleGasConfigCollapsible;
window.updateAccountViewStats = updateAccountViewStats;
window.updateCoaLiveStatusUi = updateCoaLiveStatusUi;
window.applyDatabaseSnapshot = applyDatabaseSnapshot;
window.fetchFromGoogleSheets = fetchFromGoogleSheets;
window.fetchUserNotesFromCloud = fetchUserNotesFromCloud;
window.syncUserNotesToCloud = syncUserNotesToCloud;
window.scheduleCloudNotesSync = scheduleCloudNotesSync;
window.submitContributionToBackend = submitContributionToBackend;
window.triggerManualSync = triggerManualSync;
