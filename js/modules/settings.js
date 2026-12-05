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
  { id: 'security', label: 'Security & Access', icon: 'shield-check', shortDesc: 'Sesi aktif & keluar workspace' },
  { id: 'application', label: 'Application', icon: 'smartphone', shortDesc: 'PWA, mode aplikasi & pembaruan' },
  { id: 'advanced', label: 'Advanced Settings', icon: 'sliders-horizontal', shortDesc: 'Endpoint Apps Script & pemeliharaan' },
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
    return pref === 'light' ? 'Lavender' : pref === 'system' ? 'System' : 'Midnight';
  }
  if (catId === 'database') {
    return getDatabaseStatusSummary().badgeLabel;
  }
  if (catId === 'bph') {
    const saved = typeof getSavedSubProfitCenter === 'function' ? getSavedSubProfitCenter() : '';
    return saved ? saved : 'Belum Diatur';
  }
  if (catId === 'security') {
    const auth = typeof getAuthStateSnapshot === 'function' ? getAuthStateSnapshot() : { authenticated: false };
    return auth.authenticated ? 'Aktif' : 'Terkunci';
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
  if (catId === 'security') return renderSecuritySectionHtml();
  if (catId === 'application') return renderApplicationSectionHtml();
  if (catId === 'advanced') return renderAdvancedSectionHtml();
  if (catId === 'about') return renderAboutSectionHtml();
  return renderGeneralSectionHtml();
}

function renderGeneralSectionHtml() {
  const totalNotes = Array.isArray(window.appState?.notes) ? window.appState.notes.length : 0;
  const totalFavs = Array.isArray(window.appState?.favorites) ? window.appState.favorites.length : 0;
  const db = getDatabaseStatusSummary();

  return `
    <div class="space-y-4">
      <div>
        <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">General</h3>
        <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Identitas ruang kerja internal dan ringkasan data lokal perangkat ini.</p>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl overflow-hidden bg-[#080E1C] border border-white/15 flex-shrink-0">
              <img src="assets/icons/app-logo.png" alt="Logo ExpenseFlow" class="w-full h-full object-cover">
            </div>
            <div class="min-w-0">
              <p class="text-sm font-bold truncate" style="color:var(--ef-text)">Astra Daihatsu Lampung</p>
              <p class="text-xs truncate" style="color:var(--ef-text-secondary)">Internal Knowledge Workspace · Standar COA OPEX SO 2021</p>
            </div>
          </div>
          <span class="ef-badge-success px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap flex-shrink-0">Aktif</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Referensi Master Aktif</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">${db.totalPatterns} Pola · ${db.totalYyy} Kode YYY</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Data Lokal Perangkat</span>
          <span class="font-mono font-semibold" style="color:var(--ef-text)">${totalNotes} Catatan · ${totalFavs} Favorit</span>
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
              <div class="rounded-lg p-2 mb-2 border border-[#28364C] bg-[#080E1C] space-y-1.5" aria-hidden="true">
                <div class="flex items-center justify-between">
                  <span class="ef-theme-preview-blue w-10 h-1.5 rounded-full bg-[#2563EB]"></span>
                  <span class="w-2 h-2 rounded-full bg-[#34D399]"></span>
                </div>
                <div class="h-4 rounded bg-[#111A2B] border border-[#28364C] flex items-center px-1.5 gap-1">
                  <span class="w-6 h-1.5 rounded bg-[#60A5FA]"></span>
                  <span class="w-8 h-1 rounded bg-[#94A3B8]/40"></span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                  <span class="h-3 rounded bg-[#151F30]"></span>
                  <span class="h-3 rounded bg-[#151F30]"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold" style="color:var(--ef-text)">Midnight Dark</span>
                ${themePref === 'dark' ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5" style="color:var(--ef-accent-text)"></i>' : ''}
              </div>
              <p class="text-[10px] mt-0.5" style="color:var(--ef-text-secondary)">Gelap tenang · Fokus tinggi</p>
            </button>

            <!-- Lavender Cloud Preview -->
            <button type="button" role="radio" aria-checked="${themePref === 'light'}" onclick="setAppTheme('light')" class="ef-theme-card ${themePref === 'light' ? 'is-active' : ''}">
              <div class="rounded-lg p-2 mb-2 border border-[#E6E0F0] bg-[#F7F5FC] space-y-1.5" aria-hidden="true">
                <div class="flex items-center justify-between">
                  <span class="w-10 h-1.5 rounded-full bg-[#7561AD]"></span>
                  <span class="w-2 h-2 rounded-full bg-[#2B664E]"></span>
                </div>
                <div class="h-4 rounded bg-[#FDFCFF] border border-[#E6E0F0] flex items-center px-1.5 gap-1">
                  <span class="w-6 h-1.5 rounded bg-[#8B7CC8]"></span>
                  <span class="w-8 h-1 rounded bg-[#615A75]/35"></span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                  <span class="h-3 rounded bg-[#EDE9FE]"></span>
                  <span class="h-3 rounded bg-[#F1EDF9]"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold" style="color:var(--ef-text)">Lavender Cloud</span>
                ${themePref === 'light' ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5" style="color:var(--ef-accent-text)"></i>' : ''}
              </div>
              <p class="text-[10px] mt-0.5" style="color:var(--ef-text-secondary)">Pastel lembut · Kontras AA</p>
            </button>

            <!-- System Default Preview -->
            <button type="button" role="radio" aria-checked="${themePref === 'system'}" onclick="setAppTheme('system')" class="ef-theme-card ${themePref === 'system' ? 'is-active' : ''}">
              <div class="rounded-lg overflow-hidden mb-2 border border-slate-500/25 grid grid-cols-2 h-[54px]" aria-hidden="true">
                <div class="bg-[#080E1C] p-1.5 space-y-1">
                  <span class="ef-theme-preview-blue block w-6 h-1.5 rounded bg-[#2563EB]"></span>
                  <span class="block h-3 rounded bg-[#111A2B]"></span>
                  <span class="block h-2.5 rounded bg-[#151F30]"></span>
                </div>
                <div class="bg-[#F7F5FC] p-1.5 space-y-1">
                  <span class="block w-6 h-1.5 rounded bg-[#7561AD]"></span>
                  <span class="block h-3 rounded bg-[#FDFCFF] border border-[#E6E0F0]"></span>
                  <span class="block h-2.5 rounded bg-[#EDE9FE]"></span>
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
  const types = Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : [];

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
              return `
                <button type="button" role="radio" aria-checked="${sel}" onclick="selectSettingsBphType('${t.id}')" class="ef-spc-card ${sel ? 'is-selected' : ''} rounded-xl px-2.5 py-2 text-left min-h-[48px] flex flex-col justify-center">
                  <span class="text-[11px] font-semibold leading-tight">${escSetHtml(t.label)}</span>
                  <span class="font-mono text-[11px] font-bold" style="color:${sel ? 'var(--ef-accent-text)' : 'var(--ef-text-secondary)'}">${escSetHtml(t.pattern)}</span>
                </button>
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
          <p class="text-[11px]" style="color:var(--ef-text-muted)">Gunakan angka nol (0), bukan huruf O. Kode berpola X tidak dapat disimpan sebagai default operasional.</p>
        </div>
      </div>
    </div>
  `;
}

function renderSecuritySectionHtml() {
  const auth = typeof getAuthStateSnapshot === 'function' ? getAuthStateSnapshot() : { authenticated: false, session: null };
  const s = auth.session || {};
  const roleLabel = s.role === 'admin' ? 'Administrator Workspace' : 'Akses Internal';
  const providerLabel = s.provider === 'apps-script-auth'
    ? 'Google Apps Script Session'
    : 'Server HttpOnly Session';

  return `
    <div class="space-y-4">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">Security & Access</h3>
          <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Validasi akses ruang kerja internal tanpa profil karyawan.</p>
        </div>
        <span class="${auth.authenticated ? 'ef-badge-success' : 'ef-badge-warning'} px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">
          ${auth.authenticated ? 'Sesi Terverifikasi' : 'Tidak Terautentikasi'}
        </span>
      </div>

      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Identitas Workspace</span>
          <span class="font-semibold" style="color:var(--ef-text)">${escSetHtml(s.workspace || 'Astra Daihatsu Lampung')}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Tingkat Otorisasi</span>
          <span class="font-medium" style="color:var(--ef-text)">${escSetHtml(roleLabel)}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Mekanisme Sesi</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text)">${escSetHtml(providerLabel)}${s.remember ? ' · Diingat' : ''}</span>
        </div>

        <div class="ef-settings-row flex items-center justify-between gap-3 text-xs">
          <span style="color:var(--ef-text-secondary)">Masa Berlaku Sesi</span>
          <span class="font-mono text-[11px]" style="color:var(--ef-text)">${escSetHtml(formatWibDateTime(s.expiresAt))}</span>
        </div>

        <div class="ef-settings-row flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="verifySessionManually()" class="ef-btn-press min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5" style="border-color:var(--ef-border); color:var(--ef-text)">
            <i data-lucide="shield" class="w-3.5 h-3.5"></i>
            <span>Verifikasi Sesi</span>
          </button>

          <button type="button" onclick="logoutWorkspace(true)" class="ef-btn-press min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ef-badge-danger">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            <span>Keluar Workspace</span>
          </button>
        </div>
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

function renderAdvancedSectionHtml() {
  const isAdmin = typeof isUserAdmin === 'function' ? isUserAdmin() : false;
  const savedGas = typeof StorageManager !== 'undefined' ? StorageManager.getGasUrl() : '';
  const savedToken = typeof StorageManager !== 'undefined' ? StorageManager.getApiToken() : '';

  return `
    <div class="space-y-4">
      <div>
        <h3 class="text-sm font-bold tracking-tight" style="color:var(--ef-text)">Advanced Settings</h3>
        <p class="text-xs mt-0.5" style="color:var(--ef-text-secondary)">Konfigurasi endpoint backend berotorisasi dan pemeliharaan cache lokal.</p>
      </div>

      <!-- Endpoint Apps Script (Authorization-Guarded) -->
      <div class="ef-settings-group">
        <div class="ef-settings-row flex items-center justify-between gap-2">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Endpoint Google Apps Script</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Perubahan endpoint dibatasi untuk akun administrator terotorisasi.</p>
          </div>
          <span class="${isAdmin ? 'ef-badge-success' : 'ef-badge-warning'} px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap">
            ${isAdmin ? 'Admin' : 'Read-only'}
          </span>
        </div>

        <div class="ef-settings-row space-y-2.5 text-xs">
          <div>
            <label for="cfgGasUrl" class="block text-[11px] font-semibold mb-1" style="color:var(--ef-text-secondary)">URL Web App Apps Script</label>
            <input
              id="cfgGasUrl"
              type="url"
              value="${escSetHtml(savedGas)}"
              ${isAdmin ? '' : 'readonly'}
              placeholder="https://script.google.com/macros/s/.../exec"
              class="glass-input w-full px-3 py-2 rounded-xl font-mono text-xs focus:outline-none ${isAdmin ? '' : 'opacity-70 cursor-not-allowed'}"
            >
          </div>

          <div>
            <label for="cfgApiToken" class="block text-[11px] font-semibold mb-1" style="color:var(--ef-text-secondary)">Token Integrasi Opsional (Direct GAS)</label>
            <input
              id="cfgApiToken"
              type="password"
              value="${escSetHtml(savedToken)}"
              ${isAdmin ? '' : 'readonly'}
              autocomplete="off"
              placeholder="Dikelola otomatis via server proxy"
              class="glass-input w-full px-3 py-2 rounded-xl font-mono text-xs focus:outline-none ${isAdmin ? '' : 'opacity-70 cursor-not-allowed'}"
            >
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button type="button" onclick="testGasConnection()" class="ef-btn-press min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold" style="border-color:var(--ef-border); color:var(--ef-text)">
              Uji Koneksi
            </button>
            ${isAdmin ? `
              <button type="button" onclick="saveGasConfig()" class="ef-btn-primary ef-btn-press min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold">
                Simpan Endpoint
              </button>
            ` : `<span class="text-[11px]" style="color:var(--ef-text-muted)">Masuk sebagai admin untuk mengubah endpoint.</span>`}
          </div>
        </div>
      </div>

      <!-- Maintenance: Safe Reset Cache COA -->
      <div class="ef-settings-group">
        <div class="ef-settings-row flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p class="text-xs font-semibold" style="color:var(--ef-text)">Reset Cache Master COA</p>
            <p class="text-[11px]" style="color:var(--ef-text-secondary)">Hapus salinan lokal Master GL & Kode YYY lalu pulihkan otomatis dari server. Catatan pribadi, tema, dan sesi login tetap aman.</p>
          </div>
          <button type="button" onclick="openResetCacheModal()" class="ef-btn-press ef-badge-danger min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 flex-shrink-0 self-start sm:self-auto">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Reset Cache COA</span>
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

  if (isDesktop) {
    root.innerHTML = `
      <div class="space-y-4">
        <!-- Compact Workspace Identity Header -->
        <div class="ef-settings-group px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl overflow-hidden bg-[#080E1C] border border-white/15 flex-shrink-0">
              <img src="assets/icons/app-logo.png" alt="Logo ExpenseFlow" class="w-full h-full object-cover">
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h2 class="text-sm font-bold truncate" style="color:var(--ef-text)">Astra Daihatsu Lampung</h2>
                <span class="ef-badge-success px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold">${auth.authenticated ? 'Terverifikasi' : 'Workspace'}</span>
              </div>
              <p class="text-[11px] truncate" style="color:var(--ef-text-secondary)">Internal Knowledge Workspace · ${db.totalPatterns} Pola COA · ${EXPENSEFLOW_APP_VERSION}</p>
            </div>
          </div>
          <button type="button" onclick="logoutWorkspace(true)" class="ef-btn-press px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5" style="border-color:var(--ef-border); color:var(--ef-text-secondary)">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            <span>Keluar</span>
          </button>
        </div>

        <!-- Responsive Desktop Settings Layout: Horizontal Tabs on 768-1023px, Sticky 220px Rail on >=1024px -->
        <div class="flex flex-col lg:flex-row items-start gap-5">
          <nav aria-label="Kategori Pengaturan" class="w-full lg:w-[228px] lg:sticky lg:top-0 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible no-scrollbar pb-1 lg:pb-0 flex-shrink-0">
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
                  <span class="inline-flex items-center gap-2 min-w-0">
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
    const groupB = SETTINGS_CATEGORIES.slice(4, 8);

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
      <div class="space-y-3.5 pb-4">
        <!-- Compact Mobile Workspace Identity -->
        <div class="ef-settings-group px-3.5 py-3 flex items-center gap-3">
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
          <p class="px-1 text-[10px] font-mono font-semibold uppercase tracking-wider" style="color:var(--ef-text-muted)">Akses & Sistem</p>
          <div class="ef-settings-group">${groupB.map(renderMobileRow).join('')}</div>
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
  const types = Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : [];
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
  const types = Array.isArray(window.OFFICIAL_SPC_TYPES) ? window.OFFICIAL_SPC_TYPES : [];
  const def = types.find(t => t.id === settingsState.spcDraftTypeId);

  if (!code || code.length !== 5 || code.includes('X')) {
    showToast('Masukkan kode aktual Sub Profit Center 5 karakter tanpa huruf placeholder "X".', 'error');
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
window.verifySessionManually = verifySessionManually;
window.openResetCacheModal = openResetCacheModal;
window.closeResetCacheModal = closeResetCacheModal;
