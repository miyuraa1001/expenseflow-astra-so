/**
 * js/modules/utils.js
 * Formatting, Theme & Appearance Controller (Midnight Dark / Lavender Cloud / System),
 * Display Density, Motion & Performance Modes, Lucide Icon Helper, and Toasts
 */

function formatNumber(num) {
  return new Intl.NumberFormat('id-ID').format(num || 0);
}

function toLucidePascal(name) {
  return String(name || '')
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

let _lucideRafId = null;
const _lucidePendingRoots = new Set();

function hydrateLucideWithin(rootEl) {
  if (!window.lucide) return;
  const target = (rootEl && rootEl.querySelectorAll) ? rootEl : document;
  const nodes = target.querySelectorAll('i[data-lucide], span[data-lucide]');
  if (!nodes.length) return;

  if (window.lucide.icons && typeof window.lucide.createElement === 'function') {
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const rawName = el.getAttribute('data-lucide');
      if (!rawName) continue;
      const iconDef = window.lucide.icons[toLucidePascal(rawName)];
      if (!iconDef) continue;

      const svg = window.lucide.createElement(iconDef);
      for (let a = 0; a < el.attributes.length; a++) {
        const attr = el.attributes[a];
        if (attr.name === 'data-lucide') continue;
        if (attr.name === 'class') {
          const base = svg.getAttribute('class') || '';
          svg.setAttribute('class', base ? `${base} ${attr.value}` : attr.value);
        } else {
          svg.setAttribute(attr.name, attr.value);
        }
      }
      el.replaceWith(svg);
    }
    return;
  }

  if (typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function refreshLucideIcons(rootEl = null, immediate = false) {
  if (!window.lucide) return;
  if (immediate || rootEl) {
    hydrateLucideWithin(rootEl || document);
    return;
  }
  _lucidePendingRoots.add(document);
  if (_lucideRafId !== null) return;
  _lucideRafId = requestAnimationFrame(() => {
    _lucideRafId = null;
    const roots = Array.from(_lucidePendingRoots);
    _lucidePendingRoots.clear();
    roots.forEach(r => hydrateLucideWithin(r));
  });
}

/**
 * Displays accessible toast notification styled with Midnight Dark & Lavender Cloud tokens
 */
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const toneClass = type === 'success'
    ? 'ef-toast-success'
    : type === 'error'
      ? 'ef-toast-danger'
      : 'ef-toast-info';

  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.className = `ef-toast ${toneClass} px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-lg flex items-center gap-2 transition-all transform duration-200 opacity-0 translate-y-2 pointer-events-auto max-w-xs`;
  toast.innerHTML = `
    <span class="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0"></span>
    <span class="leading-snug">${String(msg || '')}</span>
  `;

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', 'translate-y-2');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

// =========================================================================
// THEME CONTROLLER (MIDNIGHT DARK / LAVENDER CLOUD / SYSTEM DEFAULT)
// =========================================================================
const systemColorSchemeMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const systemReducedMotionMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let _themeTransitionTimer = null;

function getSystemResolvedTheme() {
  return (systemColorSchemeMq && systemColorSchemeMq.matches) ? 'dark' : 'light';
}

function getThemePreference() {
  return (typeof StorageManager !== 'undefined') ? StorageManager.getTheme() : 'dark';
}

function getEffectiveTheme(pref = getThemePreference()) {
  if (pref === 'light') return 'light';
  if (pref === 'dark') return 'dark';
  return getSystemResolvedTheme();
}

function updateThemeMetaTags(pref, resolved) {
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'light' ? '#F7F5FC' : '#080E1C');
  }
  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (schemeMeta) {
    schemeMeta.setAttribute('content', pref === 'system' ? 'light dark' : resolved);
  }
}

function applyResolvedTheme(pref, withTransition = false) {
  const resolved = getEffectiveTheme(pref);
  const root = document.documentElement;

  if (withTransition && root.dataset.motion !== 'off') {
    root.classList.add('theme-transitioning');
    clearTimeout(_themeTransitionTimer);
    _themeTransitionTimer = setTimeout(() => root.classList.remove('theme-transitioning'), 220);
  }

  if (resolved === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
  }

  root.dataset.themePref = pref;
  updateThemeMetaTags(pref, resolved);
  updateThemeUi();
}

function setAppTheme(pref) {
  const clean = ['dark', 'light', 'system'].includes(pref) ? pref : 'dark';
  if (typeof StorageManager !== 'undefined') {
    StorageManager.setTheme(clean);
  }
  applyResolvedTheme(clean, true);
}

function toggleTheme() {
  const resolved = getEffectiveTheme();
  setAppTheme(resolved === 'dark' ? 'light' : 'dark');
}

function updateThemeUi() {
  if (typeof syncSettingsAppearanceUi === 'function') {
    syncSettingsAppearanceUi();
  }
}

// =========================================================================
// DISPLAY DENSITY, MOTION PREFERENCES & PERFORMANCE MODE
// =========================================================================
function setDisplayDensity(mode) {
  const clean = ['adaptive', 'compact', 'comfortable'].includes(mode) ? mode : 'adaptive';
  document.documentElement.dataset.density = clean;
  if (typeof StorageManager !== 'undefined') StorageManager.setDensity(clean);
  if (typeof syncSettingsAppearanceUi === 'function') syncSettingsAppearanceUi();
}

function setMotionPreference(mode) {
  const clean = ['smooth', 'reduced', 'off'].includes(mode) ? mode : 'smooth';
  const effective = (clean === 'smooth' && systemReducedMotionMq && systemReducedMotionMq.matches)
    ? 'reduced'
    : clean;
  document.documentElement.dataset.motion = effective;
  document.documentElement.dataset.motionPref = clean;
  if (typeof StorageManager !== 'undefined') StorageManager.setMotionPref(clean);
  if (typeof syncSettingsAppearanceUi === 'function') syncSettingsAppearanceUi();
}

function setPerformanceMode(mode) {
  const clean = ['balanced', 'lightweight'].includes(mode) ? mode : 'balanced';
  document.documentElement.dataset.perf = clean;
  if (typeof StorageManager !== 'undefined') StorageManager.setPerfMode(clean);
  if (typeof syncSettingsAppearanceUi === 'function') syncSettingsAppearanceUi();
}

function initTheme() {
  // Bersihkan key SPC lama yang tidak terkonfirmasi agar pemetaan cabang lama tidak pernah aktif lagi
  try {
    localStorage.removeItem('EF_SUB_PROFIT_CENTER');
  } catch (_) {}

  const pref = getThemePreference();
  applyResolvedTheme(pref, false);

  if (typeof StorageManager !== 'undefined') {
    setDisplayDensity(StorageManager.getDensity());
    setMotionPreference(StorageManager.getMotionPref());
    setPerformanceMode(StorageManager.getPerfMode());
  }

  // Dengarkan perubahan preferensi OS (prefers-color-scheme & prefers-reduced-motion)
  if (systemColorSchemeMq && typeof systemColorSchemeMq.addEventListener === 'function') {
    systemColorSchemeMq.addEventListener('change', () => {
      if (getThemePreference() === 'system') {
        applyResolvedTheme('system', true);
      } else {
        updateThemeUi();
      }
    });
  }

  if (systemReducedMotionMq && typeof systemReducedMotionMq.addEventListener === 'function') {
    systemReducedMotionMq.addEventListener('change', () => {
      const savedMotion = (typeof StorageManager !== 'undefined') ? StorageManager.getMotionPref() : 'smooth';
      if (savedMotion === 'smooth') setMotionPreference('smooth');
    });
  }

  // Sinkronkan preferensi tema lintas tab
  window.addEventListener('storage', (e) => {
    if (e.key === window.STORAGE_KEYS?.THEME) {
      applyResolvedTheme(getThemePreference(), false);
    } else if (e.key === window.STORAGE_KEYS?.DENSITY) {
      setDisplayDensity(StorageManager.getDensity());
    } else if (e.key === window.STORAGE_KEYS?.MOTION) {
      setMotionPreference(StorageManager.getMotionPref());
    } else if (e.key === window.STORAGE_KEYS?.PERF_MODE) {
      setPerformanceMode(StorageManager.getPerfMode());
    }
  });
}

/**
 * Trigger dialog konfirmasi Reset Cache COA (pengganti confirm() native)
 */
function resetLocalCache() {
  if (typeof openResetCacheModal === 'function') {
    openResetCacheModal();
    return;
  }
  executeSafeCoaCacheReset();
}

/**
 * Eksekusi pembersihan cache COA secara aman:
 * HANYA menghapus cache Master GL, Kode YYY, dan Riwayat Kontribusi lokal.
 * TIDAK menghapus Catatan Pribadi, Favorit, Preferensi Tema, Master Sheets, maupun Sesi Login.
 * Dilanjutkan pemulihan cache otomatis dari server.
 */
async function executeSafeCoaCacheReset() {
  if (window.STORAGE_KEYS && typeof StorageManager !== 'undefined') {
    const scopedKeys = [
      StorageManager.scopedKey(window.STORAGE_KEYS.MASTER_COA),
      StorageManager.scopedKey(window.STORAGE_KEYS.ACTIVITY_CODES),
      StorageManager.scopedKey(window.STORAGE_KEYS.TAX_RULES),
      StorageManager.scopedKey(window.STORAGE_KEYS.CONTRIBUTION_HISTORY),
      StorageManager.scopedKey(window.STORAGE_KEYS.LAST_SYNC_AT)
    ];
    scopedKeys.forEach(k => { if (k) localStorage.removeItem(k); });
  }
  localStorage.removeItem('EF_MASTER_COA');
  localStorage.removeItem('astra_master_coa_cache');

  window.appState.masterGL = [];
  window.appState.masterCoa = [];
  window.appState.activityCodes = [];
  window.appState.contributionHistory = [];
  window.appState.dirtyViews = { coa: true, notes: false };
  window.appState.syncMeta = {
    state: 'syncing',
    source: '',
    lastSyncedAt: null,
    errorMessage: ''
  };

  if (typeof closeResetCacheModal === 'function') closeResetCacheModal();
  if (typeof renderSettingsView === 'function') renderSettingsView();
  showToast('Cache COA dibersihkan. Memulihkan data master dari server...', 'info');

  if (typeof fetchFromGoogleSheets === 'function') {
    await fetchFromGoogleSheets(true, true);
  }
  if (typeof renderSettingsView === 'function') renderSettingsView();
}

/**
 * Standar Tax_Flag & Panduan Pajak UU HPP (Sinkron dengan tab Tax_Rules_UU_HPP & kolom M-R Master GL Reference)
 * Aturan Audit: Baris tanpa Tax_Flag TIDAK PERNAH diklaim sebagai "Bukan Objek PPh".
 */
const OFFICIAL_TAX_FLAGS = [
  { flag: '', label: 'Belum Diverifikasi', shortLabel: 'Belum Dicek' },
  { flag: 'POTENSI_PPH_23', label: 'Potensi PPh 23', shortLabel: 'PPh 23' },
  { flag: 'POTENSI_PPH_21', label: 'Potensi PPh 21', shortLabel: 'PPh 21' },
  { flag: 'POTENSI_PPH_4_2', label: 'Potensi PPh 4(2) Final', shortLabel: 'PPh 4(2)' },
  { flag: 'NON_OBJEK_PPH', label: 'Non-Objek PPh', shortLabel: 'Non-Objek' }
];

function getTaxRuleByFlag(flag) {
  const up = String(flag || '').trim().toUpperCase();
  if (!up) return null;
  const rules = Array.isArray(window.appState?.taxRules) ? window.appState.taxRules : [];
  return rules.find(r => String(r.taxFlag || '').toUpperCase() === up) || null;
}

function parseTaxSteps(ketentuanStr) {
  const text = String(ketentuanStr || '').trim();
  if (!text) return [];
  const parts = text.split(/(?:^|\s)(?=\d+\.\s)/).map(s => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function classifyTaxStatus(statusOrRow = '', catatanAuditPajak = '') {
  let rawFlag = '';
  let rawNote = '';
  let rowObj = null;

  if (statusOrRow && typeof statusOrRow === 'object') {
    rowObj = statusOrRow;
    rawFlag = String(rowObj.taxFlag || rowObj.statusPajak || '').trim();
    rawNote = String(rowObj.catatanAuditPajak || rowObj.tax || '').trim();
  } else {
    rawFlag = String(statusOrRow || '').trim();
    rawNote = String(catatanAuditPajak || '').trim();
  }

  const cleanNote = rawNote === '-' ? '' : rawNote;
  const upFlag = rawFlag.toUpperCase();
  const rule = upFlag ? getTaxRuleByFlag(upFlag) : null;

  const jenisPajak = String(rowObj?.jenisPajak || rule?.jenisPajak || '').trim();
  const tarifPersentase = String(rowObj?.tarifPersentase || rule?.tarifPersentase || '').trim();
  const rumusCaraHitung = String(rowObj?.rumusCaraHitung || rule?.rumusCaraHitung || '').trim();
  const dasarHukum = String(rowObj?.dasarHukum || rule?.dasarHukum || '').trim();
  const ketentuanCaraPotong = String(rowObj?.ketentuanCaraPotong || rule?.ketentuanCaraPotong || '').trim();

  const buildResult = (overrides) => ({
    taxFlag: upFlag,
    status: overrides.label,
    note: cleanNote,
    jenisPajak,
    tarifPersentase,
    rumusCaraHitung,
    dasarHukum,
    ketentuanCaraPotong,
    steps: parseTaxSteps(ketentuanCaraPotong),
    hasDetailedGuide: Boolean(jenisPajak || tarifPersentase || rumusCaraHitung || dasarHukum || ketentuanCaraPotong),
    canSimulate: upFlag === 'POTENSI_PPH_23' || upFlag === 'POTENSI_PPH_4_2' || upFlag === 'POTENSI_PPH_21',
    ...overrides
  });

  if (upFlag === 'POTENSI_PPH_23') {
    return buildResult({
      level: 'pph23',
      label: 'Potensi PPh 23',
      shortLabel: 'PPh 23',
      icon: 'alert-circle',
      badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25 font-semibold',
      hasExplicitStatus: true
    });
  }

  if (upFlag === 'POTENSI_PPH_4_2') {
    return buildResult({
      level: 'pph42',
      label: 'Potensi PPh 4(2) Final',
      shortLabel: 'PPh 4(2)',
      icon: 'alert-circle',
      badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25 font-semibold',
      hasExplicitStatus: true
    });
  }

  if (upFlag === 'POTENSI_PPH_21') {
    return buildResult({
      level: 'pph21',
      label: 'Potensi PPh 21',
      shortLabel: 'PPh 21',
      icon: 'alert-triangle',
      badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border-amber-500/30 font-semibold',
      hasExplicitStatus: true
    });
  }

  if (upFlag === 'NON_OBJEK_PPH') {
    return buildResult({
      level: 'non_objek',
      label: 'Non-Objek PPh',
      shortLabel: 'Non-Objek',
      icon: 'check-circle-2',
      badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-[#34D399] border-emerald-500/25',
      hasExplicitStatus: true
    });
  }

  // Fallback kompatibilitas jika Tax_Flag kosong tapi ada catatan audit lama di Kolom K
  const lowNote = cleanNote.toLowerCase();
  if (lowNote && (lowNote.includes('obyek pph') || lowNote.includes('objek pph')) && !lowNote.includes('bukan')) {
    return buildResult({
      level: 'potensi',
      label: 'Perlu Cek PPh',
      shortLabel: 'Cek PPh',
      icon: 'alert-triangle',
      badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border-amber-500/30 font-semibold',
      hasExplicitStatus: true
    });
  }

  return buildResult({
    level: 'unverified',
    label: 'Belum Diverifikasi',
    shortLabel: 'Belum Dicek',
    icon: 'help-circle',
    badgeClass: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/20',
    hasExplicitStatus: false
  });
}

function calculateTaxSimulation(taxFlag, rawAmount, usePp55 = false) {
  const cleanNum = Number(String(rawAmount || '').replace(/[^0-9]/g, ''));
  const dpp = Number.isFinite(cleanNum) && cleanNum > 0 ? cleanNum : 0;
  const up = String(taxFlag || '').toUpperCase();

  if (up === 'POTENSI_PPH_23') {
    const rate = usePp55 ? 0.005 : 0.02;
    const pph = Math.round(dpp * rate);
    return {
      dpp,
      pph,
      net: Math.max(0, dpp - pph),
      rateLabel: usePp55 ? '0,5% Final (Suket PP 55)' : '2% (PPh 23 Badan Usaha)',
      formulaNote: usePp55 ? '0,5% × DPP (Vendor ber-Suket PP 55/2022)' : '2% × DPP (Nilai Bruto Jasa di luar PPN)'
    };
  }
  if (up === 'POTENSI_PPH_4_2') {
    const pph = Math.round(dpp * 0.10);
    return {
      dpp,
      pph,
      net: Math.max(0, dpp - pph),
      rateLabel: '10% Final (PPh 4(2) Sewa)',
      formulaNote: '10% × Jumlah Bruto Nilai Sewa (tidak termasuk PPN)'
    };
  }
  if (up === 'POTENSI_PPH_21') {
    const dpp50 = dpp * 0.5;
    const pph = Math.round(dpp50 * 0.05);
    return {
      dpp,
      pph,
      net: Math.max(0, dpp - pph),
      rateLabel: '5% × 50% Bruto (Efektif 2,5%)',
      formulaNote: 'Tarif Pasal 17 UU HPP (5% lapisan ≤ Rp60 jt) × (50% × Bruto)'
    };
  }
  return {
    dpp,
    pph: 0,
    net: dpp,
    rateLabel: '0% (Non-Objek PPh)',
    formulaNote: 'Tidak ada pemotongan PPh'
  };
}

window.OFFICIAL_TAX_FLAGS = OFFICIAL_TAX_FLAGS;
window.getTaxRuleByFlag = getTaxRuleByFlag;
window.parseTaxSteps = parseTaxSteps;
window.classifyTaxStatus = classifyTaxStatus;
window.calculateTaxSimulation = calculateTaxSimulation;
window.formatNumber = formatNumber;
window.refreshLucideIcons = refreshLucideIcons;
window.showToast = showToast;
window.initTheme = initTheme;
window.toggleTheme = toggleTheme;
window.setAppTheme = setAppTheme;
window.updateThemeUi = updateThemeUi;
window.getThemePreference = getThemePreference;
window.getEffectiveTheme = getEffectiveTheme;
window.getSystemResolvedTheme = getSystemResolvedTheme;
window.setDisplayDensity = setDisplayDensity;
window.setMotionPreference = setMotionPreference;
window.setPerformanceMode = setPerformanceMode;
window.resetLocalCache = resetLocalCache;
window.executeSafeCoaCacheReset = executeSafeCoaCacheReset;
