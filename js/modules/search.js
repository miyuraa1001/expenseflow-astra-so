/**
 * js/modules/search.js
 * ExpenseFlow — Premium Smart Search (Stage 1) & Compliant BPH Generator (Stage 2)
 *
 * Acuan Standarisasi Text BPH:
 * - TAB - Budget.pdf — Refreshment Standarisasi Text BPH ADH Meeting 2024
 * - Format wajib: XXXXX-YYY Deskripsi Aktivitas (awalan 9 karakter)
 * - ZERO asumsi pemetaan kode cabang secara otomatis
 * - Validasi Struktur Format (9-char) dipisahkan secara eksplisit dari Validasi Kode Unit Operasional
 * - Membaca 100% langsung dari Master GL Reference & Referensi Kode Aktivitas
 */

const STORAGE_KEY_CONFIRMED_SPC = 'EF_CONFIRMED_SPC_V2';
const STORAGE_KEY_SEARCH_HISTORY = 'EF_SEARCH_HISTORY_V2';
const STORAGE_KEY_CUSTOM_SPC_TYPES = 'EF_CUSTOM_SPC_TYPES_V1';
const SEARCH_PAGE_SIZE = 20;

const OFFICIAL_SPC_TYPES = [
  {
    id: 'V_OUTLET',
    label: 'V Outlet',
    pattern: 'V000X',
    prefix: 'V000',
    isPattern: false,
    note: 'Kode resmi Sub Profit Center unit V Outlet (V000X). Siap langsung digunakan.'
  },
  {
    id: 'V_OUTLET_NON_BA',
    label: 'V Outlet non BA',
    pattern: 'V001X',
    prefix: 'V001',
    isPattern: false,
    note: 'Kode resmi Sub Profit Center unit V Outlet non-BA (V001X). Siap langsung digunakan.'
  },
  {
    id: 'DSP',
    label: 'DSP',
    pattern: 'SP22X',
    prefix: 'SP22',
    isPattern: false,
    note: 'Kode resmi Sub Profit Center unit DSP (SP22X) sesuai IMO NSFD.'
  },
  {
    id: 'SSP',
    label: 'SSP',
    pattern: 'SSP01',
    prefix: 'SSP01',
    isPattern: false,
    note: 'Kode resmi Sub Profit Center unit SSP (SSP01).'
  },
  {
    id: 'DMS',
    label: 'DMS',
    pattern: 'DMS01',
    prefix: 'DMS01',
    isPattern: false,
    note: 'Kode resmi Sub Profit Center unit DMS (DMS01).'
  }
];

const OFFICIAL_BPH_EXAMPLES = [
  { text: 'V000X-MET Konsumsi meeting', note: 'V Outlet · Meeting' },
  { text: 'V000X-CUC Cuci wearpack Feb', note: 'V Outlet · Laundry' },
  { text: 'DMS01-TOL By Tol DMS Jan', note: 'DMS · Tol Operasional' },
  { text: 'SP22X-ADV By cetak spanduk', note: 'DSP · Promosi' },
  { text: 'V001X-CSE Cleaning Service', note: 'V Outlet non BA · Kebersihan' }
];

const POPULAR_SEARCH_ITEMS = [
  { q: 'makan lembur', icon: 'utensils', label: 'Makan Lembur', code: 'CAF' },
  { q: 'air mineral', icon: 'droplets', label: 'Air Galon', code: 'CAF' },
  { q: 'cleaning service', icon: 'sparkles', label: 'Cleaning Service', code: 'CSE' },
  { q: 'cuci wearpack', icon: 'shirt', label: 'Cuci Wearpack', code: 'CUC' },
  { q: 'solar genset', icon: 'fuel', label: 'Solar Genset', code: 'GNS' },
  { q: 'listrik pln', icon: 'zap', label: 'Listrik PLN', code: 'PLN' },
  { q: 'kirim unit', icon: 'truck', label: 'Kirim Unit', code: 'SHP' },
  { q: 'atk', icon: 'file-text', label: 'ATK Kantor', code: 'ATK' },
  { q: 'pameran', icon: 'megaphone', label: 'Pameran / Movex', code: 'EXH' },
  { q: 'iklan', icon: 'radio', label: 'Iklan & Promosi', code: 'ADV' },
  { q: 'meeting', icon: 'users', label: 'Meeting', code: 'MET' },
  { q: 'servis ac', icon: 'wind', label: 'Servis & Perbaikan', code: 'RPR' }
];

// =========================================================================
// PERSISTENCE: CUSTOM ADMIN SPC TYPES, USER-CONFIRMED SPC & SEARCH HISTORY
// =========================================================================
function loadCustomSpcTypes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_SPC_TYPES);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(item => {
        const pattern = String(item?.pattern || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
        const label = String(item?.label || '').trim();
        if (!label || pattern.length !== 5) return null;
        return {
          id: String(item.id || `CUSTOM_${pattern}`),
          label,
          pattern,
          prefix: pattern.replace(/X+$/g, '') || pattern,
          isPattern: false,
          note: String(item.note || '').trim() || `Sub Profit Center resmi: ${label} (${pattern}).`,
          isCustom: true
        };
      })
      .filter(Boolean);
  } catch (e) {
    return [];
  }
}

function saveCustomSpcTypes(list) {
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_SPC_TYPES, JSON.stringify(Array.isArray(list) ? list : []));
  } catch (e) {}
}

function applySyncedCustomSpcTypes(serverList) {
  if (!Array.isArray(serverList)) return;
  const normalized = serverList
    .map(item => {
      const pattern = String(item?.pattern || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      const label = String(item?.label || '').trim();
      if (!label || pattern.length !== 5) return null;
      return {
        id: String(item.id || `CUSTOM_${pattern}`),
        label,
        pattern,
        prefix: pattern.replace(/X+$/g, '') || pattern,
        isPattern: false,
        note: String(item.note || '').trim() || `Sub Profit Center resmi: ${label} (${pattern}).`,
        isCustom: true
      };
    })
    .filter(Boolean);
  saveCustomSpcTypes(normalized);
}

function getAllOfficialSpcTypes() {
  const custom = loadCustomSpcTypes();
  const seen = new Set(OFFICIAL_SPC_TYPES.map(t => t.pattern));
  const merged = [...OFFICIAL_SPC_TYPES];
  custom.forEach(item => {
    if (!seen.has(item.pattern)) {
      seen.add(item.pattern);
      merged.push(item);
    }
  });
  return merged;
}

async function addCustomSpcType({ label, pattern, note = '' }) {
  if (typeof isUserAdmin === 'function' && !isUserAdmin()) {
    return { ok: false, message: 'Hanya administrator yang dapat menambah Sub Profit Center resmi.' };
  }
  const cleanLabel = String(label || '').trim();
  const cleanPattern = String(pattern || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const cleanNote = String(note || '').trim();

  if (cleanLabel.length < 2) {
    return { ok: false, message: 'Nama unit / outlet minimal 2 karakter.' };
  }
  if (cleanPattern.length !== 5) {
    return { ok: false, message: 'Kode / pola Sub Profit Center wajib tepat 5 karakter (contoh: DCP01 atau SP62X).' };
  }
  if (/[0-9]O|O[0-9]/.test(cleanPattern)) {
    return { ok: false, message: 'Terdeteksi huruf "O" pada posisi angka — gunakan angka nol ("0").' };
  }

  const all = getAllOfficialSpcTypes();
  if (all.some(t => t.pattern === cleanPattern)) {
    return { ok: false, message: `Kode/pola "${cleanPattern}" sudah ada dalam daftar resmi.` };
  }

  const newEntry = {
    id: `CUSTOM_${cleanPattern}_${Date.now().toString(36).toUpperCase()}`,
    label: cleanLabel,
    pattern: cleanPattern,
    prefix: cleanPattern.replace(/X+$/g, '') || cleanPattern,
    isPattern: false,
    note: cleanNote || `Kode resmi Sub Profit Center unit ${cleanLabel} (${cleanPattern}).`,
    isCustom: true
  };

  const nextCustom = [...loadCustomSpcTypes(), newEntry];
  saveCustomSpcTypes(nextCustom);

  // Sinkronkan ke Master_SPC di Google Sheets jika backend tersedia
  if (typeof submitContributionToBackend === 'function') {
    try {
      const res = await submitContributionToBackend('ADD_SPC_TYPE', {
        id: newEntry.id,
        label: newEntry.label,
        pattern: newEntry.pattern,
        note: newEntry.note
      });
      if (res && res.status === 'success' && Array.isArray(res.customSpcTypes)) {
        applySyncedCustomSpcTypes(res.customSpcTypes);
      }
    } catch (e) {
      // Tetap tersimpan lokal bila backend belum di-redeploy
    }
  }

  return { ok: true, entry: newEntry };
}

async function removeCustomSpcType(typeId) {
  if (typeof isUserAdmin === 'function' && !isUserAdmin()) {
    return { ok: false, message: 'Hanya administrator yang dapat menghapus Sub Profit Center resmi.' };
  }
  const current = loadCustomSpcTypes();
  const target = current.find(t => t.id === typeId);
  if (!target) return { ok: false, message: 'Data SPC kustom tidak ditemukan.' };

  const next = current.filter(t => t.id !== typeId);
  saveCustomSpcTypes(next);

  if (typeof submitContributionToBackend === 'function') {
    try {
      const res = await submitContributionToBackend('DELETE_SPC_TYPE', { id: target.id, pattern: target.pattern });
      if (res && res.status === 'success' && Array.isArray(res.customSpcTypes)) {
        applySyncedCustomSpcTypes(res.customSpcTypes);
      }
    } catch (e) {}
  }

  return { ok: true, removed: target };
}

function getSpcTypeDef(typeId) {
  const all = getAllOfficialSpcTypes();
  return all.find(t => t.id === typeId) || all[0];
}

function getScopedSpcKey() {
  return (typeof StorageManager !== 'undefined' && typeof StorageManager.scopedKey === 'function')
    ? StorageManager.scopedKey(STORAGE_KEY_CONFIRMED_SPC)
    : null;
}

function getScopedSearchHistoryKey() {
  return (typeof StorageManager !== 'undefined' && typeof StorageManager.scopedKey === 'function')
    ? StorageManager.scopedKey(STORAGE_KEY_SEARCH_HISTORY)
    : null;
}

function loadConfirmedSpcConfig() {
  const key = getScopedSpcKey();
  if (!key) return { typeId: 'V_OUTLET', actualCode: '', confirmed: false };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { typeId: 'V_OUTLET', actualCode: '', confirmed: false };
    const parsed = JSON.parse(raw);
    const typeDef = getSpcTypeDef(parsed?.typeId);
    const cleanCode = String(parsed?.actualCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const isConcrete = cleanCode === typeDef.pattern;
    const validConfirmed = Boolean(parsed?.confirmed && cleanCode.length === 5) || isConcrete;
    return {
      typeId: typeDef.id,
      actualCode: cleanCode,
      confirmed: validConfirmed
    };
  } catch (e) {
    return { typeId: 'V_OUTLET', actualCode: '', confirmed: false };
  }
}

function saveConfirmedSpcConfig(cfg) {
  const typeDef = getSpcTypeDef(cfg?.typeId);
  const cleanCode = String(cfg?.actualCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const confirmed = Boolean(cfg?.confirmed && cleanCode.length === 5);
  const next = { typeId: typeDef.id, actualCode: cleanCode, confirmed };
  const key = getScopedSpcKey();
  if (key) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch (e) {}
  }
  syncSettingSpcUi();
  return next;
}

function clearConfirmedSpcConfig() {
  const key = getScopedSpcKey();
  if (key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }
  syncSettingSpcUi();
}

/**
 * Mengembalikan kode SPC aktual jika sudah disimpan/dikonfirmasi pengguna (termasuk V000X, V001X, SP22X).
 */
function getSavedSubProfitCenter() {
  const cfg = loadConfirmedSpcConfig();
  if (cfg.confirmed && cfg.actualCode.length === 5) {
    return cfg.actualCode;
  }
  return '';
}

function loadRecentSearchQueries() {
  const key = getScopedSearchHistoryKey();
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch (e) {
    return [];
  }
}

function saveRecentSearchQuery(query) {
  const q = String(query || '').trim();
  const key = getScopedSearchHistoryKey();
  if (q.length < 2 || !key) return;
  const list = loadRecentSearchQueries().filter(item => item.toLowerCase() !== q.toLowerCase());
  list.unshift(q);
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 6)));
  } catch (e) {}
}

function clearRecentSearchQueries() {
  const key = getScopedSearchHistoryKey();
  if (key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }
  if (!searchState.query) runSmartSearchNow('');
}

// =========================================================================
// HTML ESCAPE & OFFICIAL VALIDATION HELPERS
// =========================================================================
function escSearchHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasZeroLetterOAmbiguity(spc, typeId) {
  const code = String(spc || '').toUpperCase();
  if (!code || !code.includes('O')) return false;
  if (typeId === 'V_OUTLET' || typeId === 'V_OUTLET_NON_BA') {
    return code.slice(1).includes('O');
  }
  if (typeId === 'DSP') {
    return code.slice(2).includes('O');
  }
  if (typeId === 'SSP' || typeId === 'DMS') {
    return code.slice(3).includes('O');
  }
  return /[0-9]O|O[0-9]/.test(code);
}

function isOfficialYyyCode(code, patternYyy = '') {
  const yyy = String(code || '').toUpperCase().trim();
  if (!/^[A-Z0-9]{3}$/.test(yyy)) return false;
  const list = Array.isArray(window.appState?.activityCodes) ? window.appState.activityCodes : [];
  if (list.length > 0) {
    if (list.some(item => String(item.kodeYYY || '').toUpperCase() === yyy)) return true;
    // Izinkan kode resmi yang tercatat langsung di Master GL Reference jika belum sinkron di sheet Referensi
    if (patternYyy && yyy === String(patternYyy).toUpperCase()) return true;
    return false;
  }
  // Saat sheet activityCodes belum selesai sync, terima kode 3-char dari Master GL Reference
  return Boolean(patternYyy && yyy === String(patternYyy).toUpperCase());
}

/**
 * Evaluasi Standar Teks BPH — MEMISAHKAN:
 * 1) structure: validasi format struktur 9 karakter (XXXXX-YYY Deskripsi)
 * 2) operational: validasi kebenaran kode unit operasional & kode YYY resmi
 */
function evaluateBphDraft({ typeId, rawSpc, confirmed, kodeYYY, description, patternYyy = '' }) {
  const typeDef = getSpcTypeDef(typeId);
  const spcClean = String(rawSpc || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const displaySpc = spcClean || typeDef.pattern;
  const yyyClean = String(kodeYYY || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const descClean = String(description || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const zeroOError = hasZeroLetterOAmbiguity(spcClean, typeDef.id);
  const isOfficialSpc = getAllOfficialSpcTypes().some(t => t.pattern === spcClean);
  const hasPlaceholderX = false;
  const isConcreteOfficial = isOfficialSpc || (!typeDef.isPattern && spcClean === typeDef.pattern);

  const prefix = `${displaySpc}-${yyyClean || '___'}`;
  const formattedText = descClean ? `${prefix} ${descClean}` : `${prefix} `;

  // 1. Validasi Format Struktur (9-Karakter Awalan + 1 Spasi + Deskripsi)
  const spcStructOk = /^[A-Z0-9]{5}$/.test(spcClean);
  const yyyStructOk = /^[A-Z0-9]{3}$/.test(yyyClean);
  const descStructOk = descClean.length > 0;
  const structureValid = spcStructOk && yyyStructOk && descStructOk && `${spcClean}-${yyyClean}`.length === 9;

  let structureMsg = 'Format 9-karakter valid (5-char + "-" + 3-char + spasi + deskripsi).';
  if (!spcStructOk) {
    structureMsg = `Sub Profit Center baru ${spcClean.length}/5 karakter (wajib tepat 5 karakter).`;
  } else if (!yyyStructOk) {
    structureMsg = `Kode Aktivitas (YYY) baru ${yyyClean.length}/3 karakter (wajib tepat 3 karakter).`;
  } else if (!descStructOk) {
    structureMsg = 'Deskripsi aktivitas setelah kode YYY belum diisi.';
  }

  // 2. Validasi Kode Unit Operasional
  let operationalValid = false;
  let operationalStatus = 'blocked';
  let operationalMsg = '';
  let prefixMismatchWarning = '';

  if (zeroOError) {
    operationalStatus = 'zero_o_error';
    operationalMsg = 'Terdeteksi huruf "O" pada posisi angka — pastikan menggunakan angka nol ("0").';
  } else if (!spcClean || spcClean.length !== 5) {
    operationalStatus = 'incomplete_spc';
    operationalMsg = `Isi kode Sub Profit Center 5 karakter (cth: ${typeDef.pattern}).`;
  } else if (!isOfficialYyyCode(yyyClean, patternYyy)) {
    operationalStatus = yyyClean.length < 3 ? 'missing_yyy' : 'unregistered_yyy';
    operationalMsg = yyyClean.length < 3
      ? 'Kode YYY belum tersedia pada pola ini. Pilih kode resmi dari Referensi Kode Aktivitas.'
      : `Kode YYY "${yyyClean}" tidak terdaftar pada Referensi Kode Aktivitas resmi.`;
  } else if (!descStructOk) {
    operationalStatus = 'missing_desc';
    operationalMsg = 'Isi deskripsi aktivitas secara singkat dan jelas setelah kode YYY.';
  } else if (!isConcreteOfficial && !confirmed) {
    operationalStatus = 'unconfirmed';
    operationalMsg = `Centang konfirmasi bahwa "${spcClean}" adalah kode unit resmi Anda agar BPH dapat disalin.`;
  } else {
    operationalValid = true;
    operationalStatus = 'ready';
    operationalMsg = isConcreteOfficial
      ? `Kode resmi ${spcClean} & YYY ${yyyClean} siap langsung disalin untuk SAP/BPH.`
      : `Kode unit ${spcClean} (terkonfirmasi) & YYY ${yyyClean} siap digunakan di SAP/BPH.`;
  }

  if (spcClean.length === 5 && !zeroOError && !isOfficialSpc) {
    if (typeDef.prefix && !spcClean.startsWith(typeDef.prefix)) {
      prefixMismatchWarning = `Catatan: kode "${spcClean}" berbeda dari default "${typeDef.pattern}" (${typeDef.label}). Pastikan sesuai unit Anda.`;
    }
  }

  return {
    typeDef,
    spcClean,
    displaySpc,
    yyyClean,
    descClean,
    formattedText: formattedText.trimEnd(),
    zeroOError,
    hasPlaceholderX,
    isConcreteOfficial,
    prefixMismatchWarning,
    structure: {
      valid: structureValid,
      message: structureMsg
    },
    operational: {
      valid: operationalValid,
      status: operationalStatus,
      message: operationalMsg
    },
    canCopyOperational: structureValid && operationalValid
  };
}

// =========================================================================
// STAGE 1: MEMOIZED SEARCH INDEX & SMART SEARCH ENGINE
// =========================================================================
let _leafAccountsCache = null;
let _leafAccountsSrcRef = null;
let _leafAccountsActLen = -1;
let _smartSearchDebounceTimer = null;

const searchState = {
  query: '',
  tab: 'all', // 'all' | 'gl' | 'yyy' | 'bph'
  results: [],
  visibleLimit: SEARCH_PAGE_SIZE,
  activeIndex: 0
};

function getAllLeafAccounts() {
  const flatList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const actLen = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes.length : 0;

  if (_leafAccountsCache && _leafAccountsSrcRef === flatList && _leafAccountsActLen === actLen) {
    return _leafAccountsCache;
  }

  _leafAccountsSrcRef = flatList;
  _leafAccountsActLen = actLen;
  _leafAccountsCache = flatList.map(item => {
    const code = String(item.glAccount || '');
    const groupCode = code.slice(0, 3) || '720';
    const color = groupCode.startsWith('70') ? 'emerald' : groupCode.startsWith('71') ? 'indigo' : 'blue';
    const kodeYYY = String(item.kodeYYY || '').toUpperCase();
    const yyyMeaning = (kodeYYY && typeof getActivityCodeDescription === 'function')
      ? getActivityCodeDescription(kodeYYY)
      : '';
    const name = item.namaGLAccount || item.aktivitasInti || '';
    const aktivitasInti = item.aktivitasInti || item.namaGLAccount || '';
    const kategoriBab = item.kategoriBab || `BAB ${groupCode}`;
    const detail = item.konteksPilihan || '';
    const templateBPH = item.templateBPH || '';
    const example = item.contohBPHRiil || '';
    const taxFlag = String(item.taxFlag || item.statusPajak || '').trim().toUpperCase();
    const statusPajak = taxFlag;
    const tax = item.catatanAuditPajak || '';

    return {
      idPola: item.idPola || '',
      code,
      name,
      aktivitasInti,
      groupCode,
      kategoriBab,
      kodeYYY,
      yyyMeaning,
      statusKode: item.statusKode || (kodeYYY ? 'LENGKAP' : 'PERLU_KODE_YYY'),
      detail,
      templateBPH,
      example,
      taxFlag,
      statusPajak,
      tax,
      jenisPajak: item.jenisPajak || '',
      tarifPersentase: item.tarifPersentase || '',
      rumusCaraHitung: item.rumusCaraHitung || '',
      dasarHukum: item.dasarHukum || '',
      ketentuanCaraPotong: item.ketentuanCaraPotong || '',
      skorPopularitas: Number(item.skorPopularitas) || 0,
      color,
      // Pre-computed lowercase fields untuk zero-allocation keystroke scoring
      _idL: String(item.idPola || '').toLowerCase(),
      _aktL: aktivitasInti.toLowerCase(),
      _nameL: name.toLowerCase(),
      _yyyL: kodeYYY.toLowerCase(),
      _yyyDescL: yyyMeaning.toLowerCase(),
      _detailL: detail.toLowerCase(),
      _tplL: templateBPH.toLowerCase(),
      _exL: example.toLowerCase(),
      _katL: kategoriBab.toLowerCase()
    };
  });
  return _leafAccountsCache;
}

function updateSearchFooterStatus() {
  const el = document.getElementById('searchFooterDbStatus');
  if (!el) return;
  const totalPatterns = getAllLeafAccounts().length;
  const totalYyy = Array.isArray(window.appState?.activityCodes) ? window.appState.activityCodes.length : 0;
  const syncState = window.appState?.syncMeta?.state;
  const syncLabel = syncState === 'live' ? 'Live' : syncState === 'cache' ? 'Cache' : 'Master';
  el.textContent = `${totalPatterns} pola COA · ${totalYyy} kode YYY · ${syncLabel}`;
}

function openSearchModal(initialQuery = '') {
  if (typeof requireAuthenticatedRoute === 'function' && !requireAuthenticatedRoute()) return;
  const modal = document.getElementById('searchModal');
  const input = document.getElementById('smartSearchInput');
  if (!modal) return;

  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');

  searchState.visibleLimit = SEARCH_PAGE_SIZE;
  searchState.activeIndex = 0;
  updateSearchFooterStatus();
  updateSearchTabButtons();

  if (input) {
    input.value = initialQuery || '';
    toggleSearchClearBtn(input.value);
    requestAnimationFrame(() => {
      input.focus();
      if (initialQuery) input.select();
    });
  }

  runSmartSearchNow(initialQuery || '');
}

function closeSearchModal() {
  const modal = document.getElementById('searchModal');
  if (modal) modal.classList.add('hidden');
  const bphModal = document.getElementById('bphGeneratorModal');
  if (!bphModal || bphModal.classList.contains('hidden')) {
    document.body.classList.remove('overflow-hidden');
  }
}

function toggleSearchClearBtn(val) {
  const btn = document.getElementById('smartSearchClearBtn');
  if (!btn) return;
  btn.classList.toggle('hidden', !String(val || '').length);
}

function clearSmartSearchInput() {
  const input = document.getElementById('smartSearchInput');
  if (input) {
    input.value = '';
    input.focus();
  }
  toggleSearchClearBtn('');
  runSmartSearchNow('');
}

function updateSearchTabButtons() {
  document.querySelectorAll('#searchFilterTabs [data-search-tab]').forEach(btn => {
    const isAct = btn.getAttribute('data-search-tab') === searchState.tab;
    btn.classList.toggle('is-active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });
}

function setSmartSearchTab(tabKey) {
  if (!['all', 'gl', 'yyy', 'bph'].includes(tabKey)) return;
  searchState.tab = tabKey;
  searchState.visibleLimit = SEARCH_PAGE_SIZE;
  searchState.activeIndex = 0;
  updateSearchTabButtons();
  runSmartSearchNow(searchState.query);
}

function handleSmartSearch(rawQuery) {
  const val = String(rawQuery || '');
  searchState.query = val;
  toggleSearchClearBtn(val);

  if (!val.trim()) {
    clearTimeout(_smartSearchDebounceTimer);
    runSmartSearchNow('');
    return;
  }
  clearTimeout(_smartSearchDebounceTimer);
  _smartSearchDebounceTimer = setTimeout(() => runSmartSearchNow(val), 85);
}

function handleSmartSearchKeydown(event) {
  if (event.key === 'ArrowDown') {
    if (!searchState.results.length) return;
    event.preventDefault();
    const maxIdx = Math.min(searchState.results.length, searchState.visibleLimit) - 1;
    searchState.activeIndex = searchState.activeIndex < maxIdx ? searchState.activeIndex + 1 : 0;
    syncActiveSearchCardHighlight();
  } else if (event.key === 'ArrowUp') {
    if (!searchState.results.length) return;
    event.preventDefault();
    const maxIdx = Math.min(searchState.results.length, searchState.visibleLimit) - 1;
    searchState.activeIndex = searchState.activeIndex > 0 ? searchState.activeIndex - 1 : maxIdx;
    syncActiveSearchCardHighlight();
  } else if (event.key === 'Enter') {
    if (!searchState.results.length) return;
    event.preventDefault();
    const chosen = searchState.results[searchState.activeIndex] || searchState.results[0];
    if (chosen) {
      if (searchState.query.trim()) saveRecentSearchQuery(searchState.query.trim());
      openBphGenerator(chosen.idPola || chosen.code);
    }
  }
}

function syncActiveSearchCardHighlight() {
  const container = document.getElementById('smartSearchResultsContainer');
  if (!container) return;
  const cards = container.querySelectorAll('[data-search-idx]');
  cards.forEach(card => {
    const idx = Number(card.getAttribute('data-search-idx'));
    const active = idx === searchState.activeIndex;
    card.classList.toggle('is-active', active);
    if (active) {
      card.scrollIntoView({ block: 'nearest' });
    }
  });
}

function scorePatternsForSearch(rawQuery, tab) {
  const query = String(rawQuery || '').trim().toLowerCase();
  const queryDigits = query.replace(/[^0-9]/g, '');
  const queryTokens = query.split(/\s+/).filter(Boolean);
  const allPatterns = getAllLeafAccounts();
  const keywords = window.intentKeywords || [];

  const matchedIntents = (tab === 'all' || tab === 'bph')
    ? keywords.filter(k => Array.isArray(k.trigger) && k.trigger.some(t => query.includes(t) || t.includes(query)))
    : [];

  const results = [];

  for (let i = 0; i < allPatterns.length; i++) {
    const acc = allPatterns[i];
    let score = 0;
    let matchReason = '';

    if (tab === 'gl') {
      if (queryDigits.length >= 2 && acc.code === queryDigits) {
        score += 220;
        matchReason = 'GL Persis';
      } else if (queryDigits.length >= 2 && acc.code.startsWith(queryDigits)) {
        score += 170;
        matchReason = 'Awalan GL';
      } else if (queryDigits.length >= 3 && acc.code.includes(queryDigits)) {
        score += 130;
        matchReason = 'Nomor GL';
      }
      if (acc._nameL === query) {
        score += 140;
        matchReason = matchReason || 'Nama GL Persis';
      } else if (acc._nameL.includes(query)) {
        score += 85;
        matchReason = matchReason || 'Nama GL';
      } else if (acc._katL.includes(query)) {
        score += 40;
        matchReason = matchReason || 'BAB COA';
      }
    } else if (tab === 'yyy') {
      if (acc._yyyL && acc._yyyL === query) {
        score += 220;
        matchReason = `Kode ${acc.kodeYYY}`;
      } else if (acc._yyyL && acc._yyyL.startsWith(query)) {
        score += 150;
        matchReason = `Kode ${acc.kodeYYY}`;
      } else if (acc._yyyL && acc._yyyL.includes(query)) {
        score += 100;
        matchReason = `Kode ${acc.kodeYYY}`;
      }
      if (acc._yyyDescL && acc._yyyDescL.includes(query)) {
        score += 95;
        matchReason = matchReason || `Arti ${acc.kodeYYY}`;
      }
      if (score === 0 && acc.kodeYYY && acc._aktL.includes(query)) {
        score += 45;
        matchReason = `Aktivitas (${acc.kodeYYY})`;
      }
    } else if (tab === 'bph') {
      if (acc._aktL === query) {
        score += 160;
        matchReason = 'Aktivitas Persis';
      } else if (acc._aktL.includes(query)) {
        score += 110;
        matchReason = 'Aktivitas BPH';
      }
      if (acc._tplL.includes(query) || acc._exL.includes(query)) {
        score += 85;
        matchReason = matchReason || 'Contoh Teks BPH';
      }
      if (acc._detailL.includes(query)) {
        score += 50;
        matchReason = matchReason || 'Konteks BPH';
      }
      if (queryTokens.length > 1 && queryTokens.every(tok => tok.length >= 2 && (acc._aktL.includes(tok) || acc._exL.includes(tok) || acc._detailL.includes(tok)))) {
        score += 75;
        matchReason = matchReason || 'Kata Kunci BPH';
      }
      for (let m = 0; m < matchedIntents.length; m++) {
        const intent = matchedIntents[m];
        if ((intent.coa && acc.code === intent.coa) || (intent.activityCode && acc.kodeYYY === intent.activityCode)) {
          score += 55;
          matchReason = matchReason || 'Intent BPH';
        }
      }
    } else {
      // Tab 'all': prioritas tertinggi exact GL Account & exact Kode YYY
      if (queryDigits.length >= 4 && acc.code === queryDigits) {
        score += 240;
        matchReason = 'GL Account Persis';
      } else if (queryDigits.length >= 4 && acc.code.startsWith(queryDigits)) {
        score += 190;
        matchReason = 'Awalan GL Account';
      } else if (queryDigits.length >= 4 && acc.code.includes(queryDigits)) {
        score += 145;
        matchReason = 'Nomor GL Account';
      }

      if (acc._yyyL && acc._yyyL === query) {
        score += 230;
        matchReason = matchReason || `Kode ${acc.kodeYYY}`;
      } else if (acc._idL === query) {
        score += 200;
        matchReason = matchReason || 'ID Pola';
      }

      if (acc._aktL === query) {
        score += 140;
        matchReason = matchReason || 'Aktivitas Persis';
      } else if (acc._aktL.includes(query)) {
        score += 95;
        matchReason = matchReason || 'Aktivitas';
      } else if (queryTokens.length > 1 && queryTokens.every(tok => tok.length >= 2 && (acc._aktL.includes(tok) || acc._nameL.includes(tok) || acc._detailL.includes(tok) || acc._exL.includes(tok)))) {
        score += 80;
        matchReason = matchReason || 'Kata Kunci';
      } else if (queryTokens.some(tok => tok.length > 2 && acc._aktL.includes(tok))) {
        score += 42;
        matchReason = matchReason || 'Aktivitas';
      }

      for (let m = 0; m < matchedIntents.length; m++) {
        const intent = matchedIntents[m];
        const glMatch = intent.coa && acc.code === intent.coa;
        const yyyMatch = intent.activityCode && acc.kodeYYY === intent.activityCode;
        if (glMatch && yyyMatch) {
          score += 80;
          matchReason = matchReason || 'Smart Intent';
        } else if (glMatch || yyyMatch) {
          score += 45;
          matchReason = matchReason || 'Smart Intent';
        }
      }

      if (acc._nameL.includes(query)) {
        score += 58;
        matchReason = matchReason || 'Nama GL';
      }
      if (acc._yyyDescL && acc._yyyDescL.includes(query)) {
        score += 54;
        matchReason = matchReason || `Arti ${acc.kodeYYY}`;
      }
      if (acc._detailL.includes(query)) {
        score += 34;
        matchReason = matchReason || 'Konteks';
      }
      if (acc._exL.includes(query)) {
        score += 30;
        matchReason = matchReason || 'Contoh BPH';
      }
      if (acc._katL.includes(query)) {
        score += 24;
        matchReason = matchReason || 'Kategori BAB';
      }
    }

    if (score > 0) {
      if (acc.skorPopularitas > 0) {
        score += Math.min(16, Math.log10(acc.skorPopularitas + 1) * 6);
      }
      results.push({ ...acc, score, matchReason });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

function renderSearchDiscoveryState(container, statsEl) {
  const recentQueries = loadRecentSearchQueries();
  if (statsEl) {
    const tabHint = searchState.tab === 'gl'
      ? 'Filter GL Account'
      : searchState.tab === 'yyy'
        ? 'Filter Kode YYY'
        : searchState.tab === 'bph'
          ? 'Filter Teks BPH'
          : 'Siap mencari';
    statsEl.textContent = tabHint;
  }

  const recentSection = recentQueries.length > 0 ? `
    <section class="space-y-2">
      <div class="flex items-center justify-between">
        <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">Pencarian Terakhir</h4>
        <button type="button" onclick="clearRecentSearchQueries()" class="text-[11px] font-medium text-slate-400 hover:text-rose-500 transition-colors">Hapus</button>
      </div>
      <div class="flex flex-wrap gap-2">
        ${recentQueries.map(q => {
          const safeQ = escSearchHtml(q).replace(/'/g, "\\'");
          return `
            <button type="button" onclick="selectQuickSearchTag('${safeQ}')" class="ef-btn-press ef-search-chip-recent inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-slate-700 dark:text-[#F1F5F9] hover:border-[#2563EB] transition-colors">
              <i data-lucide="clock" class="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8]"></i>
              <span>${escSearchHtml(q)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  ` : '';

  container.innerHTML = `
    <div class="space-y-4">
      <div class="md:hidden ef-search-surface rounded-xl border px-3 py-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#94A3B8]">
        <i data-lucide="sparkles" class="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] flex-shrink-0"></i>
        <span>Cari berdasarkan <strong>nama biaya</strong>, <strong>11-digit GL</strong>, atau <strong>kode YYY</strong>.</span>
      </div>

      ${recentSection}

      <section class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">Pencarian Populer</h4>
          <span class="text-[10px] font-mono text-slate-400 dark:text-[#94A3B8]">1-Tap Cari</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          ${POPULAR_SEARCH_ITEMS.map(item => `
            <button
              type="button"
              onclick="selectQuickSearchTag('${item.q}')"
              class="ef-btn-press ef-search-card ef-search-pop-card rounded-2xl p-3 text-left flex items-center gap-2.5 group"
            >
              <span class="w-8 h-8 rounded-xl bg-blue-500/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center flex-shrink-0">
                <i data-lucide="${item.icon}" class="w-4 h-4"></i>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xs font-semibold text-slate-800 dark:text-[#F1F5F9] leading-tight break-words">${item.label}</span>
                <span class="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#080E1C] border border-slate-200/80 dark:border-[#28364C] text-[10px] font-mono font-semibold text-slate-500 dark:text-[#94A3B8] leading-none">${item.code}</span>
              </span>
            </button>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container, true);
}

function buildSearchResultCardHtml(item, idx) {
  const isActive = idx === searchState.activeIndex;
  const hasValidYyy = item.kodeYYY.length === 3;
  const taxInfo = typeof classifyTaxStatus === 'function'
    ? classifyTaxStatus(item)
    : { hasExplicitStatus: false, label: '', badgeClass: '' };
  const showTaxBadge = taxInfo.hasExplicitStatus;
  const taxBadgeCls = taxInfo.badgeClass;

  const safeCode = escSearchHtml(item.code).replace(/'/g, "\\'");
  const safeId = escSearchHtml(item.idPola || item.code).replace(/'/g, "\\'");
  const safeName = escSearchHtml(item.aktivitasInti || item.name).replace(/'/g, "\\'");
  const safeYyy = escSearchHtml(item.kodeYYY).replace(/'/g, "\\'");
  const isFav = typeof isFavoriteAccount === 'function' && isFavoriteAccount(item.code);

  return `
    <article
      data-search-idx="${idx}"
      onmouseenter="setSearchHoverIndex(${idx})"
      class="ef-search-card ${isActive ? 'is-active' : ''} rounded-2xl md:rounded-xl p-3.5 md:px-4 md:py-3 space-y-2.5"
    >
      <div class="flex flex-col md:flex-row md:items-start justify-between gap-2.5 md:gap-3">
        <div class="min-w-0 space-y-1.5 flex-1">
          <!-- Row 1: Nama Aktivitas (TANPA TRUNCATION) + Mobile Top-Right Favorite -->
          <div class="flex items-start justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9] leading-snug break-words flex-1">
              ${escSearchHtml(item.aktivitasInti)}
            </h3>
            <button
              type="button"
              onclick="toggleSearchCardFavorite('${safeCode}', '${safeName}', '${item.groupCode}', '${safeYyy}', '${safeId}', this)"
              class="md:hidden ef-btn-press w-8 h-8 -mt-0.5 -mr-0.5 rounded-lg border flex items-center justify-center flex-shrink-0 transition-colors ${isFav ? 'bg-amber-500/12 border-amber-500/35 text-amber-500' : 'bg-slate-100/80 dark:bg-[#080E1C] border-slate-200 dark:border-[#28364C] text-slate-400 dark:text-[#94A3B8]'}"
              title="${isFav ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}"
              aria-label="Favorit"
            >
              <i data-lucide="star" class="w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}"></i>
            </button>
          </div>

          <!-- Row 2: 1-Tap Copy GL Account Chip + Nama GL -->
          <div class="flex items-center flex-wrap gap-x-2 gap-y-1.5 text-xs">
            <button
              type="button"
              onclick="copySearchResultGl('${safeCode}', this)"
              class="ef-copy-pulse ef-search-gl-chip inline-flex items-center gap-1.5 px-2.5 py-1 md:px-0 md:py-0 rounded-lg font-mono text-xs font-bold tracking-tight"
              title="Salin Nomor GL Account"
            >
              <span>${escSearchHtml(item.code)}</span>
              <i data-lucide="copy" class="w-3 h-3 opacity-80 md:hidden"></i>
            </button>
            <span class="hidden md:inline text-slate-300 dark:text-[#28364C]">&bull;</span>
            <span class="text-slate-600 dark:text-[#94A3B8] break-words leading-snug">${escSearchHtml(item.name)}</span>
          </div>

          <!-- Row 3: Badges (Kode YYY, Kategori BAB, Pajak/Audit) -->
          <div class="flex items-center flex-wrap gap-1.5 pt-0.5">
            ${hasValidYyy
              ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-blue-500/12 text-[#2563EB] dark:text-[#60A5FA] border border-blue-500/25" title="${escSearchHtml(item.yyyMeaning || 'Kode Aktivitas Resmi')}">${escSearchHtml(item.kodeYYY)}${item.yyyMeaning ? ` · ${escSearchHtml(item.yyyMeaning.slice(0, 26))}${item.yyyMeaning.length > 26 ? '…' : ''}` : ''}</span>`
              : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500/12 text-amber-600 dark:text-[#FBBF24] border border-amber-500/30">Perlu YYY</span>`}
            <span class="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-[#080E1C] text-slate-600 dark:text-[#94A3B8] border border-slate-200 dark:border-[#28364C]">${escSearchHtml(item.kategoriBab)}</span>
            ${showTaxBadge ? `<span class="px-2 py-0.5 rounded-md text-[10px] border ${taxBadgeCls}" title="${escSearchHtml(taxInfo.note || taxInfo.label)}">${escSearchHtml(taxInfo.label)}</span>` : ''}
          </div>
        </div>

        <!-- Mobile Primary Action Bar (Clean 2-Column 40px Tap Targets) -->
        <div class="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-200/70 dark:border-[#28364C] md:hidden">
          <button
            type="button"
            onclick="openSearchResultDetail('${safeId}', '${safeCode}')"
            class="ef-btn-press ef-search-action-btn px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#080E1C] border border-slate-200 dark:border-[#28364C] text-slate-700 dark:text-[#F1F5F9] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <i data-lucide="info" class="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8]"></i>
            <span>Lihat Detail</span>
          </button>
          <button
            type="button"
            onclick="openSearchResultBph('${safeId}', '${safeCode}')"
            class="ef-btn-press ef-search-action-btn px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
            <span>Buat BPH</span>
          </button>
        </div>

        <!-- Desktop Compact Inline Actions -->
        <div class="hidden md:flex items-center justify-end gap-1.5 flex-shrink-0">
          <button
            type="button"
            onclick="copySearchResultGl('${safeCode}', this)"
            class="ef-copy-pulse ef-btn-press min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#080E1C] border border-slate-200 dark:border-[#28364C] text-slate-700 dark:text-[#F1F5F9] hover:border-[#60A5FA] text-[11px] font-semibold inline-flex items-center gap-1"
            title="Salin Nomor GL Account"
          >
            <i data-lucide="copy" class="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8]"></i>
            <span>Copy GL</span>
          </button>

          <button
            type="button"
            onclick="toggleSearchCardFavorite('${safeCode}', '${safeName}', '${item.groupCode}', '${safeYyy}', '${safeId}', this)"
            class="ef-btn-press min-h-[34px] min-w-[34px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center transition-colors ${isFav ? 'bg-amber-500/12 border-amber-500/35 text-amber-500' : 'bg-slate-100 dark:bg-[#080E1C] border-slate-200 dark:border-[#28364C] text-slate-500 dark:text-[#94A3B8] hover:text-amber-500'}"
            title="${isFav ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}"
            aria-label="Favorit"
          >
            <i data-lucide="star" class="w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}"></i>
          </button>

          <button
            type="button"
            onclick="openSearchResultDetail('${safeId}', '${safeCode}')"
            class="ef-btn-press min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#080E1C] border border-slate-200 dark:border-[#28364C] text-slate-700 dark:text-[#F1F5F9] hover:border-[#60A5FA] text-[11px] font-semibold inline-flex items-center gap-1"
            title="Lihat Detail Referensi"
          >
            <i data-lucide="info" class="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8]"></i>
            <span>Detail</span>
          </button>

          <button
            type="button"
            onclick="openSearchResultBph('${safeId}', '${safeCode}')"
            class="ef-btn-press min-h-[34px] px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
            <span>Buat BPH</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderSearchResultsList(container, statsEl) {
  const total = searchState.results.length;
  const visible = searchState.results.slice(0, searchState.visibleLimit);
  const remaining = Math.max(0, total - visible.length);

  if (statsEl) {
    statsEl.textContent = total > visible.length
      ? `${visible.length} dari ${total} hasil`
      : `${total} hasil`;
  }

  if (total === 0) {
    const safeQ = escSearchHtml(searchState.query).replace(/'/g, "\\'");
    container.innerHTML = `
      <div class="ef-search-surface rounded-2xl border p-6 text-center space-y-3">
        <div class="w-11 h-11 rounded-xl bg-amber-500/12 text-amber-500 dark:text-[#FBBF24] flex items-center justify-center mx-auto">
          <i data-lucide="search-x" class="w-5 h-5"></i>
        </div>
        <div class="space-y-1">
          <h4 class="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">Akun atau Pola Tidak Ditemukan</h4>
          <p class="text-xs text-slate-500 dark:text-[#94A3B8] max-w-sm mx-auto">
            Tidak ada hasil untuk <em>"${escSearchHtml(searchState.query)}"</em> pada filter ini.
          </p>
        </div>
        <div class="flex items-center justify-center gap-2 flex-wrap pt-1">
          ${searchState.tab !== 'all' ? `
            <button type="button" onclick="setSmartSearchTab('all')" class="ef-btn-press px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-xs font-semibold text-slate-700 dark:text-[#F1F5F9]">
              Cari di Semua
            </button>
          ` : ''}
          ${(typeof isUserAdmin === 'function' && isUserAdmin()) ? `
            <button type="button" onclick="closeSearchModal(); openContributeModal('ADD_PATTERN', { aktivitasInti: '${safeQ}' });" class="ef-btn-press px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Tambah Pola Baru</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container, true);
    return;
  }

  const loadMoreHtml = remaining > 0 ? `
    <div class="pt-1 flex justify-center">
      <button type="button" onclick="loadMoreSearchResults()" class="ef-btn-press px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-xs font-semibold text-slate-700 dark:text-[#F1F5F9] hover:border-[#2563EB] transition-colors">
        Muat ${Math.min(SEARCH_PAGE_SIZE, remaining)} hasil lagi (sisa ${remaining})
      </button>
    </div>
  ` : '';

  const mobileCountBar = `
    <div class="md:hidden flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94A3B8] px-0.5">
      <span class="font-medium">Hasil Pencarian</span>
      <span class="font-mono">${total > visible.length ? `${visible.length} dari ${total}` : `${total} hasil`}</span>
    </div>
  `;

  container.innerHTML = `${mobileCountBar}<div class="space-y-2.5 md:space-y-2">${visible.map((item, idx) => buildSearchResultCardHtml(item, idx)).join('')}</div>${loadMoreHtml}`;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container, true);
}

function runSmartSearchNow(rawQuery) {
  const container = document.getElementById('smartSearchResultsContainer');
  const statsEl = document.getElementById('searchResultStats');
  if (!container) return;

  updateSearchFooterStatus();
  searchState.query = String(rawQuery || '');
  searchState.visibleLimit = SEARCH_PAGE_SIZE;
  searchState.activeIndex = 0;

  if (!searchState.query.trim()) {
    searchState.results = [];
    renderSearchDiscoveryState(container, statsEl);
    return;
  }

  searchState.results = scorePatternsForSearch(searchState.query, searchState.tab);
  renderSearchResultsList(container, statsEl);
}

function loadMoreSearchResults() {
  const container = document.getElementById('smartSearchResultsContainer');
  const statsEl = document.getElementById('searchResultStats');
  if (!container) return;
  searchState.visibleLimit += SEARCH_PAGE_SIZE;
  renderSearchResultsList(container, statsEl);
}

function setSearchHoverIndex(idx) {
  if (searchState.activeIndex === idx) return;
  searchState.activeIndex = idx;
  const container = document.getElementById('smartSearchResultsContainer');
  if (!container) return;
  container.querySelectorAll('[data-search-idx]').forEach(card => {
    card.classList.toggle('is-active', Number(card.getAttribute('data-search-idx')) === idx);
  });
}

function selectQuickSearchTag(tag) {
  const input = document.getElementById('smartSearchInput');
  if (input) {
    input.value = tag;
    input.focus();
  }
  toggleSearchClearBtn(tag);
  saveRecentSearchQuery(tag);
  runSmartSearchNow(tag);
}

function openSearchResultBph(idPola, glCode) {
  if (searchState.query.trim()) saveRecentSearchQuery(searchState.query.trim());
  openBphGenerator(idPola || glCode);
}

function openSearchResultDetail(idPola, glCode) {
  if (searchState.query.trim()) saveRecentSearchQuery(searchState.query.trim());
  if (typeof openBookDetailPanel === 'function') {
    openBookDetailPanel(idPola || glCode);
  } else {
    openBphGenerator(idPola || glCode);
  }
}

function copySearchResultGl(code, btnEl) {
  if (searchState.query.trim()) saveRecentSearchQuery(searchState.query.trim());
  copyAccountCode(code);
  if (btnEl) {
    const prevHtml = btnEl.innerHTML;
    btnEl.classList.add('border-emerald-500/50', 'text-emerald-600', 'dark:text-[#34D399]');
    btnEl.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5"></i><span>Tersalin</span>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
    setTimeout(() => {
      btnEl.classList.remove('border-emerald-500/50', 'text-emerald-600', 'dark:text-[#34D399]');
      btnEl.innerHTML = prevHtml;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
    }, 1200);
  }
}

// =========================================================================
// STAGE 2: COMPLIANT BPH GENERATOR (DESKTOP DRAWER / MOBILE BOTTOM SHEET)
// =========================================================================
const bphGenState = {
  account: null,
  typeId: 'V_OUTLET',
  rawSpc: '',
  confirmed: false,
  kodeYYY: '',
  description: '',
  showYyyPicker: false,
  yyyFilter: '',
  opts: {}
};

function openBphGenerator(codeOrId, opts = {}) {
  const modal = document.getElementById('bphGeneratorModal');
  const body = document.getElementById('bphGeneratorBody');
  if (!modal || !body) return;

  const acc = (typeof findCoaAccountByCode === 'function') ? findCoaAccountByCode(codeOrId) : null;
  if (!acc) {
    showToast(`Data ${codeOrId} belum ditemukan di Master GL Reference.`, 'info');
    return;
  }

  const savedCfg = loadConfirmedSpcConfig();
  const typeDef = getSpcTypeDef(savedCfg.typeId);
  const actCode = String(opts.activityCode || acc.kodeYYY || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const initialDesc = String(opts.defaultDesc || acc.aktivitasInti || acc.name || '').replace(/_/g, ' ').trim();

  bphGenState.account = acc;
  bphGenState.typeId = typeDef.id;
  bphGenState.rawSpc = (savedCfg.confirmed && savedCfg.actualCode.length === 5)
    ? savedCfg.actualCode
    : typeDef.pattern;
  bphGenState.confirmed = true;
  bphGenState.kodeYYY = actCode;
  bphGenState.description = initialDesc;
  bphGenState.showYyyPicker = false;
  bphGenState.yyyFilter = '';
  bphGenState.opts = opts || {};

  if (typeof recordRecentAccount === 'function') {
    recordRecentAccount({
      code: acc.code,
      idPola: acc.idPola,
      name: acc.aktivitasInti || acc.name,
      groupCode: acc.groupCode,
      activityCode: actCode
    });
  }

  renderBphGeneratorShell();
  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeBphGenerator() {
  const modal = document.getElementById('bphGeneratorModal');
  if (modal) modal.classList.add('hidden');
  const searchModal = document.getElementById('searchModal');
  if (!searchModal || searchModal.classList.contains('hidden')) {
    document.body.classList.remove('overflow-hidden');
  }
}

function buildBphSlotVisualHtml(evalRes) {
  const spcChars = (evalRes.spcClean || evalRes.typeDef.pattern).padEnd(5, '_').slice(0, 5).split('');
  const yyyChars = (evalRes.yyyClean || '___').padEnd(3, '_').slice(0, 3).split('');

  const spcSlots = spcChars.map((ch, idx) => {
    let cls = '';
    if (ch === '_') {
      cls = 'opacity-45';
    } else if (evalRes.zeroOError && ch === 'O' && idx > 0) {
      cls = 'is-error';
    } else if (!evalRes.spcClean) {
      cls = 'is-placeholder';
    } else if (evalRes.operational.valid || evalRes.spcClean.length === 5) {
      cls = 'is-valid';
    }
    return `<span class="ef-bph-slot ${cls}">${escSearchHtml(ch)}</span>`;
  }).join('');

  const yyySlots = yyyChars.map(ch => {
    const cls = ch === '_' ? 'is-placeholder' : (isOfficialYyyCode(evalRes.yyyClean, bphGenState.account?.kodeYYY) ? 'is-yyy' : 'is-error');
    return `<span class="ef-bph-slot ${cls}">${escSearchHtml(ch)}</span>`;
  }).join('');

  return `
    <div class="flex items-center gap-1 flex-wrap">
      <div class="flex items-center gap-1" aria-label="5 karakter Sub Profit Center">${spcSlots}</div>
      <span class="px-1 font-mono font-bold text-slate-400 dark:text-[#94A3B8]">-</span>
      <div class="flex items-center gap-1" aria-label="3 karakter Kode Aktivitas">${yyySlots}</div>
      <span class="ml-1 text-[10px] font-mono text-slate-400 dark:text-[#94A3B8]">9-char</span>
    </div>
  `;
}

function renderBphGeneratorShell() {
  const body = document.getElementById('bphGeneratorBody');
  const acc = bphGenState.account;
  if (!body || !acc) return;

  const evalRes = evaluateBphDraft({
    typeId: bphGenState.typeId,
    rawSpc: bphGenState.rawSpc,
    confirmed: bphGenState.confirmed,
    kodeYYY: bphGenState.kodeYYY,
    description: bphGenState.description,
    patternYyy: acc.kodeYYY
  });

  const typeDef = evalRes.typeDef;
  const actMeaning = bphGenState.kodeYYY && typeof getActivityCodeDescription === 'function'
    ? getActivityCodeDescription(bphGenState.kodeYYY)
    : '';
  const taxInfo = typeof classifyTaxStatus === 'function'
    ? classifyTaxStatus(acc)
    : { hasExplicitStatus: false, label: '', badgeClass: '' };
  const safeCodeJs = escSearchHtml(acc.code).replace(/'/g, "\\'");
  const safeIdJs = escSearchHtml(acc.idPola || '').replace(/'/g, "\\'");
  const safeNameJs = escSearchHtml(acc.aktivitasInti || acc.name).replace(/'/g, "\\'");
  const isFav = typeof isFavoriteAccount === 'function' && isFavoriteAccount(acc.code);

  const relatedHtml = (acc.relatedPatterns && acc.relatedPatterns.length > 1) ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]">Pola lain pada GL ${escSearchHtml(acc.code)}</p>
      <div class="flex flex-wrap gap-1.5">
        ${acc.relatedPatterns.slice(0, 8).map(p => {
          const isCur = p.idPola === acc.idPola;
          return `
            <button type="button" onclick="openBphGenerator('${escSearchHtml(p.idPola)}')" class="px-2 py-1 rounded-lg text-[10px] font-mono border transition-colors ${isCur ? 'bg-[#2563EB] text-white border-[#2563EB] font-bold' : 'bg-slate-100 dark:bg-[#151F30] text-slate-600 dark:text-[#94A3B8] border-slate-200 dark:border-[#28364C] hover:border-[#60A5FA]'}">
              ${p.kodeYYY ? `[${escSearchHtml(p.kodeYYY)}] ` : ''}${escSearchHtml(p.aktivitasInti).slice(0, 24)}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  body.innerHTML = `
    <!-- Sticky Header -->
    <div class="flex-shrink-0 px-4 pt-3 pb-3 md:px-5 md:pt-4 border-b border-slate-200 dark:border-[#28364C] flex items-start justify-between gap-3">
      <div class="min-w-0 space-y-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-2.5 py-0.5 rounded-lg font-mono font-bold text-xs md:text-sm bg-blue-500/12 text-[#2563EB] dark:text-[#60A5FA] border border-blue-500/25 select-all">${escSearchHtml(acc.code)}</span>
          <span class="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-[#151F30] text-slate-600 dark:text-[#94A3B8] border border-slate-200 dark:border-[#28364C]">${escSearchHtml(acc.kategoriBab)}</span>
          ${taxInfo.hasExplicitStatus ? `<span class="px-2 py-0.5 rounded-md text-[10px] border ${taxInfo.badgeClass}" title="${escSearchHtml(taxInfo.note || taxInfo.label)}">${escSearchHtml(taxInfo.label)}</span>` : ''}
        </div>
        <h3 class="text-sm md:text-base font-bold text-slate-900 dark:text-[#F1F5F9] leading-snug break-words">${escSearchHtml(acc.aktivitasInti || acc.name)}</h3>
        <p class="text-[11px] text-slate-500 dark:text-[#94A3B8]">GL: ${escSearchHtml(acc.name)}</p>
      </div>

      <div class="flex items-center gap-1 flex-shrink-0">
        <button type="button" onclick="copyAccountCode('${safeCodeJs}')" class="ef-btn-press p-2 rounded-lg bg-slate-100 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-slate-600 dark:text-[#94A3B8] hover:text-[#60A5FA]" title="Salin GL Account">
          <i data-lucide="hash" class="w-4 h-4"></i>
        </button>
        <button id="bphGenFavBtn" type="button" onclick="toggleBphGeneratorFavorite('${safeCodeJs}', '${safeNameJs}', '${acc.groupCode}', '${escSearchHtml(bphGenState.kodeYYY)}', '${safeIdJs}')" class="ef-btn-press p-2 rounded-lg border ${isFav ? 'bg-amber-500/12 border-amber-500/35 text-amber-500' : 'bg-slate-100 dark:bg-[#151F30] border-slate-200 dark:border-[#28364C] text-slate-500 dark:text-[#94A3B8]'}" title="Favorit">
          <i data-lucide="star" class="w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}"></i>
        </button>
        <button type="button" onclick="closeBphGenerator()" class="ef-btn-press p-2 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-[#F1F5F9]" aria-label="Tutup BPH Generator">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
    </div>

    <!-- Scrollable Generator Form Body (Keyboard-Safe) -->
    <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 py-3.5 md:px-5 md:py-4 space-y-4 overscroll-contain">

      <!-- 1. Custom Accessible Sub Profit Center Type Selector (NO Native Select) -->
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <label class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">1. Jenis Sub Profit Center (Standar TAB)</label>
          <span class="text-[10px] font-mono text-slate-400 dark:text-[#94A3B8]">5 Karakter</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="radiogroup" aria-label="Pilih jenis Sub Profit Center">
          ${getAllOfficialSpcTypes().map(t => {
            const selected = t.id === bphGenState.typeId;
            return `
              <button
                type="button"
                role="radio"
                aria-checked="${selected ? 'true' : 'false'}"
                onclick="selectBphSpcType('${t.id}')"
                class="ef-spc-card ${selected ? 'is-selected' : ''} rounded-xl px-2.5 py-2 text-left flex flex-col gap-0.5 min-h-[48px]"
              >
                <span class="text-[11px] font-semibold leading-tight">${t.label}</span>
                <span class="font-mono text-[11px] font-bold ${selected ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-slate-500 dark:text-[#94A3B8]'}">${t.pattern}</span>
              </button>
            `;
          }).join('')}
        </div>
        <p id="bphSpcTypeNote" class="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-snug">${escSearchHtml(typeDef.note)}</p>
      </div>

      <!-- 2. Input Kode Aktual Sub Profit Center (5-Char) -->
      <div class="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C]">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <label for="bphGenSpcInput" class="text-[11px] font-semibold text-slate-700 dark:text-[#F1F5F9]">
            ${typeDef.isPattern ? `Kode Aktual 5-Char (${typeDef.label})` : `Kode Sub Profit Center (${typeDef.label})`}
          </label>
          <span class="text-[10px] font-mono text-amber-600 dark:text-[#FBBF24]">Gunakan angka nol (0), bukan huruf O</span>
        </div>

        <div class="flex items-center gap-2">
          <input
            id="bphGenSpcInput"
            type="text"
            maxlength="5"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            value="${escSearchHtml(bphGenState.rawSpc)}"
            placeholder="${escSearchHtml(typeDef.pattern)}"
            oninput="handleBphGenSpcInput(this.value)"
            class="w-32 px-3 py-2 rounded-lg bg-white dark:bg-[#080E1C] border border-slate-300 dark:border-[#28364C] focus:border-[#2563EB] font-mono text-sm font-bold uppercase tracking-widest text-center text-slate-900 dark:text-[#F1F5F9] focus:outline-none"
          >
          <button
            type="button"
            id="bphGenSaveUnitBtn"
            onclick="saveCurrentBphSpcAsUserUnit()"
            class="ef-btn-press px-3 py-2 rounded-lg bg-slate-200/80 dark:bg-[#080E1C] border border-slate-300 dark:border-[#28364C] text-[11px] font-semibold text-slate-700 dark:text-[#F1F5F9] hover:border-[#2563EB] transition-colors whitespace-nowrap"
          >
            Simpan Kode Unit
          </button>
        </div>

        <div id="bphGenSpcConfirmRow" class="${evalRes.isConcreteOfficial ? 'hidden' : 'pt-1'}">
          <label class="inline-flex items-start gap-2 cursor-pointer select-none">
            <input
              id="bphGenConfirmCheck"
              type="checkbox"
              ${bphGenState.confirmed ? 'checked' : ''}
              onchange="toggleBphSpcConfirmed(this.checked)"
              class="mt-0.5 rounded border-slate-300 dark:border-[#28364C] text-[#2563EB] focus:ring-[#2563EB]"
            >
            <span class="text-[11px] text-slate-600 dark:text-[#94A3B8] leading-snug">
              Saya konfirmasi kode custom 5-karakter ini sesuai master resmi unit saya.
            </span>
          </label>
        </div>
        <p id="bphGenPrefixWarn" class="${evalRes.prefixMismatchWarning ? '' : 'hidden'} text-[11px] text-amber-600 dark:text-[#FBBF24] leading-snug">${escSearchHtml(evalRes.prefixMismatchWarning)}</p>
      </div>

      <!-- 3. Kode Aktivitas (YYY Resmi) & Deskripsi Aktivitas -->
      <div class="space-y-3">
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] space-y-2">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[11px] font-semibold text-slate-700 dark:text-[#F1F5F9]">2. Kode Aktivitas Resmi (YYY)</span>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="toggleBphYyyPicker()" class="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline">
                ${bphGenState.showYyyPicker ? 'Tutup Daftar YYY' : 'Pilih dari Referensi'}
              </button>
              ${(!acc.kodeYYY && acc.idPola && typeof isUserAdmin === 'function' && isUserAdmin()) ? `
                <button type="button" onclick="closeBphGenerator(); openEditPatternModal('${safeIdJs}')" class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-[#FBBF24] border border-amber-500/30 text-[10px] font-semibold">
                  Lengkapi di Master
                </button>
              ` : ''}
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <span id="bphGenYyyBadge" class="px-3 py-1.5 rounded-lg font-mono text-sm font-bold border ${bphGenState.kodeYYY.length === 3 ? 'bg-blue-500/12 text-[#2563EB] dark:text-[#60A5FA] border-blue-500/30' : 'bg-amber-500/12 text-amber-600 dark:text-[#FBBF24] border-amber-500/30'}">
              ${escSearchHtml(bphGenState.kodeYYY || '---')}
            </span>
            <span id="bphGenYyyMeaning" class="text-xs text-slate-600 dark:text-[#94A3B8] leading-snug min-w-0 flex-1">
              ${escSearchHtml(actMeaning || (bphGenState.kodeYYY ? 'Kode aktivitas sesuai Master GL Reference' : 'Belum ada kode YYY resmi — pilih dari Referensi Kode Aktivitas'))}
            </span>
          </div>

          <div id="bphGenYyyPickerWrap" class="${bphGenState.showYyyPicker ? '' : 'hidden'} pt-2 border-t border-slate-200 dark:border-[#28364C] space-y-2">
            <input
              id="bphGenYyySearch"
              type="text"
              placeholder="Filter kode YYY resmi (cth: CAF, CUC, MET, SHP)..."
              value="${escSearchHtml(bphGenState.yyyFilter)}"
              oninput="filterBphYyyList(this.value)"
              class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#080E1C] border border-slate-300 dark:border-[#28364C] text-xs text-slate-900 dark:text-[#F1F5F9] focus:outline-none focus:border-[#2563EB]"
            >
            <div id="bphGenYyyList" class="max-h-36 overflow-y-auto custom-scrollbar space-y-1">
              ${renderBphYyyPickerOptionsHtml(bphGenState.yyyFilter)}
            </div>
          </div>
        </div>

        <div class="space-y-2">
          <label for="bphGenDescInput" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">3. Deskripsi Aktivitas</label>
          <input
            id="bphGenDescInput"
            type="text"
            value="${escSearchHtml(bphGenState.description)}"
            oninput="handleBphGenDescInput(this.value)"
            placeholder="Cth: Konsumsi meeting evaluasi cabang Mar"
            class="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#0E1728] border border-slate-300 dark:border-[#334766] focus:border-[#2563EB] text-sm text-slate-900 dark:text-[#F1F5F9] focus:outline-none"
          >
          ${(acc.example || acc.templateBPH) ? `
            <div class="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-1.5">
              ${acc.example ? `
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <span class="block text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-[#60A5FA]">Contoh BPH Riil (Database)</span>
                    <p class="font-mono text-[11px] text-slate-800 dark:text-[#F1F5F9] break-words select-all mt-0.5 leading-snug">${escSearchHtml(acc.example)}</p>
                  </div>
                  <button
                    type="button"
                    onclick="applyBphExampleDescription()"
                    class="ef-btn-press px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-semibold whitespace-nowrap flex-shrink-0"
                    title="Isi deskripsi dari contoh BPH riil"
                  >
                    Pakai Contoh
                  </button>
                </div>
              ` : ''}
              ${(acc.templateBPH && acc.templateBPH !== acc.example) ? `
                <div class="${acc.example ? 'pt-1.5 border-t border-blue-500/15' : ''}">
                  <span class="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">Standar Pola BPH</span>
                  <p class="font-mono text-[11px] text-slate-600 dark:text-[#94A3B8] break-words select-all mt-0.5">${escSearchHtml(acc.templateBPH)}</p>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </div>

      <!-- 4. Live Preview + Visual 9-Char Breakdown + Separated Validations -->
      <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#080E1C] border border-slate-200 dark:border-[#28364C] space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">Pratinjau Standar Text BPH</span>
          <span class="text-[10px] font-mono text-slate-400 dark:text-[#94A3B8]">XXXXX-YYY Deskripsi</span>
        </div>

        <!-- Slot Breakdown -->
        <div id="bphGenSlotVisual">${buildBphSlotVisualHtml(evalRes)}</div>

        <!-- Live Formatted Preview Box -->
        <div id="bphGenPreviewBox" class="px-3 py-2.5 rounded-xl bg-white dark:bg-[#111A2B] border font-mono text-xs md:text-sm font-bold break-words select-all ${evalRes.canCopyOperational ? 'border-emerald-500/40 text-emerald-700 dark:text-[#34D399]' : 'border-amber-500/40 text-slate-800 dark:text-[#F1F5F9]'}">
          ${escSearchHtml(evalRes.formattedText)}
        </div>

        <!-- Two Explicitly Separated Validation Rows -->
        <div id="bphGenValidationPanel" class="space-y-1.5 text-[11px]">
          ${buildBphValidationRowsHtml(evalRes)}
        </div>
      </div>

      <!-- 5. Konteks Akun & Contoh Standar Resmi (Collapsible Ringkas) -->
      ${acc.detail ? `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-xs space-y-1">
          <span class="font-semibold text-[11px] text-slate-700 dark:text-[#F1F5F9]">Konteks & Cakupan Akun</span>
          <p class="text-slate-600 dark:text-[#94A3B8] leading-relaxed">${escSearchHtml(acc.detail)}</p>
        </div>
      ` : ''}

      ${relatedHtml}

      <details class="rounded-xl bg-slate-50 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] px-3 py-2 text-xs">
        <summary class="cursor-pointer font-semibold text-[11px] text-slate-600 dark:text-[#94A3B8] select-none">
          Contoh Referensi Resmi (TAB - Budget / ADH Meeting 2024)
        </summary>
        <ul class="mt-2 space-y-1 font-mono text-[11px] text-slate-700 dark:text-[#F1F5F9]">
          ${OFFICIAL_BPH_EXAMPLES.map(ex => `
            <li class="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/50 dark:border-[#28364C]/60 last:border-0">
              <span class="break-all">${escSearchHtml(ex.text)}</span>
              <span class="text-[10px] font-sans text-slate-400 dark:text-[#94A3B8] flex-shrink-0">${escSearchHtml(ex.note)}</span>
            </li>
          `).join('')}
        </ul>
      </details>
    </div>

    <!-- Sticky Operational Copy Footer -->
    <div class="flex-shrink-0 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5 md:py-3.5 border-t border-slate-200 dark:border-[#28364C] bg-white dark:bg-[#111A2B] space-y-2">
      <p id="bphGenCopyGuardNote" class="${evalRes.canCopyOperational ? 'hidden' : ''} text-[11px] text-amber-600 dark:text-[#FBBF24] leading-snug">
        ${escSearchHtml(evalRes.operational.message)}
      </p>
      <div class="flex items-center gap-2">
        <button
          id="bphGenCopyBtn"
          type="button"
          ${evalRes.canCopyOperational ? '' : 'disabled'}
          onclick="copyGeneratedBphText(this)"
          class="ef-copy-pulse ef-btn-press flex-1 min-h-[42px] px-4 py-2.5 rounded-xl font-semibold text-xs md:text-sm inline-flex items-center justify-center gap-2 transition-all ${evalRes.canCopyOperational ? 'bg-[#2563EB] hover:bg-blue-500 text-white shadow-md shadow-blue-600/20' : 'bg-slate-200 dark:bg-[#151F30] text-slate-400 dark:text-[#94A3B8] border border-slate-300 dark:border-[#28364C] cursor-not-allowed'}"
        >
          <i data-lucide="${evalRes.canCopyOperational ? 'copy' : 'lock'}" class="w-4 h-4"></i>
          <span>${evalRes.canCopyOperational ? 'Salin Text BPH' : 'Lengkapi Kode Aktual untuk Menyalin'}</span>
        </button>

        <button
          type="button"
          onclick="createNoteFromBphGenerator()"
          class="ef-btn-press min-h-[42px] px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-[#151F30] border border-slate-200 dark:border-[#28364C] text-slate-700 dark:text-[#F1F5F9] hover:border-[#60A5FA] text-xs font-semibold inline-flex items-center gap-1.5 flex-shrink-0"
          title="Simpan ke Notes"
        >
          <i data-lucide="notebook-pen" class="w-4 h-4"></i>
          <span class="hidden sm:inline">Notes</span>
        </button>
      </div>
    </div>
  `;

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(body, true);
}

function buildBphValidationRowsHtml(evalRes) {
  const structIcon = evalRes.structure.valid ? 'check-circle-2' : 'alert-circle';
  const structTone = evalRes.structure.valid
    ? 'text-emerald-600 dark:text-[#34D399]'
    : 'text-amber-600 dark:text-[#FBBF24]';

  const opIcon = evalRes.operational.valid
    ? 'shield-check'
    : (evalRes.operational.status === 'zero_o_error' ? 'x-circle' : 'shield-alert');
  const opTone = evalRes.operational.valid
    ? 'text-emerald-600 dark:text-[#34D399]'
    : (evalRes.operational.status === 'zero_o_error' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-[#FBBF24]');

  return `
    <div class="flex items-start gap-2">
      <i data-lucide="${structIcon}" class="w-3.5 h-3.5 ${structTone} flex-shrink-0 mt-0.5"></i>
      <div class="min-w-0">
        <span class="font-semibold ${structTone}">Struktur 9-Char:</span>
        <span class="text-slate-600 dark:text-[#94A3B8]">${escSearchHtml(evalRes.structure.message)}</span>
      </div>
    </div>
    <div class="flex items-start gap-2">
      <i data-lucide="${opIcon}" class="w-3.5 h-3.5 ${opTone} flex-shrink-0 mt-0.5"></i>
      <div class="min-w-0">
        <span class="font-semibold ${opTone}">Validasi Operasional:</span>
        <span class="text-slate-600 dark:text-[#94A3B8]">${escSearchHtml(evalRes.operational.message)}</span>
      </div>
    </div>
  `;
}

function renderBphYyyPickerOptionsHtml(filterText = '') {
  const q = String(filterText || '').trim().toLowerCase();
  const list = Array.isArray(window.appState?.activityCodes) ? window.appState.activityCodes : [];
  const filtered = q
    ? list.filter(item => String(item.kodeYYY || '').toLowerCase().includes(q) || String(item.keteranganAktivitas || '').toLowerCase().includes(q))
    : list;

  if (!filtered.length) {
    return `<p class="text-[11px] text-slate-400 py-2 text-center">Tidak ada kode YYY resmi yang cocok.</p>`;
  }

  return filtered.slice(0, 40).map(item => {
    const code = String(item.kodeYYY || '').toUpperCase();
    const desc = String(item.keteranganAktivitas || '');
    const selected = code === bphGenState.kodeYYY;
    return `
      <button type="button" onclick="pickOfficialBphYyy('${escSearchHtml(code)}')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors ${selected ? 'bg-[#2563EB] text-white font-semibold' : 'hover:bg-slate-200/70 dark:hover:bg-[#080E1C] text-slate-700 dark:text-[#F1F5F9]'}">
        <span class="font-mono font-bold w-10 flex-shrink-0">${escSearchHtml(code)}</span>
        <span class="truncate">${escSearchHtml(desc)}</span>
      </button>
    `;
  }).join('');
}

function updateBphGeneratorLiveUi() {
  const acc = bphGenState.account;
  if (!acc) return;

  const evalRes = evaluateBphDraft({
    typeId: bphGenState.typeId,
    rawSpc: bphGenState.rawSpc,
    confirmed: bphGenState.confirmed,
    kodeYYY: bphGenState.kodeYYY,
    description: bphGenState.description,
    patternYyy: acc.kodeYYY
  });

  const slotEl = document.getElementById('bphGenSlotVisual');
  if (slotEl) slotEl.innerHTML = buildBphSlotVisualHtml(evalRes);

  const previewEl = document.getElementById('bphGenPreviewBox');
  if (previewEl) {
    previewEl.textContent = evalRes.formattedText;
    previewEl.className = `px-3 py-2.5 rounded-xl bg-white dark:bg-[#111A2B] border font-mono text-xs md:text-sm font-bold break-words select-all ${evalRes.canCopyOperational ? 'border-emerald-500/40 text-emerald-700 dark:text-[#34D399]' : 'border-amber-500/40 text-slate-800 dark:text-[#F1F5F9]'}`;
  }

  const valPanel = document.getElementById('bphGenValidationPanel');
  if (valPanel) {
    valPanel.innerHTML = buildBphValidationRowsHtml(evalRes);
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(valPanel, true);
  }

  const warnEl = document.getElementById('bphGenPrefixWarn');
  if (warnEl) {
    warnEl.textContent = evalRes.prefixMismatchWarning;
    warnEl.classList.toggle('hidden', !evalRes.prefixMismatchWarning);
  }

  const confirmRow = document.getElementById('bphGenSpcConfirmRow');
  if (confirmRow) {
    confirmRow.classList.toggle('hidden', evalRes.isConcreteOfficial);
  }

  const guardNote = document.getElementById('bphGenCopyGuardNote');
  if (guardNote) {
    guardNote.textContent = evalRes.operational.message;
    guardNote.classList.toggle('hidden', evalRes.canCopyOperational);
  }

  const copyBtn = document.getElementById('bphGenCopyBtn');
  if (copyBtn) {
    copyBtn.disabled = !evalRes.canCopyOperational;
    copyBtn.className = `ef-copy-pulse ef-btn-press flex-1 min-h-[42px] px-4 py-2.5 rounded-xl font-semibold text-xs md:text-sm inline-flex items-center justify-center gap-2 transition-all ${evalRes.canCopyOperational ? 'bg-[#2563EB] hover:bg-blue-500 text-white shadow-md shadow-blue-600/20' : 'bg-slate-200 dark:bg-[#151F30] text-slate-400 dark:text-[#94A3B8] border border-slate-300 dark:border-[#28364C] cursor-not-allowed'}`;
    copyBtn.innerHTML = `<i data-lucide="${evalRes.canCopyOperational ? 'copy' : 'lock'}" class="w-4 h-4"></i><span>${evalRes.canCopyOperational ? 'Salin Text BPH' : 'Lengkapi Kode Aktual untuk Menyalin'}</span>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(copyBtn, true);
  }
}

function selectBphSpcType(typeId) {
  const typeDef = getSpcTypeDef(typeId);
  const savedCfg = loadConfirmedSpcConfig();
  bphGenState.typeId = typeDef.id;

  if (savedCfg.confirmed && savedCfg.typeId === typeDef.id && savedCfg.actualCode.length === 5) {
    bphGenState.rawSpc = savedCfg.actualCode;
  } else {
    bphGenState.rawSpc = typeDef.pattern;
  }
  bphGenState.confirmed = true;

  renderBphGeneratorShell();
}

function handleBphGenSpcInput(val) {
  const clean = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const inp = document.getElementById('bphGenSpcInput');
  if (inp && inp.value !== clean) inp.value = clean;

  bphGenState.rawSpc = clean;
  const savedCfg = loadConfirmedSpcConfig();
  const isOfficial = getAllOfficialSpcTypes().some(t => t.pattern === clean);

  if (isOfficial || (savedCfg.confirmed && clean === savedCfg.actualCode)) {
    bphGenState.confirmed = true;
  } else {
    bphGenState.confirmed = false;
    const chk = document.getElementById('bphGenConfirmCheck');
    if (chk) chk.checked = false;
  }

  updateBphGeneratorLiveUi();
}

function toggleBphSpcConfirmed(checked) {
  bphGenState.confirmed = Boolean(checked);
  updateBphGeneratorLiveUi();
}

function saveCurrentBphSpcAsUserUnit() {
  const typeDef = getSpcTypeDef(bphGenState.typeId);
  const code = bphGenState.rawSpc;

  if (hasZeroLetterOAmbiguity(code, typeDef.id)) {
    showToast('Terdeteksi huruf "O" — gunakan angka nol ("0") sebelum menyimpan.', 'error');
    return;
  }
  if (code.length !== 5) {
    showToast('Kode Sub Profit Center wajib tepat 5 karakter (cth: V000X, V001X, SP22X, DMS01).', 'error');
    document.getElementById('bphGenSpcInput')?.focus();
    return;
  }

  saveConfirmedSpcConfig({ typeId: typeDef.id, actualCode: code, confirmed: true });
  bphGenState.confirmed = true;
  const chk = document.getElementById('bphGenConfirmCheck');
  if (chk) chk.checked = true;
  updateBphGeneratorLiveUi();
  showToast(`Kode unit "${code}" disimpan sebagai default di perangkat ini.`, 'success');
}

function handleBphGenDescInput(val) {
  bphGenState.description = String(val || '').replace(/_/g, ' ');
  updateBphGeneratorLiveUi();
}

function applyBphExampleDescription() {
  const acc = bphGenState.account;
  const rawEx = String(acc?.example || '').trim();
  if (!rawEx) return;
  // Lepaskan awalan XXXXX-YYY jika ada agar masuk murni ke kolom Deskripsi Aktivitas
  const stripped = rawEx.replace(/^[A-Z0-9]{5}-[A-Z0-9]{3}\s+/i, '').trim() || rawEx;
  bphGenState.description = stripped;
  const inp = document.getElementById('bphGenDescInput');
  if (inp) {
    inp.value = stripped;
    inp.focus();
  }
  updateBphGeneratorLiveUi();
  showToast('Deskripsi diisi dari Contoh BPH Riil — sesuaikan detail lokasi/bulan Anda.', 'info');
}

function toggleBphYyyPicker() {
  bphGenState.showYyyPicker = !bphGenState.showYyyPicker;
  const wrap = document.getElementById('bphGenYyyPickerWrap');
  if (wrap) wrap.classList.toggle('hidden', !bphGenState.showYyyPicker);
  renderBphGeneratorShell();
  if (bphGenState.showYyyPicker) {
    document.getElementById('bphGenYyySearch')?.focus();
  }
}

function filterBphYyyList(val) {
  bphGenState.yyyFilter = String(val || '');
  const listEl = document.getElementById('bphGenYyyList');
  if (listEl) listEl.innerHTML = renderBphYyyPickerOptionsHtml(bphGenState.yyyFilter);
}

function pickOfficialBphYyy(code) {
  bphGenState.kodeYYY = String(code || '').toUpperCase().slice(0, 3);
  bphGenState.showYyyPicker = false;
  bphGenState.yyyFilter = '';
  renderBphGeneratorShell();
}

function copyGeneratedBphText(btnEl) {
  const acc = bphGenState.account;
  if (!acc) return;

  const evalRes = evaluateBphDraft({
    typeId: bphGenState.typeId,
    rawSpc: bphGenState.rawSpc,
    confirmed: bphGenState.confirmed,
    kodeYYY: bphGenState.kodeYYY,
    description: bphGenState.description,
    patternYyy: acc.kodeYYY
  });

  if (!evalRes.canCopyOperational) {
    showToast(evalRes.operational.message, 'error');
    return;
  }

  const text = evalRes.formattedText;
  const onCopied = () => {
    showToast(`Text BPH "${text}" berhasil disalin!`, 'success');
    if (btnEl) {
      const origHtml = btnEl.innerHTML;
      btnEl.classList.remove('bg-[#2563EB]', 'hover:bg-blue-500');
      btnEl.classList.add('bg-emerald-600');
      btnEl.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i><span>Text BPH Tersalin</span>`;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      setTimeout(() => {
        btnEl.classList.remove('bg-emerald-600');
        btnEl.classList.add('bg-[#2563EB]', 'hover:bg-blue-500');
        btnEl.innerHTML = origHtml;
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      }, 1300);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onCopied).catch(() => {
      fallbackCopy(text);
      onCopied();
    });
  } else {
    fallbackCopy(text);
    onCopied();
  }
}

function createNoteFromBphGenerator() {
  const acc = bphGenState.account;
  if (!acc) return;
  const evalRes = evaluateBphDraft({
    typeId: bphGenState.typeId,
    rawSpc: bphGenState.rawSpc,
    confirmed: bphGenState.confirmed,
    kodeYYY: bphGenState.kodeYYY,
    description: bphGenState.description,
    patternYyy: acc.kodeYYY
  });

  closeBphGenerator();
  closeSearchModal();
  if (typeof openNoteModal === 'function') {
    openNoteModal(null, {
      title: `BPH ${acc.code} — ${acc.aktivitasInti || acc.name}`,
      bphText: evalRes.formattedText,
      content: evalRes.canCopyOperational ? '' : 'Lengkapi kode Sub Profit Center aktual & lokasi/bulan sesuai unit Anda.',
      tag: 'BPH & COA',
      coaCode: acc.code
    });
  }
}

function toggleBphGeneratorFavorite(code, name, groupCode, activityCode, idPola) {
  if (typeof toggleFavoriteAccount !== 'function') return;
  const nowFav = toggleFavoriteAccount(code, { idPola, name, groupCode, activityCode });
  const btn = document.getElementById('bphGenFavBtn');
  if (btn) {
    btn.className = `ef-btn-press p-2 rounded-lg border ${nowFav ? 'bg-amber-500/12 border-amber-500/35 text-amber-500' : 'bg-slate-100 dark:bg-[#151F30] border-slate-200 dark:border-[#28364C] text-slate-500 dark:text-[#94A3B8]'}`;
    btn.innerHTML = `<i data-lucide="star" class="w-4 h-4 ${nowFav ? 'fill-amber-400 text-amber-400' : ''}"></i>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btn, true);
  }
}

// =========================================================================
// SETTING VIEW: COMPLIANT SPC PREFERENCE UI (ZERO ASSUMED BRANCHES)
// =========================================================================
let settingSpcDraft = loadConfirmedSpcConfig();

function syncSettingSpcUi() {
  settingSpcDraft = loadConfirmedSpcConfig();
  renderSettingSpcUi();
}

function renderSettingSpcUi() {
  const grid = document.getElementById('settingSpcTypeGrid');
  const inp = document.getElementById('settingSpcCodeInput');
  const pill = document.getElementById('settingSpcStatusPill');
  const hint = document.getElementById('settingSpcHint');
  if (!grid || !inp) return;

  const saved = loadConfirmedSpcConfig();
  const typeDef = getSpcTypeDef(settingSpcDraft.typeId);

  grid.innerHTML = getAllOfficialSpcTypes().map(t => {
    const sel = t.id === settingSpcDraft.typeId;
    return `
      <button
        type="button"
        role="radio"
        aria-checked="${sel ? 'true' : 'false'}"
        onclick="selectSettingSpcType('${t.id}')"
        class="ef-spc-card ${sel ? 'is-selected' : ''} rounded-xl px-2.5 py-2 text-left flex flex-col gap-0.5"
      >
        <span class="text-[11px] font-semibold leading-tight">${t.label}</span>
        <span class="font-mono text-[10px] font-bold ${sel ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-slate-500 dark:text-[#94A3B8]'}">${t.pattern}</span>
      </button>
    `;
  }).join('');

  inp.value = settingSpcDraft.actualCode || '';
  inp.placeholder = typeDef.pattern;

  if (pill) {
    if (saved.confirmed && saved.actualCode) {
      pill.textContent = `Terkonfirmasi: ${saved.actualCode}`;
      pill.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/12 text-emerald-600 dark:text-[#34D399] border border-emerald-500/25 self-start sm:self-auto whitespace-nowrap';
    } else {
      pill.textContent = 'Belum Dikonfirmasi';
      pill.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-amber-500/12 text-amber-600 dark:text-[#FBBF24] border border-amber-500/25 self-start sm:self-auto whitespace-nowrap';
    }
  }

  if (hint) {
    hint.textContent = typeDef.note;
  }
}

function selectSettingSpcType(typeId) {
  const typeDef = getSpcTypeDef(typeId);
  settingSpcDraft.typeId = typeDef.id;
  const saved = loadConfirmedSpcConfig();
  settingSpcDraft.actualCode = (saved.confirmed && saved.typeId === typeDef.id && saved.actualCode.length === 5)
    ? saved.actualCode
    : typeDef.pattern;
  renderSettingSpcUi();
}

function handleSettingSpcInput(val) {
  const clean = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const inp = document.getElementById('settingSpcCodeInput');
  if (inp && inp.value !== clean) inp.value = clean;
  settingSpcDraft.actualCode = clean;
}

function saveSettingConfirmedSpc() {
  const code = String(settingSpcDraft.actualCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (hasZeroLetterOAmbiguity(code, settingSpcDraft.typeId)) {
    showToast('Terdeteksi huruf "O" — gunakan angka nol ("0") untuk kode Sub Profit Center.', 'error');
    return;
  }
  if (code.length !== 5) {
    showToast('Kode Sub Profit Center wajib tepat 5 karakter (cth: V000X, V001X, SP22X, DMS01).', 'error');
    document.getElementById('settingSpcCodeInput')?.focus();
    return;
  }
  saveConfirmedSpcConfig({ typeId: settingSpcDraft.typeId, actualCode: code, confirmed: true });
  showToast(`Kode unit "${code}" berhasil dikonfirmasi & disimpan.`, 'success');
}

function clearSettingConfirmedSpc() {
  clearConfirmedSpcConfig();
  showToast('Kode Sub Profit Center tersimpan telah direset.', 'info');
}

// =========================================================================
// SHARED UTILITIES & COMPATIBILITY EXPORTS
// =========================================================================
function copyAccountCode(code) {
  if (typeof recordRecentAccount === 'function' && typeof findCoaAccountByCode === 'function') {
    const resolved = findCoaAccountByCode(code);
    if (resolved) recordRecentAccount({ code: resolved.code, idPola: resolved.idPola, name: resolved.aktivitasInti || resolved.name, groupCode: resolved.groupCode });
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      showToast(`GL Account ${code} disalin ke clipboard!`, 'success');
    }).catch(() => {
      fallbackCopy(code);
      showToast(`GL Account ${code} disalin!`, 'success');
    });
  } else {
    fallbackCopy(code);
    showToast(`GL Account ${code} disalin!`, 'success');
  }
}

function jumpToCoaDictionary(code) {
  closeBphGenerator();
  closeSearchModal();
  switchView('coa');
  const coaFilter = document.getElementById('coaFilterInput');
  if (coaFilter) {
    coaFilter.value = code;
    if (typeof handleCoaSearchInput === 'function') handleCoaSearchInput(code);
  }
  showToast(`Membuka Book untuk GL ${code}`, 'info');
}

function toggleSearchCardFavorite(code, name, groupCode, activityCode, idPola, btnEl) {
  if (typeof toggleFavoriteAccount !== 'function') return;
  const nowFav = toggleFavoriteAccount(code, { idPola, name, groupCode, activityCode });
  if (btnEl) {
    btnEl.className = `ef-btn-press min-h-[34px] min-w-[34px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center transition-colors ${nowFav ? 'bg-amber-500/12 border-amber-500/35 text-amber-500' : 'bg-slate-100 dark:bg-[#080E1C] border-slate-200 dark:border-[#28364C] text-slate-500 dark:text-[#94A3B8] hover:text-amber-500'}`;
    btnEl.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${nowFav ? 'fill-amber-400 text-amber-400' : ''}"></i>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
  }
}

function fallbackCopy(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.top = '-9999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try { document.execCommand('copy'); } catch (err) {}
  document.body.removeChild(textArea);
}

// Global exports
window.OFFICIAL_SPC_TYPES = OFFICIAL_SPC_TYPES;
window.getAllOfficialSpcTypes = getAllOfficialSpcTypes;
window.addCustomSpcType = addCustomSpcType;
window.removeCustomSpcType = removeCustomSpcType;
window.applySyncedCustomSpcTypes = applySyncedCustomSpcTypes;
window.OFFICIAL_BPH_EXAMPLES = OFFICIAL_BPH_EXAMPLES;
window.evaluateBphDraft = evaluateBphDraft;
window.loadConfirmedSpcConfig = loadConfirmedSpcConfig;
window.saveConfirmedSpcConfig = saveConfirmedSpcConfig;
window.clearConfirmedSpcConfig = clearConfirmedSpcConfig;
window.getSavedSubProfitCenter = getSavedSubProfitCenter;

window.openSearchModal = openSearchModal;
window.closeSearchModal = closeSearchModal;
window.updateSearchFooterStatus = updateSearchFooterStatus;
window.handleSmartSearch = handleSmartSearch;
window.handleSmartSearchKeydown = handleSmartSearchKeydown;
window.clearSmartSearchInput = clearSmartSearchInput;
window.setSmartSearchTab = setSmartSearchTab;
window.selectQuickSearchTag = selectQuickSearchTag;
window.clearRecentSearchQueries = clearRecentSearchQueries;
window.loadMoreSearchResults = loadMoreSearchResults;
window.setSearchHoverIndex = setSearchHoverIndex;
window.openSearchResultBph = openSearchResultBph;
window.openSearchResultDetail = openSearchResultDetail;
window.copySearchResultGl = copySearchResultGl;
window.toggleSearchCardFavorite = toggleSearchCardFavorite;
window.getAllLeafAccounts = getAllLeafAccounts;
window.copyAccountCode = copyAccountCode;
window.jumpToCoaDictionary = jumpToCoaDictionary;
window.fallbackCopy = fallbackCopy;

window.openBphGenerator = openBphGenerator;
window.closeBphGenerator = closeBphGenerator;
window.selectBphSpcType = selectBphSpcType;
window.handleBphGenSpcInput = handleBphGenSpcInput;
window.toggleBphSpcConfirmed = toggleBphSpcConfirmed;
window.saveCurrentBphSpcAsUserUnit = saveCurrentBphSpcAsUserUnit;
window.handleBphGenDescInput = handleBphGenDescInput;
window.applyBphExampleDescription = applyBphExampleDescription;
window.toggleBphYyyPicker = toggleBphYyyPicker;
window.filterBphYyyList = filterBphYyyList;
window.pickOfficialBphYyy = pickOfficialBphYyy;
window.copyGeneratedBphText = copyGeneratedBphText;
window.createNoteFromBphGenerator = createNoteFromBphGenerator;
window.toggleBphGeneratorFavorite = toggleBphGeneratorFavorite;

window.syncSettingSpcUi = syncSettingSpcUi;
window.selectSettingSpcType = selectSettingSpcType;
window.handleSettingSpcInput = handleSettingSpcInput;
window.saveSettingConfirmedSpc = saveSettingConfirmedSpc;
window.clearSettingConfirmedSpc = clearSettingConfirmedSpc;
