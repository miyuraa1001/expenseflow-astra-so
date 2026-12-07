/**
 * js/modules/settings.js
 * ExpenseFlow — Minimalist Premium Settings Controller (Desktop Rail + Mobile Native Subpage)
 *
 * 8 Kategori Terstruktur:
 * 1. General
 * 2. Appearance (Midnight Dark / Lavender Cloud / System + Density + Motion + Performance)
 * 3. Database & Synchronization (Status aktual, tanpa klaim palsu, tanpa istilah "realtime")
 * 4. BPH Standard (Standar TAB Budget ADH Meeting 2024, tanpa pemetaan cabang asumsi)
 * 5. Security & Access (Status sesi terverifikasi, Logout — tanpa profil karyawan/HRIS)
 * 6. Application (PWA status, Standalone vs Browser, Versi, Service Worker update aman)
 * 7. Advanced Settings (Endpoint Apps Script berotorisasi + Maintenance Reset Cache COA)
 * 8. About ExpenseFlow
 */

const EXPENSEFLOW_APP_VERSION = 'v4.2.0';

const SETTINGS_CATEGORIES = [
  { id: 'general', label: 'General', icon: 'building-2', shortDesc: 'Identitas ruang kerja & ringkasan' },
  { id: 'appearance', label: 'Appearance', icon: 'palette', shortDesc: 'Tema, kepadatan, gerak & performa' },
  { id: 'database', label: 'Database & Sync', icon: 'database', shortDesc: 'Master COA, cache & sinkronisasi' },
  { id: 'bph', label: 'BPH Standard', icon: 'file-badge-2', shortDesc: 'Format 9-char & Sub Profit Center' },
  { id: 'application', label: 'Application', icon: 'smartphone', shortDesc: 'PWA, mode aplikasi & pembaruan' },
  { id: 'about', label: 'About ExpenseFlow', icon: 'info', shortDesc: 'Versi, standar COA & legal' }
];

const settingsState = {
  activeCategory: 'general',
  mobileSheetOpen: false,
  spcDraftTypeId: 'V_OUTLET',
  spcDraftCode: ''
};

function escSetHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatWibDateTime(isoStr) {
  if (!isoStr) return 'Belum pernah';
  try {
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return 'Belum pernah';
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(dt) + ' WIB';
  } catch (_) {
    return isoStr;
  }
}

function getDatabaseStatusSummary() {
  const meta = window.appState?.syncMeta || {};
  const totalPatterns = Array.isArray(window.appState?.masterGL) ? window.appState.masterGL.length : 0;
  const totalYyy = Array.isArray(window.appState?.activityCodes) ? window.appState.activityCodes.length : 0;
  const lastSynced = meta.lastSyncedAt || (typeof StorageManager !== 'undefined' ? StorageManager.getLastSyncAt() : null);
  const hasCache = Boolean(typeof StorageManager !== 'undefined' && StorageManager.loadMasterGL());
  const isOnline = navigator.onLine !== false;
  const pendingCount = Array.isArray(window.appState?.pendingLocalChanges) ? window.appState.pendingLocalChanges.length : 0;

  let badgeLabel = 'Menunggu Sinkron';
  let badgeClass = 'ef-badge-neutral';
  let connText = isOnline ? 'Online' : 'Offline';

  if (meta.state === 'syncing') {
    badgeLabel = 'Menyinkronkan...';
    badgeClass = 'ef-badge-warning';
    connText = 'Sinkronisasi berjalan';
  } else if (!isOnline) {
    badgeLabel = hasCache ? 'Offline · Cache' : 'Offline';
    badgeClass = 'ef-badge-warning';
    connText = 'Perangkat offline';
  } else if (meta.state === 'error') {
    badgeLabel = 'Gagal Sinkron';
    badgeClass = 'ef-badge-danger';
    connText = meta.errorMessage || 'Error sinkronisasi';
  } else if (meta.state === 'live' && totalPatterns > 0) {
    badgeLabel = 'Tersinkron';
    badgeClass = 'ef-badge-success';
    connText = meta.source === 'gas' ? 'Terhubung (Apps Script)' : 'Terhubung (Google Sheets)';
  } else if (meta.state === 'cache' && totalPatterns > 0) {
    badgeLabel = 'Cache Lokal';
    badgeClass = 'ef-badge-warning';
    connText = 'Menggunakan cache tersimpan';
  }

  return {
    totalPatterns,
    totalYyy,
    lastSynced,
    hasCache,
    isOnline,
    pendingCount,
    badgeLabel,
    badgeClass,
    connText,
    errorMessage: meta.errorMessage || '',
    isSyncing: meta.state === 'syncing'
  };
}

function getCategoryLivePill(catId) {
  if (catId === 'appearance') {
    const pref = typeof getThemePreference === 'function' ? getThemePreference() : 'dark';
    return pref === 'light' ? 'Arctic Light' : pref === 'system' ? 'System' : 'Midnight';
  }
  if (catId === 'database') {
    return getDatabaseStatusSummary().badgeLabel;
  }
  if (catId === 'bph') {
    const saved = typeof getSavedSubProfitCenter === 'function' ? getSavedSubProfitCenter() : '';
    return saved ? saved : 'Belum Diatur';
  }
  if (catId === 'application') {
    const pwa = typeof getPwaStatusSnapshot === 'function' ? getPwaStatusSnapshot() : { standalone: false, updateAvailable: false };
    if (pwa.updateAvailable) return 'Update';
    return pwa.standalone ? 'Terpasang' : 'Browser';
  }
  if (catId === 'about') {
    return EXPENSEFLOW_APP_VERSION;
  }
  return '';
}

// =========================================================================
// CATEGORY DETAIL RENDERERS (SHARED BETWEEN DESKTOP PANEL & MOBILE SHEET)
// =========================================================================
function renderCategoryContentHtml(catId) {
  if (catId === 'general') return renderGeneralSectionHtml();
  if (catId === 'appearance') return renderAppearanceSectionHtml();
  if (catId === 'database') return renderDatabaseSectionHtml();
  if (catId === 'bph') return renderBphStandardSectionHtml();
  if (catId === 'application') return renderApplicationSectionHtml();
  if (catId === 'about') return renderAboutSectionHtml();
  return renderGeneralSectionHtml();
}

function renderGeneralSectionHtml() {
  const totalNotes = Array.isArray(window.appState?.notes) ? window.appState.notes.length : 0;
  const totalFavs = Array.isArray(window.appState?.favorites) ? window.appState.favorites.length : 0;
  const db = getDatabaseStatusSummary();
  const isAdmin = typeof isUserAdmin === 'function' && isUserAdmin();
  const auth = typeof getAuthStateSnapshot === 'function' ? getAuthStateSnapshot() : { authenticated: false };
  const userName = auth?.user?.nama || auth?.nama || 'Pengguna Workspace';
  const userNpk = auth?.user?.npk || auth?.npk || '-';

  return `
    <div class="space-y-3">
      <div>
        <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">General</h3>
        <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Ringkasan ruang kerja, akun aktif, dan data lokal perangkat ini.</p>
      </div>

      <!-- 3-Column Quick Metrics Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div class="ef-settings-group p-3 flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style="background-color:var(--ef-lavender); color:var(--ef-accent-text)">
            <i data-lucide="database" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-mono uppercase tracking-wider" style="color:var(--ef-text-muted)">Master COA</p>
            <p class="text-xs font-bold font-mono truncate mt-0.5" style="color:var(--ef-text)">${db.totalPatterns} Pola · ${db.totalYyy} YYY</p>
          </div>
        </div>

        <div class="ef-settings-group p-3 flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style="background-color:var(--ef-success-bg); color:var(--ef-success-text)">
            <i data-lucide="notebook-pen" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-mono uppercase tracking-wider" style="color:var(--ef-text-muted)">Data Lokal</p>
            <p class="text-xs font-bold font-mono truncate mt-0.5" style="color:var(--ef-text)">${totalNotes} Catatan · ${totalFavs} Favorit</p>
          </div>
        </div>

        <div class="ef-settings-group p-3 flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style="background-color:var(--ef-warning-bg); color:var(--ef-warning-text)">
            <i data-lucide="shield-check" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-mono uppercase tracking-wider" style="color:var(--ef-text-muted)">Akses Akun</p>
            <p class="text-xs font-bold font-mono truncate mt-0.5" style="color:var(--ef-text)">${isAdmin ? 'Admin' : 'User'} · NPK ${escSetHtml(userNpk)}</p>
          </div>
        </div>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Akun Aktif</span>
          <span class="font-semibold truncate" style="color:var(--ef-text)">${escSetHtml(userName)} <span class="font-mono text-[11px]" style="color:var(--ef-text-muted)">(${escSetHtml(userNpk)})</span></span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Standar Referensi</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">COA OPEX SO 2021 · UU HPP</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Pintasan Keyboard Desktop</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text-muted)">Ctrl+K Cari · D/K/N Navigasi · [ Sidebar</span>
        </div>
      </div>
    </div>
  `;
}

function renderAppearanceSectionHtml() {
  const themePref = typeof getThemePreference === 'function' ? getThemePreference() : 'dark';
  const sysTheme = typeof getSystemResolvedTheme === 'function' ? getSystemResolvedTheme() : 'dark';
  const density = typeof StorageManager !== 'undefined' ? StorageManager.getDensity() : 'adaptive';
  const motion = typeof StorageManager !== 'undefined' ? StorageManager.getMotionPref() : 'smooth';
  const perf = typeof StorageManager !== 'undefined' ? StorageManager.getPerfMode() : 'balanced';

  const segBtn = (fn, val, current, label) => `
    <button type="button" onclick="${fn}('${val}')" class="ef-segmented-btn ${current === val ? 'is-active' : ''}" aria-pressed="${current === val ? 'true' : 'false'}">${label}</button>
  `;

  return `
    <div class="space-y-4">
      <div>
        <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">Appearance</h3>
        <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Tema visual, kepadatan tata letak, gerak antarmuka, dan mode performa.</p>
      </div>

      <!-- Visual Theme Selector with Mini Previews -->
      <div class="ef-settings-group">
        <div class="ef-settings-row space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-xs font-semibold" style="color:var(--ef-text)">Tema Workspace</p>
              <p class="text-[11px]" style="color:var(--ef-text-secondary)">Tersimpan lokal di perangkat & mengikuti preferensi sistem bila dipilih.</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Pilih tema aplikasi">
            <!-- Midnight Dark Preview -->
            <button type="button" role="radio" aria-checked="${themePref === 'dark'}" onclick="setAppTheme('dark')" class="ef-theme-card ${themePref === 'dark' ? 'is-active' : ''}">
              <div class="rounded-lg p-2 mb-2 border space-y-1.5" style="background-color:#0B1220; border-color:#334766" aria-hidden="true">
                <div class="flex items-center justify-between">
                  <span class="ef-theme-preview-blue w-10 h-1.5 rounded-full" style="background-color:#2563EB"></span>
                  <span class="w-2 h-2 rounded-full" style="background-color:#34D399"></span>
                </div>
                <div class="h-4 rounded border flex items-center px-1.5 gap-1" style="background-color:#172338; border-color:#334766">
                  <span class="w-6 h-1.5 rounded" style="background-color:#60A5FA"></span>
                  <span class="w-8 h-1 rounded" style="background-color:rgba(148,163,184,0.45)"></span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                  <span class="h-3 rounded" style="background-color:#1F2F4A"></span>
                  <span class="h-3 rounded" style="background-color:#1F2F4A"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold" style="color:var(--ef-text)">Midnight Dark</span>
                ${themePref === 'dark' ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5" style="color:var(--ef-accent-text)"></i>' : ''}
              </div>
              <p class="text-[10px] mt-0.5" style="color:var(--ef-text-secondary)">Gelap tenang · Fokus tinggi</p>
            </button>

            <!-- Arctic Light Preview -->
            <button type="button" role="radio" aria-checked="${themePref === 'light'}" onclick="setAppTheme('light')" class="ef-theme-card ${themePref === 'light' ? 'is-active' : ''}">
              <div class="rounded-lg p-2 mb-2 border space-y-1.5" style="background-color:#E4ECF7; border-color:#CBD5E1" aria-hidden="true">
                <div class="flex items-center justify-between">
                  <span class="w-10 h-1.5 rounded-full" style="background-color:#2563EB"></span>
                  <span class="w-2 h-2 rounded-full" style="background-color:#10B981"></span>
                </div>
                <div class="h-4 rounded border flex items-center px-1.5 gap-1" style="background-color:#FFFFFF; border-color:#CBD5E1">
                  <span class="w-6 h-1.5 rounded" style="background-color:#2563EB"></span>
                  <span class="w-8 h-1 rounded" style="background-color:rgba(71,85,105,0.35)"></span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                  <span class="h-3 rounded border" style="background-color:#EFF6FF; border-color:#BFDBFE"></span>
                  <span class="h-3 rounded border" style="background-color:#FFFFFF; border-color:#CBD5E1"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold" style="color:var(--ef-text)">Arctic Light</span>
                ${themePref === 'light' ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5" style="color:var(--ef-accent-text)"></i>' : ''}
              </div>
              <p class="text-[10px] mt-0.5" style="color:var(--ef-text-secondary)">Bersih · Royal Blue</p>
            </button>

            <!-- System Default Preview -->
            <button type="button" role="radio" aria-checked="${themePref === 'system'}" onclick="setAppTheme('system')" class="ef-theme-card ${themePref === 'system' ? 'is-active' : ''}">
              <div class="rounded-lg overflow-hidden mb-2 border border-slate-500/25 grid grid-cols-2 h-[54px]" aria-hidden="true">
                <div class="p-1.5 space-y-1" style="background-color:#0B1220">
                  <span class="ef-theme-preview-blue block w-6 h-1.5 rounded" style="background-color:#2563EB"></span>
                  <span class="block h-3 rounded" style="background-color:#172338"></span>
                  <span class="block h-2.5 rounded" style="background-color:#1F2F4A"></span>
                </div>
                <div class="p-1.5 space-y-1" style="background-color:#E4ECF7">
                  <span class="block w-6 h-1.5 rounded" style="background-color:#2563EB"></span>
                  <span class="block h-3 rounded border" style="background-color:#FFFFFF; border-color:#CBD5E1"></span>
                  <span class="block h-2.5 rounded border" style="background-color:#EFF6FF; border-color:#BFDBFE"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold" style="color:var(--ef-text)">System Default</span>
                ${themePref === 'system' ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5" style="color:var(--ef-accent-text)"></i>' : ''}
              </div>
              <p class="text-[10px] mt-0.5" style="color:var(--ef-text-secondary)">Saat ini: ${sysTheme === 'dark' ? 'Gelap' : 'Terang'}</p>
            </button>
          </div>
        </div>

        <!-- Display Density -->
        <div class="ef-settings-row flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Display Density</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Atur kerapatan ruang kartu, baris pengaturan, dan daftar.</p>
          </div>
          <div class="ef-segmented grid-cols-3 w-full sm:w-auto">
            ${segBtn('setDisplayDensity', 'adaptive', density, 'Adaptive')}
            ${segBtn('setDisplayDensity', 'compact', density, 'Compact')}
            ${segBtn('setDisplayDensity', 'comfortable', density, 'Comfortable')}
          </div>
        </div>

        <!-- Motion Preferences -->
        <div class="ef-settings-row flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Motion Preferences</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Hormati prefers-reduced-motion atau matikan transisi sepenuhnya.</p>
          </div>
          <div class="ef-segmented grid-cols-3 w-full sm:w-auto">
            ${segBtn('setMotionPreference', 'smooth', motion, 'Smooth')}
            ${segBtn('setMotionPreference', 'reduced', motion, 'Reduced')}
            ${segBtn('setMotionPreference', 'off', motion, 'Off')}
          </div>
        </div>

        <!-- Performance Mode -->
        <div class="ef-settings-row flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Performance Mode</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Lightweight menonaktifkan gradien ambient & animasi hero 3D.</p>
          </div>
          <div class="ef-segmented grid-cols-2 w-full sm:w-auto">
            ${segBtn('setPerformanceMode', 'balanced', perf, 'Balanced')}
            ${segBtn('setPerformanceMode', 'lightweight', perf, 'Lightweight')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderDatabaseSectionHtml() {
  const db = getDatabaseStatusSummary();

  return `
    <div class="space-y-4">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">Database & Synchronization</h3>
          <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Sinkronisasi berkala Google Sheets (Master GL Reference, Kode YYY, Log Kontribusi).</p>
        </div>
        <span class="${db.badgeClass} px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">${escSetHtml(db.badgeLabel)}</span>
      </div>

      ${db.errorMessage ? `
        <div class="ef-alert-danger rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2" role="alert">
          <i data-lucide="alert-circle" class="w-4 h-4 flex-shrink-0 mt-0.5"></i>
          <span>${escSetHtml(db.errorMessage)}</span>
        </div>
      ` : ''}

      <div class="ef-settings-group">
        <div class="ef-settings-row grid grid-cols-2 gap-3">
          <div>
            <span class="block text-[10px] font-mono uppercase" style="color:var(--ef-text-muted)">Jumlah Pola BPH</span>
            <span class="text-base font-bold font-mono" style="color:var(--ef-text)">${db.totalPatterns}</span>
          </div>
          <div>
            <span class="block text-[10px] font-mono uppercase" style="color:var(--ef-text-muted)">Jumlah Kode YYY</span>
            <span class="text-base font-bold font-mono" style="color:var(--ef-text)">${db.totalYyy}</span>
          </div>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Status Koneksi</span>
          <span class="font-medium text-right" style="color:var(--ef-text)">${escSetHtml(db.connText)}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Sinkronisasi Terakhir</span>
          <span class="font-mono text-[11px] text-right" style="color:var(--ef-text)">${escSetHtml(formatWibDateTime(db.lastSynced))}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Status Cache Lokal</span>
          <span class="font-medium" style="color:var(--ef-text)">${db.hasCache ? 'Aktif (Tersimpan Lokal)' : 'Belum Ada Cache'}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Perubahan Lokal Tertunda</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">${db.pendingCount} tertunda</span>
        </div>

        <div class="ef-settings-row flex flex-wrap items-center justify-between gap-2.5">
          <p class="text-[11px]" style="color:var(--ef-text-secondary)">Sinkronisasi otomatis berjalan berkala tiap 3 menit saat tab aktif.</p>
          <button
            type="button"
            id="btnAccountSyncNow"
            onclick="triggerManualSync()"
            ${db.isSyncing ? 'disabled' : ''}
            class="ef-btn-primary ef-btn-press min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 ${db.isSyncing ? 'opacity-70 cursor-wait' : ''}"
          >
            <i id="accSyncIcon" data-lucide="refresh-cw" class="w-3.5 h-3.5 ${db.isSyncing ? 'animate-spin' : ''}"></i>
            <span>${db.isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderBphStandardSectionHtml() {
  const saved = typeof loadConfirmedSpcConfig === 'function'
    ? loadConfirmedSpcConfig()
    : { typeId: 'V_OUTLET', actualCode: '', confirmed: false };
  const types = typeof getAllOfficialSpcTypes === 'function'
    ? getAllOfficialSpcTypes()
    : (Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : []);
  const isAdmin = typeof isUserAdmin === 'function' && isUserAdmin();

  if (!settingsState.spcDraftTypeId) {
    settingsState.spcDraftTypeId = saved.typeId || 'V_OUTLET';
  }
  const activeType = types.find(t => t.id === settingsState.spcDraftTypeId) || types[0] || { id: 'V_OUTLET', pattern: 'V000X', note: '' };

  return `
    <div class="space-y-4">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">BPH Standard</h3>
          <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Acuan resmi TAB - Budget (ADH Meeting 2024): <code class="font-mono font-semibold">XXXXX-YYY Deskripsi Aktivitas</code></p>
        </div>
        <span class="${saved.confirmed ? 'ef-badge-success' : 'ef-badge-neutral'} px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">
          ${saved.confirmed ? `Aktif: ${escSetHtml(saved.actualCode)}` : 'Belum Diatur'}
        </span>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row space-y-2.5">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Jenis Sub Profit Center Resmi</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Default bersifat opsional. Tidak ada pemetaan kode cabang otomatis tanpa konfirmasi sumber resmi.</p>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="radiogroup" aria-label="Jenis Sub Profit Center">
            ${types.map(t => {
              const sel = t.id === settingsState.spcDraftTypeId;
              const safeTid = escSetHtml(t.id).replace(/'/g, "\\'");
              return `
                <div class="relative">
                  <button type="button" role="radio" aria-checked="${sel}" onclick="selectSettingsBphType('${safeTid}')" class="ef-spc-card ${sel ? 'is-selected' : ''} w-full rounded-xl px-2.5 py-2 text-left min-h-[48px] flex flex-col justify-center ${t.isCustom && isAdmin ? 'pr-7' : ''}">
                    <span class="text-[11px] font-semibold leading-tight truncate">${escSetHtml(t.label)}</span>
                    <span class="font-mono text-[11px] font-bold" style="color:${sel ? 'var(--ef-accent-text)' : 'var(--ef-text-secondary)'}">${escSetHtml(t.pattern)}</span>
                  </button>
                  ${t.isCustom && isAdmin ? `
                    <button type="button" onclick="removeSettingsCustomSpcType('${safeTid}', event)" title="Hapus SPC Kustom" aria-label="Hapus ${escSetHtml(t.label)}" class="absolute top-1.5 right-1.5 w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors">
                      <i data-lucide="x" class="w-3 h-3"></i>
                    </button>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>

          <p class="text-[11px]" style="color:var(--ef-text-secondary)">${escSetHtml(activeType.note)}</p>
        </div>

        <div class="ef-settings-row space-y-2.5">
          <label for="settingsBphSpcInput" class="block text-xs font-semibold" style="color:var(--ef-text)">Kode Aktual Sub Profit Center (Opsional · 5 Karakter)</label>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              id="settingsBphSpcInput"
              type="text"
              maxlength="5"
              autocomplete="off"
              spellcheck="false"
              value="${escSetHtml(settingsState.spcDraftCode)}"
              oninput="handleSettingsBphSpcInput(this.value)"
              placeholder="${escSetHtml(activeType.pattern)}"
              class="glass-input w-full sm:w-40 px-3 py-2 rounded-xl font-mono text-sm font-bold uppercase tracking-widest text-center focus:outline-none"
            >
            <div class="flex items-center gap-2">
              <button type="button" onclick="saveSettingsBphSpc()" class="ef-btn-primary ef-btn-press min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                <i data-lucide="check" class="w-3.5 h-3.5"></i>
                <span>Konfirmasi & Simpan</span>
              </button>
              ${saved.confirmed ? `
                <button type="button" onclick="clearSettingsBphSpc()" class="ef-btn-press min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold" style="border-color:var(--ef-border); color:var(--ef-danger-text)">
                  Hapus
                </button>
              ` : ''}
            </div>
          </div>
          <p class="text-[11px]" style="color:var(--ef-text-muted)">Gunakan angka nol (0), bukan huruf O. Kode 5 karakter (termasuk V000X, V001X, SP22X) dapat langsung disimpan sebagai default operasional.</p>
        </div>

        ${isAdmin ? `
          <div class="ef-settings-row space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-xs font-semibold" style="color:var(--ef-text)">Tambah Jenis Sub Profit Center Resmi</p>
                <p class="text-[11px]" style="color:var(--ef-text-secondary)">Khusus Admin: tambahkan kode/pola SPC baru (otomatis muncul di Pengaturan &amp; Generator BPH).</p>
              </div>
              <span class="ef-badge-success px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">Admin</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                id="settingsNewSpcLabel"
                type="text"
                maxlength="28"
                placeholder="Nama unit (cth: DCP / DSP Natar)"
                class="glass-input sm:col-span-5 px-3 py-2 rounded-xl text-xs focus:outline-none"
              >
              <input
                id="settingsNewSpcPattern"
                type="text"
                maxlength="5"
                autocomplete="off"
                spellcheck="false"
                oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)"
                placeholder="Kode 5-char (cth: DCP01 / SP89X)"
                class="glass-input sm:col-span-3 px-3 py-2 rounded-xl font-mono text-xs font-bold uppercase text-center focus:outline-none"
              >
              <input
                id="settingsNewSpcNote"
                type="text"
                maxlength="90"
                placeholder="Keterangan singkat (opsional)"
                class="glass-input sm:col-span-4 px-3 py-2 rounded-xl text-xs focus:outline-none"
              >
            </div>

            <div class="flex items-center justify-between gap-2 flex-wrap">
              <button type="button" id="btnAddSettingsSpc" onclick="addSettingsCustomSpcType()" class="ef-btn-primary ef-btn-press min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                <span>Tambah Jenis SPC Resmi</span>
              </button>
              <span class="text-[10px] font-mono" style="color:var(--ef-text-muted)">Gunakan X untuk pola referensi (cth: SP62X)</span>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderApplicationSectionHtml() {
  const pwa = typeof getPwaStatusSnapshot === 'function'
    ? getPwaStatusSnapshot()
    : { standalone: false, canInstallPrompt: false, swStatus: 'Aktif', updateAvailable: false };

  return `
    <div class="space-y-4">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">Application</h3>
          <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Status instalasi PWA, mode tampilan, dan pembaruan aplikasi.</p>
        </div>
        <span class="${pwa.standalone ? 'ef-badge-success' : 'ef-badge-neutral'} px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">
          ${pwa.standalone ? 'Standalone App' : 'Browser Mode'}
        </span>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Status Instalasi</span>
          <span class="font-semibold" style="color:var(--ef-text)">${pwa.standalone ? 'Terpasang di Perangkat' : 'Belum Terpasang'}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Mode Tampilan</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text)">${pwa.standalone ? 'Standalone (App Mode)' : 'Browser'}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Versi Aplikasi</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">${EXPENSEFLOW_APP_VERSION}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Service Worker</span>
          <span class="font-medium" style="color:var(--ef-text)">${escSetHtml(pwa.swStatus)}</span>
        </div>

        <div class="ef-settings-row flex flex-wrap items-center gap-2">
          ${!pwa.standalone ? `
            <button type="button" onclick="triggerPwaInstall()" class="ef-btn-primary ef-btn-press min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="download" class="w-3.5 h-3.5"></i>
              <span>${pwa.canInstallPrompt ? 'Install Aplikasi' : 'Cara Install Aplikasi'}</span>
            </button>
          ` : ''}

          ${pwa.updateAvailable ? `
            <button type="button" onclick="applyPwaUpdate()" class="ef-btn-primary ef-btn-press min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
              <span>Terapkan Update Tersedia</span>
            </button>
          ` : ''}

          <button type="button" onclick="openPwaInstallModal()" class="ef-btn-press min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5" style="border-color:var(--ef-border); color:var(--ef-text)">
            <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
            <span>Panduan Instalasi</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderAboutSectionHtml() {
  return `
    <div class="space-y-4">
      <div>
        <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">About ExpenseFlow</h3>
        <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Informasi produk dan acuan operasional internal.</p>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-xl overflow-hidden bg-[#080E1C] border border-white/15 flex-shrink-0">
            <img src="assets/icons/app-logo.png" alt="Logo ExpenseFlow" class="w-full h-full object-cover">
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold" style="color:var(--ef-text)">ExpenseFlow — Internal Knowledge Workspace</p>
            <p class="text-xs" style="color:var(--ef-text-secondary)">PT Astra International Tbk – Daihatsu Sales Operation Lampung</p>
          </div>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Versi Rilis</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">${EXPENSEFLOW_APP_VERSION}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Standar Chart of Accounts</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text)">OPEX SO 2021</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Standar Text BPH</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text)">TAB - Budget (ADH Meeting 2024)</span>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// MAIN SETTINGS RENDERER (DESKTOP 2-COL STICKY NAV + MOBILE GROUPED LIST)
// =========================================================================
function syncSettingsSpcDraftFromStorage() {
  const saved = typeof loadConfirmedSpcConfig === 'function'
    ? loadConfirmedSpcConfig()
    : { typeId: 'V_OUTLET', actualCode: '', confirmed: false };
  settingsState.spcDraftTypeId = saved.typeId || 'V_OUTLET';
  settingsState.spcDraftCode = saved.confirmed ? saved.actualCode : '';
}

function renderSettingsView() {
  const root = document.getElementById('settingsWorkspaceRoot');
  if (!root) return;

  const isDesktop = window.innerWidth >= 768;
  const auth = typeof getAuthStateSnapshot === 'function' ? getAuthStateSnapshot() : { authenticated: false };
  const db = getDatabaseStatusSummary();

  if (!SETTINGS_CATEGORIES.some(c => c.id === settingsState.activeCategory)) {
    settingsState.activeCategory = 'general';
  }

  if (isDesktop) {
    const isAdmin = typeof isUserAdmin === 'function' && isUserAdmin();
    const userName = auth?.user?.nama || auth?.nama || '';
    const userNpk = auth?.user?.npk || auth?.npk || '';

    root.innerHTML = `
      <div class="space-y-3">
        <!-- Compact Workspace & User Identity Header -->
        <div class="ef-settings-group px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl overflow-hidden bg-[#080E1C] border border-white/15 flex-shrink-0">
              <img src="assets/icons/app-logo.png" alt="Logo ExpenseFlow" class="w-full h-full object-cover">
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h2 class="text-sm font-bold truncate" style="color:var(--ef-text)">Astra Daihatsu Lampung</h2>
                <span class="ef-badge-success px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold">${isAdmin ? 'Admin' : (auth.authenticated ? 'User Terverifikasi' : 'Workspace')}</span>
                ${userNpk ? `<span class="text-[11px] font-mono" style="color:var(--ef-text-muted)">${escSetHtml(userName ? `${userName} · ` : '')}NPK ${escSetHtml(userNpk)}</span>` : ''}
              </div>
              <p class="text-[11px] truncate mt-0.5" style="color:var(--ef-text-secondary)">Internal Knowledge Workspace · ${db.totalPatterns} Pola COA · ${db.totalYyy} Kode YYY · ${EXPENSEFLOW_APP_VERSION}</p>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            <button type="button" onclick="triggerManualSync()" class="ef-btn-press px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5" style="border-color:var(--ef-border); background-color:var(--ef-elevated); color:var(--ef-text)">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-blue-500"></i>
              <span>Sinkron</span>
            </button>
            <button type="button" onclick="handleLogoutClick()" class="ef-btn-press px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5" style="border-color:var(--ef-border); background-color:var(--ef-danger-bg); color:var(--ef-danger-text)">
              <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
              <span>Keluar</span>
            </button>
          </div>
        </div>

        <!-- Responsive Desktop Settings Layout: Carded Sticky 256px Rail + Full-Width Content Panel -->
        <div class="flex flex-col lg:flex-row items-start gap-3.5">
          <nav aria-label="Kategori Pengaturan" class="ef-settings-group ef-settings-nav-rail p-1.5 lg:sticky lg:top-0 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible no-scrollbar flex-shrink-0">
            <p class="hidden lg:block px-2.5 pt-1.5 pb-1 text-[10px] font-mono font-bold uppercase tracking-wider" style="color:var(--ef-text-muted)">Menu Pengaturan</p>
            ${SETTINGS_CATEGORIES.map(cat => {
              const active = cat.id === settingsState.activeCategory;
              const pill = getCategoryLivePill(cat.id);
              return `
                <button
                  type="button"
                  onclick="selectSettingsCategory('${cat.id}')"
                  aria-current="${active ? 'page' : 'false'}"
                  class="ef-settings-nav-item ${active ? 'is-active' : ''} min-h-[38px] px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 whitespace-nowrap flex-shrink-0 lg:w-full text-left"
                >
                  <span class="inline-flex items-center gap-2.5 min-w-0">
                    <i data-lucide="${cat.icon}" class="w-4 h-4 flex-shrink-0"></i>
                    <span class="truncate">${cat.label}</span>
                  </span>
                  ${pill ? `<span class="hidden lg:inline text-[10px] font-mono opacity-75 flex-shrink-0">${escSetHtml(pill)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </nav>

          <div id="settingsDesktopContentPanel" class="flex-1 min-w-0 w-full">
            ${renderCategoryContentHtml(settingsState.activeCategory)}
          </div>
        </div>
      </div>
    `;
  } else {
    // Mobile Native Grouped Settings List (< 768px)
    const groupA = SETTINGS_CATEGORIES.slice(0, 4);
    const groupB = SETTINGS_CATEGORIES.slice(4);

    const renderMobileRow = (cat) => {
      const pill = getCategoryLivePill(cat.id);
      return `
        <button type="button" onclick="openMobileSettingsCategory('${cat.id}')" class="ef-mobile-setting-row w-full flex items-center justify-between gap-3 text-left">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <span class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style="background-color:var(--ef-lavender); color:var(--ef-accent-text)">
              <i data-lucide="${cat.icon}" class="w-4 h-4"></i>
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-[13px] font-semibold leading-tight" style="color:var(--ef-text)">${cat.label}</p>
              <p class="text-[11px] leading-snug mt-0.5 truncate" style="color:var(--ef-text-secondary)">${cat.shortDesc}</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            ${pill ? `<span class="text-[11px] font-mono" style="color:var(--ef-text-muted)">${escSetHtml(pill)}</span>` : ''}
            <i data-lucide="chevron-right" class="w-4 h-4" style="color:var(--ef-text-muted)"></i>
          </div>
        </button>
      `;
    };

    root.innerHTML = `
      <div class="space-y-2.5 pb-2">
        <!-- Compact Mobile Workspace Identity -->
        <div class="ef-settings-group px-3 py-2.5 flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl overflow-hidden bg-[#080E1C] border border-white/15 flex-shrink-0">
            <img src="assets/icons/app-logo.png" alt="Logo ExpenseFlow" class="w-full h-full object-cover">
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold truncate" style="color:var(--ef-text)">Astra Daihatsu Lampung</p>
            <p class="text-[11px] truncate" style="color:var(--ef-text-secondary)">Knowledge Workspace · ${db.totalPatterns} Pola COA</p>
          </div>
          <span class="ef-badge-success px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold flex-shrink-0">${auth.authenticated ? 'Aktif' : 'Terkunci'}</span>
        </div>

        <div class="space-y-1.5">
          <p class="px-1 text-[10px] font-mono font-semibold uppercase tracking-wider" style="color:var(--ef-text-muted)">Workspace & Referensi</p>
          <div class="ef-settings-group">${groupA.map(renderMobileRow).join('')}</div>
        </div>

        <div class="space-y-1.5">
          <p class="px-1 text-[10px] font-mono font-semibold uppercase tracking-wider" style="color:var(--ef-text-muted)">Sistem</p>
          <div class="ef-settings-group">${groupB.map(renderMobileRow).join('')}</div>
        </div>

        <!-- Mobile Logout Button (Paling Bawah Menu Setting) -->
        <div class="pt-1">
          <button
            type="button"
            onclick="logoutWorkspace(true)"
            class="ef-btn-press ef-badge-danger w-full min-h-[48px] px-4 py-3 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <i data-lucide="log-out" class="w-4 h-4"></i>
            <span>Keluar dari Workspace</span>
          </button>
        </div>
      </div>
    `;

    // Jika subpage mobile sedang terbuka, sinkronkan isinya secara langsung
    if (settingsState.mobileSheetOpen) {
      renderMobileSettingsSheetBody();
    }
  }

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(root, true);
}

function selectSettingsCategory(catId) {
  settingsState.activeCategory = catId;
  if (catId === 'bph') syncSettingsSpcDraftFromStorage();
  renderSettingsView();
}

function openMobileSettingsCategory(catId) {
  settingsState.activeCategory = catId;
  settingsState.mobileSheetOpen = true;
  if (catId === 'bph') syncSettingsSpcDraftFromStorage();

  const sheet = document.getElementById('mobileSettingsSheet');
  if (!sheet) return;
  renderMobileSettingsSheetBody();
  sheet.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function renderMobileSettingsSheetBody() {
  const cat = SETTINGS_CATEGORIES.find(c => c.id === settingsState.activeCategory) || SETTINGS_CATEGORIES[0];
  const titleEl = document.getElementById('mobileSettingsSheetTitle');
  const bodyEl = document.getElementById('mobileSettingsSheetBody');
  if (titleEl) titleEl.textContent = cat.label;
  if (bodyEl) {
    bodyEl.innerHTML = renderCategoryContentHtml(cat.id);
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(bodyEl, true);
  }
}

function closeMobileSettingsSheet() {
  settingsState.mobileSheetOpen = false;
  const sheet = document.getElementById('mobileSettingsSheet');
  if (sheet) sheet.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
  renderSettingsView();
}

function syncSettingsAppearanceUi() {
  const accView = document.getElementById('view-account');
  if (accView && !accView.classList.contains('hidden')) {
    renderSettingsView();
  }
}

// BPH Standard handlers inside Settings
function selectSettingsBphType(typeId) {
  const types = typeof getAllOfficialSpcTypes === 'function'
    ? getAllOfficialSpcTypes()
    : (Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : []);
  const def = types.find(t => t.id === typeId);
  if (!def) return;
  settingsState.spcDraftTypeId = def.id;
  if (!def.isPattern) {
    settingsState.spcDraftCode = def.pattern;
  } else {
    const saved = typeof loadConfirmedSpcConfig === 'function' ? loadConfirmedSpcConfig() : { confirmed: false };
    settingsState.spcDraftCode = (saved.confirmed && saved.typeId === def.id) ? saved.actualCode : '';
  }
  renderSettingsView();
  if (def.isPattern) document.getElementById('settingsBphSpcInput')?.focus();
}

function handleSettingsBphSpcInput(val) {
  const clean = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const inp = document.getElementById('settingsBphSpcInput');
  if (inp && inp.value !== clean) inp.value = clean;
  settingsState.spcDraftCode = clean;
}

function saveSettingsBphSpc() {
  const code = String(settingsState.spcDraftCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const types = typeof getAllOfficialSpcTypes === 'function'
    ? getAllOfficialSpcTypes()
    : (Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : []);
  const def = types.find(t => t.id === settingsState.spcDraftTypeId);

  if (!code || code.length !== 5) {
    showToast('Masukkan kode Sub Profit Center tepat 5 karakter (cth: V000X, V001X, SP22X, DMS01).', 'error');
    document.getElementById('settingsBphSpcInput')?.focus();
    return;
  }
  if (/[0-9]O|O[0-9]/.test(code) || ((def?.id === 'V_OUTLET' || def?.id === 'V_OUTLET_NON_BA') && code.slice(1).includes('O'))) {
    showToast('Terdeteksi huruf "O" — pastikan menggunakan angka nol ("0").', 'error');
    return;
  }

  if (typeof saveConfirmedSpcConfig === 'function') {
    saveConfirmedSpcConfig({ typeId: settingsState.spcDraftTypeId, actualCode: code, confirmed: true });
  }
  renderSettingsView();
  showToast(`Default Sub Profit Center "${code}" dikonfirmasi & disimpan.`, 'success');
}

async function addSettingsCustomSpcType() {
  if (typeof addCustomSpcType !== 'function') return;
  const labelEl = document.getElementById('settingsNewSpcLabel');
  const patternEl = document.getElementById('settingsNewSpcPattern');
  const noteEl = document.getElementById('settingsNewSpcNote');
  const btn = document.getElementById('btnAddSettingsSpc');

  if (btn) btn.disabled = true;
  try {
    const res = await addCustomSpcType({
      label: labelEl?.value || '',
      pattern: patternEl?.value || '',
      note: noteEl?.value || ''
    });
    if (!res.ok) {
      showToast(res.message || 'Gagal menambah jenis SPC.', 'error');
      return;
    }
    if (res.entry) {
      settingsState.spcDraftTypeId = res.entry.id;
      settingsState.spcDraftCode = res.entry.isPattern ? '' : res.entry.pattern;
    }
    renderSettingsView();
    if (settingsState.mobileSheetOpen) renderMobileSettingsSheetBody();
    showToast(`Sub Profit Center "${res.entry.label} (${res.entry.pattern})" berhasil ditambahkan.`, 'success');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function removeSettingsCustomSpcType(typeId, event) {
  if (event) event.stopPropagation();
  if (typeof removeCustomSpcType !== 'function') return;
  const res = await removeCustomSpcType(typeId);
  if (!res.ok) {
    showToast(res.message || 'Gagal menghapus SPC kustom.', 'error');
    return;
  }
  if (settingsState.spcDraftTypeId === typeId) {
    settingsState.spcDraftTypeId = 'V_OUTLET';
    settingsState.spcDraftCode = '';
  }
  renderSettingsView();
  if (settingsState.mobileSheetOpen) renderMobileSettingsSheetBody();
  showToast(`Sub Profit Center "${res.removed.label}" dihapus.`, 'info');
}

function clearSettingsBphSpc() {
  if (typeof clearConfirmedSpcConfig === 'function') clearConfirmedSpcConfig();
  settingsState.spcDraftCode = '';
  renderSettingsView();
  showToast('Default Sub Profit Center direset ke Belum Diatur.', 'info');
}

async function verifySessionManually() {
  if (typeof verifySessionWithServer !== 'function') return;
  showToast('Memverifikasi sesi dengan server...', 'info');
  const ok = await verifySessionWithServer(false);
  if (ok) {
    renderSettingsView();
    showToast('Sesi workspace aktif & terverifikasi.', 'success');
  }
}

// Accessible Reset Cache Confirmation Dialog
function openResetCacheModal() {
  const modal = document.getElementById('resetCacheConfirmModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(modal, true);
}

function closeResetCacheModal() {
  const modal = document.getElementById('resetCacheConfirmModal');
  if (modal) modal.classList.add('hidden');
}

let _lastSettingsIsDesktop = window.innerWidth >= 768;
window.addEventListener('resize', () => {
  const nowDesktop = window.innerWidth >= 768;
  if (nowDesktop !== _lastSettingsIsDesktop) {
    _lastSettingsIsDesktop = nowDesktop;
    if (nowDesktop && settingsState.mobileSheetOpen) {
      settingsState.mobileSheetOpen = false;
      document.getElementById('mobileSettingsSheet')?.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
    }
    const accView = document.getElementById('view-account');
    if (accView && !accView.classList.contains('hidden')) renderSettingsView();
  }
}, { passive: true });

window.EXPENSEFLOW_APP_VERSION = EXPENSEFLOW_APP_VERSION;
window.renderSettingsView = renderSettingsView;
window.selectSettingsCategory = selectSettingsCategory;
window.openMobileSettingsCategory = openMobileSettingsCategory;
window.closeMobileSettingsSheet = closeMobileSettingsSheet;
window.syncSettingsAppearanceUi = syncSettingsAppearanceUi;
window.selectSettingsBphType = selectSettingsBphType;
window.handleSettingsBphSpcInput = handleSettingsBphSpcInput;
window.saveSettingsBphSpc = saveSettingsBphSpc;
window.clearSettingsBphSpc = clearSettingsBphSpc;
window.addSettingsCustomSpcType = addSettingsCustomSpcType;
window.removeSettingsCustomSpcType = removeSettingsCustomSpcType;
window.verifySessionManually = verifySessionManually;
window.openResetCacheModal = openResetCacheModal;
window.closeResetCacheModal = closeResetCacheModal;
