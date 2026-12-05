/**
 * js/modules/storage.js
 * State Management & LocalStorage Persistence (Schema v4 — 3-Sheet Knowledge Database)
 * - Master GL Reference (12 kolom)
 * - Referensi Kode Aktivitas (Kode YYY)
 * - Log_Kontribusi_BPH (Riwayat perubahan kolaboratif Nama & NPK)
 * - Workspace lokal: Favorit, Riwayat Dibuka, Catatan Pribadi, Identitas Kontributor
 */

const STORAGE_KEYS = {
  GAS_URL: 'EF_GAS_URL',
  API_TOKEN: 'EF_API_TOKEN',
  TRANSACTIONS: 'EF_TRANSACTIONS',
  PROPOSALS: 'EF_PROPOSALS',
  MASTER_COA: 'EF_MASTER_GL_V4',
  ACTIVITY_CODES: 'EF_ACTIVITY_CODES_V4',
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
  masterCoa: [],          // Alias mirror untuk kompatibilitas modul
  masterCoaTree: null,
  activityCodes: [],      // Referensi Kode Aktivitas (Kode_YYY, Keterangan_Aktivitas)
  contributionHistory: [],// Log_Kontribusi_BPH
  coaLoading: false,
  syncMeta: {
    state: 'idle',        // 'idle' | 'syncing' | 'live' | 'cache' | 'error'
    source: '',           // 'gas' | 'gviz' | 'cache' | ''
    lastSyncedAt: null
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

const StorageManager = {
  // 1. Master GL Reference (12 kolom)
  loadMasterGL() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.MASTER_COA);
      if (!data) return null;
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].idPola !== undefined) {
        return parsed;
      }
      return null;
    } catch (e) {
      console.warn('Storage: Error parsing Master GL:', e);
      return null;
    }
  },

  saveMasterGL(list) {
    try {
      localStorage.setItem(STORAGE_KEYS.MASTER_COA, JSON.stringify(list || []));
    } catch (e) {
      console.warn('Storage: Error saving Master GL:', e);
    }
  },

  // Alias kompatibilitas
  loadMasterCoa() {
    return this.loadMasterGL();
  },
  saveMasterCoa(data) {
    this.saveMasterGL(data);
  },

  // 2. Referensi Kode Aktivitas (Kode YYY)
  loadActivityCodes() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ACTIVITY_CODES);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.warn('Storage: Error parsing activity codes:', e);
      return [];
    }
  },

  saveActivityCodes(codes) {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVITY_CODES, JSON.stringify(codes || []));
    } catch (e) {
      console.warn('Storage: Error saving activity codes:', e);
    }
  },

  // 3. Audit History (Log_Kontribusi_BPH)
  loadContributionHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CONTRIBUTION_HISTORY);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.warn('Storage: Error parsing contribution history:', e);
      return [];
    }
  },

  saveContributionHistory(logs) {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTRIBUTION_HISTORY, JSON.stringify(logs || []));
    } catch (e) {
      console.warn('Storage: Error saving contribution history:', e);
    }
  },

  // 4. Identitas Kontributor Terakhir (Nama & NPK — Tanpa Login)
  loadContributor() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CONTRIBUTOR_ID);
      return data ? JSON.parse(data) : { nama: '', npk: '', cabangSpc: '' };
    } catch (e) {
      return { nama: '', npk: '', cabangSpc: '' };
    }
  },

  saveContributor(identity) {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTRIBUTOR_ID, JSON.stringify({
        nama: String(identity?.nama || '').trim(),
        npk: String(identity?.npk || '').trim().toUpperCase(),
        cabangSpc: String(identity?.cabangSpc || '').trim().toUpperCase()
      }));
    } catch (e) {
      console.warn('Storage: Error saving contributor:', e);
    }
  },

  // 5. Workspace Pribadi: Favorit, Riwayat Dibuka, Catatan
  loadFavorites() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.FAVORITES);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveFavorites(favs) {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favs || []));
    } catch (e) {}
  },

  loadRecentAccounts() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.RECENT_ACCOUNTS);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveRecentAccounts(recents) {
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT_ACCOUNTS, JSON.stringify(recents || []));
    } catch (e) {}
  },

  loadNotes() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTES);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveNotes(notes) {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes || []));
    } catch (e) {}
  },

  // 6. Config API & Theme
  getGasUrl() {
    return localStorage.getItem(STORAGE_KEYS.GAS_URL) || '';
  },

  setGasUrl(url) {
    localStorage.setItem(STORAGE_KEYS.GAS_URL, url);
  },

  getApiToken() {
    return localStorage.getItem(STORAGE_KEYS.API_TOKEN) || '';
  },

  setApiToken(token) {
    localStorage.setItem(STORAGE_KEYS.API_TOKEN, token);
  },

  getTheme() {
    const val = localStorage.getItem(STORAGE_KEYS.THEME);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
    return 'dark';
  },

  setTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch (e) {}
  },

  getDensity() {
    const val = localStorage.getItem(STORAGE_KEYS.DENSITY);
    return ['adaptive', 'compact', 'comfortable'].includes(val) ? val : 'adaptive';
  },

  setDensity(val) {
    try {
      localStorage.setItem(STORAGE_KEYS.DENSITY, val);
    } catch (e) {}
  },

  getMotionPref() {
    const val = localStorage.getItem(STORAGE_KEYS.MOTION);
    return ['smooth', 'reduced', 'off'].includes(val) ? val : 'smooth';
  },

  setMotionPref(val) {
    try {
      localStorage.setItem(STORAGE_KEYS.MOTION, val);
    } catch (e) {}
  },

  getPerfMode() {
    const val = localStorage.getItem(STORAGE_KEYS.PERF_MODE);
    return ['balanced', 'lightweight'].includes(val) ? val : 'balanced';
  },

  setPerfMode(val) {
    try {
      localStorage.setItem(STORAGE_KEYS.PERF_MODE, val);
    } catch (e) {}
  },

  getLastSyncAt() {
    return localStorage.getItem(STORAGE_KEYS.LAST_SYNC_AT) || null;
  },

  setLastSyncAt(isoStr) {
    try {
      if (isoStr) localStorage.setItem(STORAGE_KEYS.LAST_SYNC_AT, isoStr);
      else localStorage.removeItem(STORAGE_KEYS.LAST_SYNC_AT);
    } catch (e) {}
  },

  // 7. Preferensi UI Workspace V2 (Sidebar, Quick Reference, Daily Work Journal)
  getSidebarCollapsed() {
    return localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === '1';
  },

  setSidebarCollapsed(collapsed) {
    try {
      localStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, collapsed ? '1' : '0');
    } catch (e) {}
  },

  loadQuickRefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.QUICK_REFS);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch (e) {
      return null;
    }
  },

  saveQuickRefs(items) {
    try {
      if (!items) {
        localStorage.removeItem(STORAGE_KEYS.QUICK_REFS);
      } else {
        localStorage.setItem(STORAGE_KEYS.QUICK_REFS, JSON.stringify(items));
      }
    } catch (e) {}
  },

  loadDailyJournal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DAILY_JOURNAL);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  },

  saveDailyJournal(journalMap) {
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_JOURNAL, JSON.stringify(journalMap || {}));
    } catch (e) {}
  }
};

window.STORAGE_KEYS = STORAGE_KEYS;
window.StorageManager = StorageManager;
