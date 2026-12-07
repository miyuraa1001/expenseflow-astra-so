/**
 * js/modules/storage.js
 * State Management & Per-NPK Isolated LocalStorage Persistence (Schema v4)
 * - Isolasi ketat per-sesi NPK melalui opaque scopeId dari backend (HMAC non-reversibel):
 *   catatan pribadi, favorit, riwayat, jurnal, dan cache Master COA tidak dapat dibaca
 *   oleh sesi NPK lain pada perangkat yang sama.
 * - Logout hanya mengosongkan state in-memory & scope aktif (tidak menghapus catatan pengguna).
 */

const STORAGE_KEYS = {
  GAS_URL: 'EF_GAS_URL',
  API_TOKEN: 'EF_API_TOKEN',
  TRANSACTIONS: 'EF_TRANSACTIONS',
  PROPOSALS: 'EF_PROPOSALS',
  MASTER_COA: 'EF_MASTER_GL_V4',
  ACTIVITY_CODES: 'EF_ACTIVITY_CODES_V4',
  TAX_RULES: 'EF_TAX_RULES_V4',
  CONTRIBUTION_HISTORY: 'EF_CONTRIBUTION_HISTORY_V4',
  CONTRIBUTOR_ID: 'EF_CONTRIBUTOR_ID',
  THEME: 'EF_THEME',
  DENSITY: 'EF_DISPLAY_DENSITY',
  MOTION: 'EF_MOTION_PREF',
  PERF_MODE: 'EF_PERF_MODE',
  LAST_SYNC_AT: 'EF_LAST_SYNC_AT',
  SIDEBAR_COLLAPSED: 'EF_SIDEBAR_COLLAPSED',
  QUICK_REFS: 'EF_QUICK_REFS_V2',
  DAILY_JOURNAL: 'EF_DAILY_JOURNAL_V2',
  FAVORITES: 'EF_FAVORITE_ACCOUNTS',
  RECENT_ACCOUNTS: 'EF_RECENT_ACCOUNTS',
  NOTES: 'EF_PERSONAL_NOTES'
};

// Global reactive application state
window.appState = {
  masterGL: [],
  masterCoa: [],
  masterCoaTree: null,
  activityCodes: [],
  taxRules: [],
  contributionHistory: [],
  pendingLocalChanges: [],
  coaLoading: false,
  syncMeta: {
    state: 'idle',
    source: '',
    lastSyncedAt: null,
    errorMessage: ''
  },
  quickRefs: null,
  dailyJournal: {},
  favorites: [],
  recentAccounts: [],
  notes: [],
  transactions: [],
  proposals: [],
  activeWorkspaceTab: 'favorites',
  activeJournalDate: '',
  activeFilter: 'ALL',
  periodFilter: 'ALL',
  searchQuery: '',
  pendingSuggestion: null
};

let _activeScopeId = '';

const StorageManager = {
  setActiveScope(scopeId) {
    _activeScopeId = String(scopeId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  },

  getActiveScope() {
    return _activeScopeId;
  },

  scopedKey(baseKey) {
    if (!_activeScopeId) return null;
    return `${baseKey}::${_activeScopeId}`;
  },

  clearInMemoryWorkspaceState() {
    _activeScopeId = '';
    window.appState.masterGL = [];
    window.appState.masterCoa = [];
    window.appState.masterCoaTree = null;
    window.appState.activityCodes = [];
    window.appState.taxRules = [];
    window.appState.contributionHistory = [];
    window.appState.favorites = [];
    window.appState.recentAccounts = [];
    window.appState.notes = [];
    window.appState.quickRefs = null;
    window.appState.dailyJournal = {};
    window.appState.syncMeta = { state: 'idle', source: '', lastSyncedAt: null, errorMessage: '' };
    window.appState.dirtyViews = { coa: true, notes: true };
  },

  // 1. Master GL Reference (Scoped per NPK)
  loadMasterGL() {
    const key = this.scopedKey(STORAGE_KEYS.MASTER_COA);
    if (!key) return null;
    try {
      const data = localStorage.getItem(key);
      if (!data) return null;
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].idPola !== undefined) {
        return parsed;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  saveMasterGL(list) {
    const key = this.scopedKey(STORAGE_KEYS.MASTER_COA);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(list || []));
    } catch (e) {}
  },

  loadMasterCoa() {
    return this.loadMasterGL();
  },
  saveMasterCoa(data) {
    this.saveMasterGL(data);
  },

  // 2. Referensi Kode Aktivitas (Scoped per NPK)
  loadActivityCodes() {
    const key = this.scopedKey(STORAGE_KEYS.ACTIVITY_CODES);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveActivityCodes(codes) {
    const key = this.scopedKey(STORAGE_KEYS.ACTIVITY_CODES);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(codes || []));
    } catch (e) {}
  },

  // 2B. Referensi Tax Rules UU HPP (Scoped per NPK)
  loadTaxRules() {
    const key = this.scopedKey(STORAGE_KEYS.TAX_RULES);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveTaxRules(rules) {
    const key = this.scopedKey(STORAGE_KEYS.TAX_RULES);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(rules || []));
    } catch (e) {}
  },

  // 3. Audit History (Scoped per NPK)
  loadContributionHistory() {
    const key = this.scopedKey(STORAGE_KEYS.CONTRIBUTION_HISTORY);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveContributionHistory(logs) {
    const key = this.scopedKey(STORAGE_KEYS.CONTRIBUTION_HISTORY);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(logs || []));
    } catch (e) {}
  },

  // 4. Identitas Kontributor Terakhir (Scoped per NPK)
  loadContributor() {
    const key = this.scopedKey(STORAGE_KEYS.CONTRIBUTOR_ID);
    if (!key) return { nama: '', npk: '', cabangSpc: '' };
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : { nama: '', npk: '', cabangSpc: '' };
    } catch (e) {
      return { nama: '', npk: '', cabangSpc: '' };
    }
  },

  saveContributor(identity) {
    const key = this.scopedKey(STORAGE_KEYS.CONTRIBUTOR_ID);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({
        nama: String(identity?.nama || '').trim(),
        npk: String(identity?.npk || '').trim().toUpperCase(),
        cabangSpc: String(identity?.cabangSpc || '').trim().toUpperCase()
      }));
    } catch (e) {}
  },

  // 5. Workspace Pribadi: Favorit, Riwayat Dibuka, Catatan (Strictly Scoped per NPK)
  loadFavorites() {
    const key = this.scopedKey(STORAGE_KEYS.FAVORITES);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveFavorites(favs) {
    const key = this.scopedKey(STORAGE_KEYS.FAVORITES);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(favs || []));
    } catch (e) {}
  },

  loadRecentAccounts() {
    const key = this.scopedKey(STORAGE_KEYS.RECENT_ACCOUNTS);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveRecentAccounts(recents) {
    const key = this.scopedKey(STORAGE_KEYS.RECENT_ACCOUNTS);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(recents || []));
    } catch (e) {}
  },

  loadNotes() {
    const key = this.scopedKey(STORAGE_KEYS.NOTES);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveNotes(notes) {
    const key = this.scopedKey(STORAGE_KEYS.NOTES);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(notes || []));
    } catch (e) {}
  },

  // 6. Device-level Config & Appearance Preferences
  getGasUrl() {
    return localStorage.getItem(STORAGE_KEYS.GAS_URL) || '';
  },

  setGasUrl(url) {
    try { localStorage.setItem(STORAGE_KEYS.GAS_URL, url); } catch (e) {}
  },

  getApiToken() {
    return localStorage.getItem(STORAGE_KEYS.API_TOKEN) || '';
  },

  setApiToken(token) {
    try { localStorage.setItem(STORAGE_KEYS.API_TOKEN, token); } catch (e) {}
  },

  getTheme() {
    const val = localStorage.getItem(STORAGE_KEYS.THEME);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
    return 'dark';
  },

  setTheme(theme) {
    try { localStorage.setItem(STORAGE_KEYS.THEME, theme); } catch (e) {}
  },

  getDensity() {
    const val = localStorage.getItem(STORAGE_KEYS.DENSITY);
    return ['adaptive', 'compact', 'comfortable'].includes(val) ? val : 'adaptive';
  },

  setDensity(val) {
    try { localStorage.setItem(STORAGE_KEYS.DENSITY, val); } catch (e) {}
  },

  getMotionPref() {
    const val = localStorage.getItem(STORAGE_KEYS.MOTION);
    return ['smooth', 'reduced', 'off'].includes(val) ? val : 'smooth';
  },

  setMotionPref(val) {
    try { localStorage.setItem(STORAGE_KEYS.MOTION, val); } catch (e) {}
  },

  getPerfMode() {
    const val = localStorage.getItem(STORAGE_KEYS.PERF_MODE);
    return ['balanced', 'lightweight'].includes(val) ? val : 'balanced';
  },

  setPerfMode(val) {
    try { localStorage.setItem(STORAGE_KEYS.PERF_MODE, val); } catch (e) {}
  },

  getLastSyncAt() {
    const key = this.scopedKey(STORAGE_KEYS.LAST_SYNC_AT);
    if (!key) return null;
    return localStorage.getItem(key) || null;
  },

  setLastSyncAt(isoStr) {
    const key = this.scopedKey(STORAGE_KEYS.LAST_SYNC_AT);
    if (!key) return;
    try {
      if (isoStr) localStorage.setItem(key, isoStr);
      else localStorage.removeItem(key);
    } catch (e) {}
  },

  getSidebarCollapsed() {
    return localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === '1';
  },

  setSidebarCollapsed(collapsed) {
    try { localStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, collapsed ? '1' : '0'); } catch (e) {}
  },

  loadQuickRefs() {
    const key = this.scopedKey(STORAGE_KEYS.QUICK_REFS);
    if (!key) return null;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch (e) {
      return null;
    }
  },

  saveQuickRefs(items) {
    const key = this.scopedKey(STORAGE_KEYS.QUICK_REFS);
    if (!key) return;
    try {
      if (!items) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(items));
    } catch (e) {}
  },

  loadDailyJournal() {
    const key = this.scopedKey(STORAGE_KEYS.DAILY_JOURNAL);
    if (!key) return {};
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  },

  saveDailyJournal(journalMap) {
    const key = this.scopedKey(STORAGE_KEYS.DAILY_JOURNAL);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(journalMap || {}));
    } catch (e) {}
  }
};

window.STORAGE_KEYS = STORAGE_KEYS;
window.StorageManager = StorageManager;
