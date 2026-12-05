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
 * Simpan konfigurasi GAS URL & Bearer Token dari menu Setting
 */
function saveGasConfig() {
  const url = (document.getElementById('cfgGasUrl')?.value || '').trim();
  const token = (document.getElementById('cfgApiToken')?.value || '').trim();

  StorageManager.setGasUrl(url);
  StorageManager.setApiToken(token);
  showToast('Konfigurasi Endpoint Apps Script disimpan!', 'success');

  fetchFromGoogleSheets(true);
}

/**
 * Uji koneksi backend Apps Script (atau /api/proxy)
 */
async function testGasConnection() {
  const manualUrl = (document.getElementById('cfgGasUrl')?.value || '').trim();
  const targetUrl = manualUrl || (canUseVercelProxy() ? '/api/proxy' : '');

  if (!targetUrl) {
    showToast('Masukkan URL Web App Apps Script terlebih dahulu.', 'error');
    return;
  }

  showToast('Menguji koneksi ke backend Apps Script...', 'info');
  try {
    const res = await fetch(targetUrl);
    const data = await res.json();
    if (data && data.status === 'online') {
      const glCnt = data.counts?.masterGL ?? '-';
      const actCnt = data.counts?.activityCodes ?? '-';
      showToast(`Backend online (${data.version || 'v4.0'}) · ${glCnt} pola GL & ${actCnt} kode YYY.`, 'success');
      const dot = document.getElementById('sidebarSyncDot');
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    } else {
      showToast('Backend merespons namun format berbeda.', 'info');
    }
  } catch (err) {
    showToast('Koneksi gagal. Pastikan Deploy Web App: Who has access = Anyone.', 'error');
  }
}

function toggleGasConfigCollapsible() {
  const panel = document.getElementById('gasConfigCollapsible');
  if (panel) panel.classList.toggle('hidden');
}

/**
 * Update statistik pada halaman Setting
 */
function updateAccountViewStats() {
  const elCoa = document.getElementById('accStatsCoa');
  const elNotes = document.getElementById('accStatsNotes');
  const badge = document.getElementById('accountSyncStatusBadge');
  const url = StorageManager.getGasUrl();

  const totalPatterns = Array.isArray(window.appState.masterGL) ? window.appState.masterGL.length : 0;
  const totalAct = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes.length : 0;
  const totalNotes = Array.isArray(window.appState.notes) ? window.appState.notes.length : 0;

  if (elCoa) {
    elCoa.textContent = totalPatterns > 0
      ? `${totalPatterns} Pola · ${totalAct} Kode YYY`
      : 'Belum Tersinkron';
  }
  if (elNotes) elNotes.textContent = `${totalNotes} Catatan`;

  if (badge) {
    if (url || canUseVercelProxy()) {
      badge.textContent = 'TWO-WAY SYNC AKTIF';
      badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 self-start sm:self-auto';
    } else if (totalPatterns > 0) {
      badge.textContent = 'LIVE READ · GVIZ';
      badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 self-start sm:self-auto';
    } else {
      badge.textContent = 'MENUNGGU SINKRON';
      badge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 self-start sm:self-auto';
    }
  }
}

/**
 * Update status badge di halaman Book
 */
function updateCoaLiveStatusUi() {
  const badge = document.getElementById('coaLiveStatusBadge');
  const sub = document.getElementById('coaLiveStatusSubtitle');
  const glList = Array.isArray(window.appState.masterGL) ? window.appState.masterGL : [];
  const actList = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];
  const isLive = glList.length > 0;

  if (badge) {
    if (isLive) {
      badge.textContent = `LIVE DATABASE (${glList.length} POLA · ${actList.length} YYY)`;
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 whitespace-nowrap';
    } else {
      badge.textContent = 'MENYINKRONKAN...';
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap';
    }
  }

  if (sub) {
    if (isLive) {
      const perluKode = glList.filter(r => r.statusKode !== 'LENGKAP').length;
      sub.textContent = `Master GL Reference (${glList.length} pola, ${perluKode} perlu kode YYY) · Referensi Kode Aktivitas (${actList.length} kode)`;
    } else {
      sub.textContent = 'Menghubungkan ke Master GL Reference & Referensi Kode Aktivitas...';
    }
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
  const [glRows, actRows, logRows] = await Promise.all([
    fetchGvizTable(SHEET_MASTER_GL),
    fetchGvizTable(SHEET_ACTIVITY_CODES),
    fetchGvizTable(SHEET_HISTORY_LOG)
  ]);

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
        skorPopularitas: isNaN(skorRaw) ? 0 : skorRaw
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

  return { masterGL, activityCodes, historyLogs };
}

/**
 * Terapkan seluruh data 3-sheet ke state aplikasi, cache lokal, dan refresh semua tampilan
 */
function applyDatabaseSnapshot(masterGL, activityCodes, historyLogs) {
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
async function fetchFromGoogleSheets(showNotification = true) {
  const now = Date.now();
  const hasExistingData = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
  if (!showNotification && hasExistingData && (document.hidden || (now - _lastSyncEpochMs) < 180000)) {
    return;
  }

  const gasUrl = StorageManager.getGasUrl();
  window.appState.coaLoading = !hasExistingData;
  window.appState.syncMeta = {
    ...(window.appState.syncMeta || {}),
    state: 'syncing'
  };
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

  try {
    // Prioritas 1: GAS Web App URL atau Vercel Proxy (?action=GET_ALL)
    const apiBase = gasUrl || (canUseVercelProxy() ? '/api/proxy' : '');
    if (apiBase) {
      try {
        const sep = apiBase.includes('?') ? '&' : '?';
        const res = await fetch(`${apiBase}${sep}action=GET_ALL&historyLimit=60`);
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === 'success' && Array.isArray(json.masterGL) && json.masterGL.length > 0) {
            applyDatabaseSnapshot(json.masterGL, json.activityCodes, json.recentHistory);
            synced = true;
            syncSource = 'gas';
          }
        }
      } catch (gasErr) {
        console.warn('GAS GET_ALL fallback ke GViz:', gasErr);
      }
    }

    // Prioritas 2: Direct Google Sheets GViz Live untuk 3 tab sekaligus
    if (!synced) {
      const gviz = await fetchDirectGvizAll();
      if (gviz.masterGL && gviz.masterGL.length > 0) {
        applyDatabaseSnapshot(gviz.masterGL, gviz.activityCodes, gviz.historyLogs);
        synced = true;
        syncSource = 'gviz';
      }
    }

    if (synced) _lastSyncEpochMs = Date.now();
    const hasCached = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
    window.appState.syncMeta = {
      state: synced ? 'live' : (hasCached ? 'cache' : 'error'),
      source: synced ? syncSource : (hasCached ? 'cache' : ''),
      lastSyncedAt: synced ? new Date().toISOString() : (window.appState.syncMeta?.lastSyncedAt || null)
    };

    const dot = document.getElementById('sidebarSyncDot');
    if (dot) {
      dot.className = synced
        ? 'w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0'
        : (hasCached ? 'w-2 h-2 rounded-full bg-amber-500 flex-shrink-0' : 'w-2 h-2 rounded-full bg-rose-500 flex-shrink-0');
    }
    if (statusLabel) statusLabel.textContent = synced ? 'Tersinkron' : (hasCached ? 'Cache Lokal' : 'Offline');

    if (showNotification) {
      if (synced) {
        showToast(
          `Sinkron sukses: ${window.appState.masterGL.length} pola GL & ${window.appState.activityCodes.length} kode YYY.`,
          'success'
        );
      } else {
        showToast('Tidak dapat menjangkau Google Sheets. Menampilkan cache lokal.', 'info');
      }
    }
  } catch (err) {
    console.warn('Sync error:', err);
    const hasCached = Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0;
    window.appState.syncMeta = {
      state: hasCached ? 'cache' : 'error',
      source: hasCached ? 'cache' : '',
      lastSyncedAt: window.appState.syncMeta?.lastSyncedAt || null
    };
    if (statusLabel) statusLabel.textContent = hasCached ? 'Cache Lokal' : 'Offline';
    if (showNotification) {
      showToast('Gagal sinkronisasi. Menampilkan data tersimpan lokal.', 'info');
    }
  } finally {
    window.appState.coaLoading = false;
    const dashView = document.getElementById('view-dashboard');
    if (dashView && !dashView.classList.contains('hidden') && typeof renderDashboard === 'function') {
      renderDashboard();
    }
    if (syncIcon) syncIcon.classList.remove('animate-spin');
    if (accSyncIcon) accSyncIcon.classList.remove('animate-spin');
    if (coaSyncIcon) coaSyncIcon.classList.remove('animate-spin');
    if (btnAccountSync) btnAccountSync.classList.remove('opacity-75', 'pointer-events-none');
    if (typeof renderDashboard === 'function') renderDashboard();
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
    if (token) reqBody.token = token;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': useProxy ? 'application/json' : 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(reqBody)
    });

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { status: 'error', message: 'Respons backend tidak valid.' };
    }

    if (parsed.status === 'success') {
      // Langsung refresh database 3-sheet agar perubahan & log history langsung tampil
      fetchFromGoogleSheets(false);
    }
    return parsed;
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal mengirim perubahan ke Google Spreadsheet: ' + err.message
    };
  }
}

function triggerManualSync() {
  fetchFromGoogleSheets(true);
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
window.submitContributionToBackend = submitContributionToBackend;
window.triggerManualSync = triggerManualSync;
