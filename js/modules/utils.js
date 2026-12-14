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
    themeMeta.setAttribute('content', resolved === 'light' ? '#E4ECF7' : '#0B1220');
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

// =========================================================================
// UNIFIED CUSTOM DROPDOWN ENHANCER (Replaces Native Android / OS Selects)
// Automatically upgrades every <select> while preserving .value, onchange,
// form.reset(), labels, and full keyboard/touch accessibility.
// =========================================================================
let _activeCustomSelect = null;
const _nativeSelectValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

function closeActiveCustomSelect(restoreFocus = false) {
  if (!_activeCustomSelect) return;
  const { trigger, menu } = _activeCustomSelect;
  _activeCustomSelect = null;
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
  if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
  if (restoreFocus && trigger) {
    try { trigger.focus(); } catch (e) {}
  }
}

function syncCustomSelectDisplay(selectEl) {
  if (!selectEl || !selectEl._efSelectLabel) return;
  const selectedOpt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
  selectEl._efSelectLabel.textContent = selectedOpt ? selectedOpt.textContent.trim() : '';
  if (selectEl._efSelectTrigger) {
    selectEl._efSelectTrigger.disabled = Boolean(selectEl.disabled);
  }
}

function positionCustomSelectMenu(trigger, menu) {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minWidth = Math.max(rect.width, 168);
  const maxWidth = Math.min(vw - 20, 340);
  menu.style.minWidth = `${Math.min(minWidth, maxWidth)}px`;
  menu.style.maxWidth = `${maxWidth}px`;

  // Measure rendered menu height
  const menuRect = menu.getBoundingClientRect();
  const spaceBelow = vh - rect.bottom - 12;
  const spaceAbove = rect.top - 12;

  let top;
  if (spaceBelow >= menuRect.height || spaceBelow >= spaceAbove) {
    top = Math.min(rect.bottom + 6, vh - menuRect.height - 10);
  } else {
    top = Math.max(10, rect.top - menuRect.height - 6);
  }

  let left = rect.left;
  if (left + menuRect.width > vw - 10) {
    left = Math.max(10, vw - menuRect.width - 10);
  }
  if (left < 10) left = 10;

  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(left)}px`;
}

function openCustomSelectMenu(selectEl) {
  if (!selectEl || selectEl.disabled || !selectEl._efSelectTrigger) return;
  const trigger = selectEl._efSelectTrigger;

  // Toggle closed if clicking the already-open trigger
  if (_activeCustomSelect && _activeCustomSelect.selectEl === selectEl) {
    closeActiveCustomSelect(false);
    return;
  }

  closeActiveCustomSelect(false);

  const menu = document.createElement('div');
  menu.className = 'ef-select-menu custom-scrollbar';
  menu.setAttribute('role', 'listbox');
  const menuId = `ef-select-menu-${Date.now().toString(36)}`;
  menu.id = menuId;
  trigger.setAttribute('aria-controls', menuId);
  trigger.setAttribute('aria-expanded', 'true');

  const options = Array.from(selectEl.options || []);
  const currentVal = selectEl.value;
  const showSearch = options.length > 10;

  let searchInput = null;
  if (showSearch) {
    const searchWrap = document.createElement('div');
    searchWrap.className = 'ef-select-search-wrap';
    searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'ef-select-search-input';
    searchInput.placeholder = 'Cari kode atau keterangan...';
    searchInput.setAttribute('aria-label', 'Filter opsi dropdown');
    searchInput.addEventListener('click', (ev) => ev.stopPropagation());
    searchInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeActiveCustomSelect(true);
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        const firstVisible = menu.querySelector('.ef-select-option:not(.hidden):not(:disabled)');
        if (firstVisible) firstVisible.focus();
      }
    });
    searchWrap.appendChild(searchInput);
    menu.appendChild(searchWrap);
  }

  const optionsWrap = document.createElement('div');
  optionsWrap.className = 'ef-select-options-list';
  menu.appendChild(optionsWrap);

  const emptyEl = document.createElement('div');
  emptyEl.className = 'ef-select-empty hidden';
  emptyEl.textContent = 'Tidak ada opsi yang cocok.';
  menu.appendChild(emptyEl);

  options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ef-select-option';
    btn.setAttribute('role', 'option');
    const isSel = opt.value === currentVal || (idx === selectEl.selectedIndex);
    btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
    btn.dataset.value = opt.value;
    btn.dataset.searchText = `${opt.value} ${opt.textContent}`.toLowerCase();
    btn.disabled = Boolean(opt.disabled);

    const textSpan = document.createElement('span');
    textSpan.className = 'truncate';
    textSpan.textContent = opt.textContent.trim();

    const checkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    checkSvg.setAttribute('viewBox', '0 0 24 24');
    checkSvg.setAttribute('fill', 'none');
    checkSvg.setAttribute('stroke', 'currentColor');
    checkSvg.setAttribute('stroke-width', '2.5');
    checkSvg.setAttribute('stroke-linecap', 'round');
    checkSvg.setAttribute('stroke-linejoin', 'round');
    checkSvg.setAttribute('class', 'ef-select-option-check');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', '20 6 9 17 4 12');
    checkSvg.appendChild(poly);

    btn.appendChild(textSpan);
    btn.appendChild(checkSvg);

    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const prev = selectEl.value;
      if (_nativeSelectValueDesc && _nativeSelectValueDesc.set) {
        _nativeSelectValueDesc.set.call(selectEl, opt.value);
      } else {
        selectEl.value = opt.value;
      }
      syncCustomSelectDisplay(selectEl);
      closeActiveCustomSelect(true);
      if (prev !== opt.value) {
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    btn.addEventListener('keydown', (ev) => {
      const items = Array.from(optionsWrap.querySelectorAll('.ef-select-option:not(.hidden):not(:disabled)'));
      const curIdx = items.indexOf(btn);
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        items[(curIdx + 1) % items.length]?.focus();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (curIdx === 0 && searchInput) {
          searchInput.focus();
        } else {
          items[(curIdx - 1 + items.length) % items.length]?.focus();
        }
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        items[0]?.focus();
      } else if (ev.key === 'End') {
        ev.preventDefault();
        items[items.length - 1]?.focus();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        closeActiveCustomSelect(true);
      } else if (ev.key === 'Tab') {
        closeActiveCustomSelect(false);
      }
    });

    optionsWrap.appendChild(btn);
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      let visibleCount = 0;
      optionsWrap.querySelectorAll('.ef-select-option').forEach((btn) => {
        const match = !q || (btn.dataset.searchText || '').includes(q);
        btn.classList.toggle('hidden', !match);
        if (match) visibleCount++;
      });
      emptyEl.classList.toggle('hidden', visibleCount > 0);
    });
  }

  document.body.appendChild(menu);
  positionCustomSelectMenu(trigger, menu);

  _activeCustomSelect = { selectEl, trigger, menu };

  if (searchInput) {
    setTimeout(() => {
      try { searchInput.focus({ preventScroll: true }); } catch (e) {}
    }, 10);
  } else {
    const activeBtn = optionsWrap.querySelector('.ef-select-option[aria-selected="true"]') || optionsWrap.querySelector('.ef-select-option');
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: 'nearest' });
      setTimeout(() => {
        try { activeBtn.focus({ preventScroll: true }); } catch (e) {}
      }, 10);
    }
  }
}

function enhanceSingleSelect(selectEl) {
  if (!selectEl || selectEl.dataset.efEnhanced === '1' || selectEl.multiple) return;
  selectEl.dataset.efEnhanced = '1';

  const origClasses = String(selectEl.className || '');
  const isFullWidth = /\bw-full\b/.test(origClasses);
  const isMono = /\bfont-mono\b/.test(origClasses);
  const isCompact = /\bpy-1\b|\bpy-1\.5\b|\bmin-h-\[36px\]/.test(origClasses);

  const wrap = document.createElement('div');
  wrap.className = `ef-select-wrap${isFullWidth ? ' ef-select-full' : ''}`;
  if (selectEl.classList.contains('flex-shrink-0')) wrap.classList.add('flex-shrink-0');

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = [
    'ef-select-trigger',
    isCompact ? 'min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold' : 'min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium',
    isMono ? 'font-mono' : ''
  ].filter(Boolean).join(' ');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const ariaLabel = selectEl.getAttribute('aria-label');
  if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);

  const labelSpan = document.createElement('span');
  labelSpan.className = 'ef-select-label';

  const chevSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  chevSvg.setAttribute('viewBox', '0 0 24 24');
  chevSvg.setAttribute('fill', 'none');
  chevSvg.setAttribute('stroke', 'currentColor');
  chevSvg.setAttribute('stroke-width', '2.2');
  chevSvg.setAttribute('stroke-linecap', 'round');
  chevSvg.setAttribute('stroke-linejoin', 'round');
  chevSvg.setAttribute('class', 'ef-select-chevron');
  const chevPath = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  chevPath.setAttribute('points', '6 9 12 15 18 9');
  chevSvg.appendChild(chevPath);

  trigger.appendChild(labelSpan);
  trigger.appendChild(chevSvg);

  // Insert wrapper in place of select and tuck native select inside (visually hidden)
  selectEl.parentNode.insertBefore(wrap, selectEl);
  wrap.appendChild(selectEl);
  wrap.appendChild(trigger);

  selectEl.classList.add('ef-native-select-hidden');
  selectEl.tabIndex = -1;
  selectEl.setAttribute('aria-hidden', 'true');

  selectEl._efSelectWrap = wrap;
  selectEl._efSelectTrigger = trigger;
  selectEl._efSelectLabel = labelSpan;

  // Intercept programmatic `select.value = '...'` so trigger always stays in sync
  if (_nativeSelectValueDesc && _nativeSelectValueDesc.set && _nativeSelectValueDesc.get) {
    Object.defineProperty(selectEl, 'value', {
      configurable: true,
      get() {
        return _nativeSelectValueDesc.get.call(this);
      },
      set(val) {
        _nativeSelectValueDesc.set.call(this, val);
        syncCustomSelectDisplay(this);
      }
    });
  }

  selectEl.addEventListener('change', () => syncCustomSelectDisplay(selectEl));

  // Sync on form.reset()
  if (selectEl.form) {
    selectEl.form.addEventListener('reset', () => {
      setTimeout(() => syncCustomSelectDisplay(selectEl), 0);
    });
  }

  // Wire associated <label for="id"> clicks to open/focus our custom trigger
  if (selectEl.id) {
    const assocLabel = document.querySelector(`label[for="${CSS.escape(selectEl.id)}"]`);
    if (assocLabel) {
      assocLabel.addEventListener('click', (ev) => {
        ev.preventDefault();
        trigger.focus();
        openCustomSelectMenu(selectEl);
      });
    }
  }

  trigger.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    openCustomSelectMenu(selectEl);
  });

  trigger.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      openCustomSelectMenu(selectEl);
    } else if (ev.key === 'Escape') {
      closeActiveCustomSelect(false);
    }
  });

  syncCustomSelectDisplay(selectEl);
}

function enhanceCustomSelects(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const selects = root.querySelectorAll('select:not([data-ef-enhanced="1"])');
  selects.forEach(enhanceSingleSelect);
}

function initCustomSelects() {
  enhanceCustomSelects(document);

  if (window._efCustomSelectGlobalWired) return;
  window._efCustomSelectGlobalWired = true;

  // Close immediately on any outside pointerdown or click (capture phase catches nav/modal buttons even if they stopPropagation)
  const handleOutsideInteract = (ev) => {
    if (!_activeCustomSelect) return;
    const { trigger, menu } = _activeCustomSelect;
    if (menu.contains(ev.target) || trigger.contains(ev.target)) return;
    closeActiveCustomSelect(false);
  };
  document.addEventListener('pointerdown', handleOutsideInteract, { capture: true });
  document.addEventListener('click', handleOutsideInteract, { capture: true });

  // Close on Escape key anywhere
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && _activeCustomSelect) {
      closeActiveCustomSelect(true);
    }
  }, { capture: true });

  // Close on resize, visibility change, or external scroll (keep open while scrolling inside the menu itself)
  window.addEventListener('resize', () => closeActiveCustomSelect(false), { passive: true });
  window.addEventListener('hashchange', () => closeActiveCustomSelect(false), { passive: true });
  window.addEventListener('scroll', (ev) => {
    if (!_activeCustomSelect) return;
    if (ev.target && _activeCustomSelect.menu.contains(ev.target)) return;
    closeActiveCustomSelect(false);
  }, { capture: true, passive: true });

  // Automatically upgrade dynamically rendered <select> elements & auto-close if active trigger hides/unmounts
  let _moTimer = null;
  const observer = new MutationObserver((mutations) => {
    if (_activeCustomSelect) {
      const { trigger } = _activeCustomSelect;
      if (!trigger || !trigger.isConnected || trigger.offsetParent === null) {
        closeActiveCustomSelect(false);
      }
    }

    let hasAddedNodes = false;
    for (let i = 0; i < mutations.length; i++) {
      if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
        hasAddedNodes = true;
        break;
      }
    }
    if (!hasAddedNodes) return;
    if (_moTimer) clearTimeout(_moTimer);
    _moTimer = setTimeout(() => enhanceCustomSelects(document), 30);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCustomSelects);
} else {
  initCustomSelects();
}

window.enhanceCustomSelects = enhanceCustomSelects;
window.syncCustomSelectDisplay = syncCustomSelectDisplay;
window.closeActiveCustomSelect = closeActiveCustomSelect;

// =========================================================================
// TOP HEADER GLASSMORPHISM ON SCROLL
// =========================================================================
function initHeaderScrollGlass() {
  const scrollEl = document.getElementById('workspaceScrollContainer');
  const headerEl = document.getElementById('appTopHeader');
  if (!scrollEl || !headerEl || scrollEl._efHeaderGlassWired) return;
  scrollEl._efHeaderGlassWired = true;

  let ticking = false;
  const update = () => {
    ticking = false;
    headerEl.classList.toggle('is-scrolled', scrollEl.scrollTop > 8);
  };

  scrollEl.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }, { passive: true });

  update();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeaderScrollGlass);
} else {
  initHeaderScrollGlass();
}
