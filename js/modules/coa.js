/**
 * js/modules/coa.js
 * ExpenseFlow — Adaptive Smart Reference Book (Master COA SO 2021)
 * Dual presentation layer menggunakan single data source & business logic:
 * - Mobile default: Smart List Card (dengan mode tabel opsional) + Bottom Sheet Smart Detail Panel
 * - Desktop: Enterprise Data Table (Sticky Header, Sticky Left GL, Sticky Right Actions, Column Visibility, Pagination 25/50/100) + Right Side Drawer
 * - 4-Level Lazy Hierarchy Tree/Accordion (BAB -> Subkategori -> GL Account -> Pola BPH)
 * - Referensi Kode Aktivitas (O(N) indexed) & Audit Log Riwayat Kontribusi (Nama + NPK)
 */

const coaViewState = {
  mode: 'table',                  // 'table' (Daftar Referensi) | 'tree' | 'codes' | 'tax' | 'history'
  mobilePresentation: 'cards',    // 'cards' (default mobile) | 'table' (optional)
  keyword: '',
  activeBab: 'ALL',               // 'ALL' | '700' | '710' | '720' | 'PERLU_KODE'
  activeTaxFilter: 'ALL',         // 'ALL' | 'POTENSI_PPH_23' | 'POTENSI_PPH_21' | 'POTENSI_PPH_4_2' | 'NON_OBJEK_PPH' | 'UNVERIFIED'
  page: 1,
  pageSize: 25,
  codesLimit: 36,
  visibleCols: {
    idPola: true,
    yyy: true,
    bab: true,
    tax: true
  },
  tabScrollPositions: {
    table: 0,
    tree: 0,
    codes: 0,
    tax: 0,
    history: 0
  },
  expandedTreeNodes: new Set(['bab_700']),
  activeDetailId: null,
  savedScrollBeforeDetail: 0
};

let coaSearchDebounceTimer = null;
let coaHierarchyIndex = new Map();

function isBookAdmin() {
  return typeof isUserAdmin === 'function' && isUserAdmin();
}

function escCoaHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getActiveCoaFlatList() {
  if (Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0) {
    return window.appState.masterGL;
  }
  return [];
}

function classifyBabBucket(row) {
  const code = String(row.glAccount || row.kategoriBab || '').trim();
  if (code.startsWith('70')) return '700';
  if (code.startsWith('71')) return '710';
  return '720';
}

function matchesBabFilter(row, babFilter) {
  if (!babFilter || babFilter === 'ALL') return true;
  if (babFilter === 'PERLU_KODE') {
    return row.statusKode !== 'LENGKAP' || !row.kodeYYY || row.kodeYYY.length !== 3;
  }
  return classifyBabBucket(row) === babFilter;
}

function getBabTheme(bucket) {
  if (bucket === '700') {
    return {
      label: 'BAB 700 · Employee Expense',
      shortLabel: 'Employee',
      dot: 'bg-[#34D399]',
      badge: 'bg-emerald-500/12 text-emerald-700 dark:text-[#34D399] border-emerald-500/25',
      text: 'text-emerald-700 dark:text-[#34D399]'
    };
  }
  if (bucket === '710') {
    return {
      label: 'BAB 710 · Selling Expense',
      shortLabel: 'Selling',
      dot: 'bg-[#A78BFA]',
      badge: 'bg-violet-500/12 text-violet-700 dark:text-[#A78BFA] border-violet-500/25',
      text: 'text-violet-700 dark:text-[#A78BFA]'
    };
  }
  return {
    label: 'BAB 720 · General & Administration',
    shortLabel: 'General & Admin',
    dot: 'bg-[#60A5FA]',
    badge: 'bg-blue-500/12 text-blue-700 dark:text-[#60A5FA] border-blue-500/25',
    text: 'text-blue-700 dark:text-[#60A5FA]'
  };
}

function getContributorLookupByTarget() {
  const logs = Array.isArray(window.appState.contributionHistory) ? window.appState.contributionHistory : [];
  const map = new Map();
  logs.forEach(log => {
    const key1 = String(log.idTarget || '').trim();
    const key2 = String(log.glAccount || '').trim();
    const contribStr = `${log.namaKontributor || ''} ${log.npk || ''}`.trim().toLowerCase();
    if (!contribStr) return;
    if (key1) map.set(key1, `${map.get(key1) || ''} ${contribStr}`);
    if (key2) map.set(key2, `${map.get(key2) || ''} ${contribStr}`);
  });
  return map;
}

function matchesTaxFilter(row, taxFilter) {
  if (!taxFilter || taxFilter === 'ALL') return true;
  const flag = String(row.taxFlag || row.statusPajak || '').trim().toUpperCase();
  if (taxFilter === 'UNVERIFIED') return !flag;
  return flag === taxFilter;
}

function filterCoaPatterns(rawList, keyword, babFilter) {
  const kw = (keyword || '').toLowerCase().trim();
  const kwDigits = kw.replace(/[^0-9]/g, '');
  const contribMap = kw ? getContributorLookupByTarget() : null;
  const taxFilter = coaViewState.activeTaxFilter || 'ALL';

  return rawList.filter(row => {
    if (!matchesBabFilter(row, babFilter)) return false;
    if (!matchesTaxFilter(row, taxFilter)) return false;
    if (!kw) return true;

    const hay = `${row.idPola} ${row.glAccount} ${row.namaGLAccount} ${row.kategoriBab} ${row.kodeYYY} ${row.statusKode} ${row.aktivitasInti} ${row.konteksPilihan} ${row.templateBPH} ${row.contohBPHRiil} ${row.catatanAuditPajak} ${row.taxFlag || ''} ${row.jenisPajak || ''} ${row.dasarHukum || ''}`.toLowerCase();
    if (hay.includes(kw)) return true;
    if (kwDigits.length >= 3 && String(row.glAccount || '').includes(kwDigits)) return true;

    if (contribMap) {
      const cText = `${contribMap.get(row.idPola) || ''} ${contribMap.get(row.glAccount) || ''}`;
      if (cText.includes(kw)) return true;
    }
    return false;
  });
}

/**
 * Update Compact Book Summary Header dengan angka aktual dari database
 */
function updateBookHeaderStats() {
  const glList = getActiveCoaFlatList();
  const actList = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];
  const syncMeta = window.appState.syncMeta || { state: 'idle', lastSyncedAt: null };

  const uniqueGl = new Set();
  let pendingCount = 0;
  glList.forEach(r => {
    if (r.glAccount) uniqueGl.add(r.glAccount);
    if (r.statusKode !== 'LENGKAP' || !r.kodeYYY || r.kodeYYY.length !== 3) pendingCount++;
  });

  const elPola = document.getElementById('bookStatPola');
  const elYyy = document.getElementById('bookStatYyy');
  const elGl = document.getElementById('bookStatGl');
  const elPend = document.getElementById('bookStatPending');
  const badge = document.getElementById('coaLiveStatusBadge');
  const dot = document.getElementById('bookHeaderSyncDot');
  const sub = document.getElementById('coaLiveStatusSubtitle');

  const hasData = glList.length > 0;
  if (elPola) elPola.textContent = hasData ? formatNumber(glList.length) : (window.appState.coaLoading ? '...' : '0');
  if (elYyy) elYyy.textContent = actList.length > 0 ? formatNumber(actList.length) : '0';
  if (elGl) elGl.textContent = hasData ? formatNumber(uniqueGl.size) : '0';
  if (elPend) elPend.textContent = hasData ? formatNumber(pendingCount) : '0';

  if (dot) {
    dot.className = syncMeta.state === 'live'
      ? 'w-2 h-2 rounded-full bg-[#34D399] flex-shrink-0'
      : syncMeta.state === 'syncing'
        ? 'w-2 h-2 rounded-full bg-[#60A5FA] animate-pulse flex-shrink-0'
        : hasData
          ? 'w-2 h-2 rounded-full bg-[#FBBF24] flex-shrink-0'
          : 'w-2 h-2 rounded-full bg-slate-400 flex-shrink-0';
  }

  if (badge) {
    if (syncMeta.state === 'live' && hasData) {
      badge.textContent = 'LIVE SYNC';
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-500/12 text-emerald-700 dark:text-[#34D399] border border-emerald-500/25 whitespace-nowrap';
    } else if (syncMeta.state === 'syncing' && !hasData) {
      badge.textContent = 'MENYINKRONKAN';
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-blue-500/12 text-blue-600 dark:text-[#60A5FA] border border-blue-500/25 whitespace-nowrap';
    } else if (hasData) {
      badge.textContent = 'CACHE LOKAL';
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border border-amber-500/25 whitespace-nowrap';
    } else {
      badge.textContent = 'MENUNGGU DATA';
      badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-500/12 text-slate-500 border border-slate-500/20 whitespace-nowrap';
    }
  }

  if (sub && hasData) {
    sub.textContent = `Master GL Reference (${glList.length} pola, ${pendingCount} perlu YYY) · ${uniqueGl.size} GL Account · ${actList.length} Kode YYY`;
  }
}

function updateCoaFromData(glList) {
  if (Array.isArray(glList)) {
    window.appState.masterGL = glList;
    window.appState.masterCoa = glList;
  }
  coaViewState.page = 1;
  coaViewState.codesLimit = 36;

  updateBookHeaderStats();
  if (typeof updateSearchFooterStatus === 'function') updateSearchFooterStatus();
  const coaViewEl = document.getElementById('view-coa');
  const isCoaVisible = coaViewEl && !coaViewEl.classList.contains('hidden');
  if (isCoaVisible) {
    renderCoaView();
  } else {
    if (!window.appState.dirtyViews) window.appState.dirtyViews = {};
    window.appState.dirtyViews.coa = true;
  }
}

/**
 * Router render utama halaman Book (4 Tab Adaptif)
 */
function renderCoaView() {
  const container = document.getElementById('coaMainContainer');
  if (!container) return;

  updateBookHeaderStats();
  if (typeof updateSearchFooterStatus === 'function') updateSearchFooterStatus();

  const isListOrTree = coaViewState.mode === 'table' || coaViewState.mode === 'tree';
  const babPillsBar = document.getElementById('coaBabPillsBar');
  const mobToggle = document.getElementById('bookMobileLayoutToggle');
  const colMenuWrap = document.getElementById('bookColumnMenuWrap');

  if (babPillsBar) babPillsBar.classList.toggle('hidden', !isListOrTree);
  if (mobToggle) mobToggle.classList.toggle('hidden', coaViewState.mode !== 'table');
  if (colMenuWrap) colMenuWrap.classList.toggle('md:hidden', coaViewState.mode !== 'table');

  if (coaViewState.mode === 'codes') {
    renderActivityCodesView(container, coaViewState.keyword);
  } else if (coaViewState.mode === 'tax') {
    renderTaxRulesView(container, coaViewState.keyword);
  } else if (coaViewState.mode === 'history') {
    renderContributionHistoryView(container, coaViewState.keyword);
  } else if (coaViewState.mode === 'tree') {
    renderCoaTree(container, coaViewState.keyword, coaViewState.activeBab);
  } else {
    renderCoaTable(container, coaViewState.keyword, coaViewState.activeBab);
  }

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container);
  if (window.appState.dirtyViews) window.appState.dirtyViews.coa = false;
}

function setBookResultCounter(text) {
  const el = document.getElementById('bookResultCount');
  if (el) el.textContent = text;
}

/**
 * TAB 1: DAFTAR REFERENSI (Dual Presentation Layer: Mobile Smart List Card / Desktop Sticky Data Table)
 */
function renderCoaTable(container, filterKeyword = '', babFilter = 'ALL') {
  const rawList = getActiveCoaFlatList();

  if (rawList.length === 0) {
    setBookResultCounter(window.appState.coaLoading ? 'Menyinkronkan...' : '0 referensi');
    container.innerHTML = `
      <div class="p-8 rounded-2xl book-surface text-center space-y-2.5">
        <div class="w-10 h-10 rounded-xl bg-blue-500/12 text-[#60A5FA] flex items-center justify-center mx-auto">
          <i data-lucide="refresh-cw" class="w-5 h-5 ${window.appState.coaLoading ? 'animate-spin' : ''}"></i>
        </div>
        <h4 class="text-sm font-bold text-slate-900 dark:text-white">
          ${window.appState.coaLoading ? 'Menyinkronkan Master GL Reference...' : 'Database Master GL Belum Dimuat'}
        </h4>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
          Tekan tombol Sinkron di atas untuk menarik Master Reference SO 2021 dari Google Spreadsheet.
        </p>
      </div>
    `;
    return;
  }

  const filtered = filterCoaPatterns(rawList, filterKeyword, babFilter);
  const totalItems = filtered.length;

  if (totalItems === 0) {
    setBookResultCounter('0 hasil ditemukan');
    const safeKw = escCoaHtml(filterKeyword).replace(/'/g, "\\'");
    container.innerHTML = `
      <div class="p-7 text-center book-surface rounded-2xl space-y-3">
        <p class="text-xs text-slate-500 dark:text-slate-300">
          Tidak ada referensi yang cocok dengan filter ${filterKeyword ? `<strong>"${escCoaHtml(filterKeyword)}"</strong>` : 'terpilih'}.
        </p>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <button type="button" onclick="clearCoaSearchFilter(); setCoaBabFilter('ALL');" class="ef-btn-press min-h-[40px] px-3.5 py-1.5 rounded-xl book-surface-muted text-xs font-semibold hover:border-blue-500/40">
            Reset Filter
          </button>
          ${isBookAdmin() ? `
            <button type="button" onclick="openContributeModal('ADD_PATTERN', { aktivitasInti: '${safeKw}' })" class="ef-btn-press min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Tambah Pola Baru</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
    return;
  }

  // Paginasi ketat 25 / 50 / 100
  const pageSize = coaViewState.pageSize || 25;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (coaViewState.page > totalPages) coaViewState.page = totalPages;

  const currentPage = coaViewState.page;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(totalItems, startIndex + pageSize);
  const pageItems = filtered.slice(startIndex, endIndex);

  setBookResultCounter(`Menampilkan ${startIndex + 1}–${endIndex} dari ${formatNumber(totalItems)} referensi`);

  const paginationHtml = buildBookPaginationHtml(startIndex, endIndex, totalItems, currentPage, totalPages, pageSize);
  const isMobileViewport = window.innerWidth < 768;
  const renderSmartCards = isMobileViewport && coaViewState.mobilePresentation !== 'table';

  if (renderSmartCards) {
    container.innerHTML = `
      <div class="space-y-2.5 w-full min-w-0">
        ${buildSmartListCardsHtml(pageItems)}
        ${paginationHtml}
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="book-surface rounded-2xl overflow-hidden w-full max-w-full min-w-0">
        ${buildEnterpriseTableHtml(pageItems)}
        ${paginationHtml}
      </div>
    `;
  }
}

/**
 * MOBILE SMART LIST CARDS (Zero Truncation on Activity & GL, One-Handed Ergonomics)
 */
function buildSmartListCardsHtml(items) {
  return items.map(row => {
    const bucket = classifyBabBucket(row);
    const theme = getBabTheme(bucket);
    const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");
    const safeGl = escCoaHtml(row.glAccount).replace(/'/g, "\\'");
    const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
    const taxInfo = typeof classifyTaxStatus === 'function'
      ? classifyTaxStatus(row)
      : { level: 'unverified', label: 'Belum Diverifikasi', badgeClass: '', icon: 'help-circle', hasExplicitStatus: false };

    const canEdit = isBookAdmin();
    const yyyPill = hasYyy
      ? `<span class="px-2 py-0.5 rounded-md font-mono font-bold text-[11px] bg-blue-500/12 text-blue-700 dark:text-[#60A5FA] border border-blue-500/25">${escCoaHtml(row.kodeYYY)}</span>`
      : (canEdit
        ? `<button type="button" onclick="event.stopPropagation(); openEditPatternModal('${safeId}')" class="ef-btn-press px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-amber-500/15 text-amber-700 dark:text-[#FBBF24] border border-amber-500/30">+ Isi YYY</button>`
        : `<span class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border border-amber-500/25">Perlu YYY</span>`);

    const taxPill = taxInfo.hasExplicitStatus
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${taxInfo.badgeClass}">${taxInfo.level !== 'non_objek' && taxInfo.level !== 'unverified' ? `<i data-lucide="${taxInfo.icon}" class="w-3 h-3"></i>` : ''}${escCoaHtml(taxInfo.label)}</span>`
      : '';

    return `
      <article
        onclick="openBookDetailPanel('${safeId}')"
        class="book-smart-card rounded-[16px] p-3.5 space-y-2.5 cursor-pointer"
      >
        <!-- Baris 1: ID BPH + Kategori BAB + Kode YYY -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-mono text-[10px] font-semibold text-slate-400">${escCoaHtml(row.idPola)}</span>
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${theme.badge}">
              <span class="w-1.5 h-1.5 rounded-full ${theme.dot}"></span>
              <span>${escCoaHtml(row.kategoriBab || theme.shortLabel)}</span>
            </span>
          </div>
          ${yyyPill}
        </div>

        <!-- Baris 2: Nama Aktivitas & Nama GL (Full Wrapping, Zero Truncation) -->
        <div class="space-y-0.5">
          <h3 class="text-[14px] font-bold text-slate-900 dark:text-white leading-snug break-words">
            ${escCoaHtml(row.aktivitasInti || row.namaGLAccount)}
          </h3>
          <p class="text-[12px] text-slate-500 dark:text-slate-400 leading-snug break-words">
            ${escCoaHtml(row.namaGLAccount)}
          </p>
        </div>

        <!-- Baris 3: Nomor GL Lengkap + Tombol Salin + Badge Pajak -->
        <div class="px-3 py-2 rounded-xl book-surface-muted flex items-center justify-between gap-2">
          <div class="min-w-0 flex items-center gap-2 flex-wrap">
            <span class="font-mono text-[13px] font-bold tracking-tight text-blue-700 dark:text-[#60A5FA] whitespace-nowrap select-all">
              ${escCoaHtml(row.glAccount)}
            </span>
            ${taxPill}
          </div>
          <button
            type="button"
            onclick="copyBookGlCode('${safeGl}', this, event)"
            aria-label="Salin nomor akun ${escCoaHtml(row.glAccount)}"
            title="Salin nomor akun"
            class="book-copy-feedback ef-btn-press w-9 h-9 -mr-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-[#60A5FA] hover:bg-blue-500/10 flex items-center justify-center flex-shrink-0"
          >
            <i data-lucide="copy" class="w-4 h-4"></i>
          </button>
        </div>

        <!-- Baris 4: Tombol Aksi (Lihat Detail & Teks BPH — 44px Touch Target) -->
        <div class="grid grid-cols-2 gap-2 pt-0.5" onclick="event.stopPropagation()">
          <button
            type="button"
            onclick="openBookDetailPanel('${safeId}')"
            class="ef-btn-press min-h-[42px] px-3 rounded-xl book-surface-muted hover:border-blue-500/40 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5"
          >
            <i data-lucide="panel-bottom-open" class="w-3.5 h-3.5 text-slate-400"></i>
            <span>Lihat Detail</span>
          </button>
          <button
            type="button"
            onclick="openAccountReferenceModal('${safeId}')"
            class="ef-btn-press min-h-[42px] px-3 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
            <span>Teks BPH</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

/**
 * DESKTOP ENTERPRISE DATA TABLE (Sticky Header, Sticky Left GL, Sticky Right Actions, Column Visibility)
 */
function buildEnterpriseTableHtml(items) {
  const cols = coaViewState.visibleCols;

  const rowsHtml = items.map(row => {
    const bucket = classifyBabBucket(row);
    const theme = getBabTheme(bucket);
    const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");
    const safeGl = escCoaHtml(row.glAccount).replace(/'/g, "\\'");
    const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
    const yyyMeaning = hasYyy && typeof getActivityCodeDescription === 'function'
      ? getActivityCodeDescription(row.kodeYYY)
      : '';
    const taxInfo = typeof classifyTaxStatus === 'function'
      ? classifyTaxStatus(row)
      : { level: 'unverified', label: 'Belum Diverifikasi', badgeClass: '', hasExplicitStatus: false };

    const canEdit = isBookAdmin();
    const yyyCell = hasYyy
      ? `<span class="px-2 py-0.5 rounded-md font-mono font-bold text-[11px] bg-blue-500/12 text-blue-700 dark:text-[#60A5FA] border border-blue-500/25" title="${escCoaHtml(yyyMeaning)}">${escCoaHtml(row.kodeYYY)}</span>`
      : (canEdit
        ? `<button type="button" onclick="event.stopPropagation(); openEditPatternModal('${safeId}')" class="ef-btn-press px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-amber-500/15 text-amber-700 dark:text-[#FBBF24] border border-amber-500/30 whitespace-nowrap">+ Isi YYY</button>`
        : `<span class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border border-amber-500/25 whitespace-nowrap">Perlu YYY</span>`);

    const taxCell = taxInfo.hasExplicitStatus
      ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap border ${taxInfo.badgeClass}" title="${escCoaHtml(taxInfo.tarifPersentase || taxInfo.note || taxInfo.label)}">${escCoaHtml(taxInfo.label)}</span>`
      : `<span class="text-slate-400 text-[10px] font-mono" title="Belum diverifikasi — cek ke tim Tax/ADH">Belum Dicek</span>`;

    return `
      <tr onclick="openBookDetailPanel('${safeId}')" class="book-table-row border-b border-slate-200/50 dark:border-[#28364C]/70 cursor-pointer group transition-colors">
        <td class="book-sticky-left py-3 px-3.5 whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <span class="font-mono font-bold text-xs text-blue-700 dark:text-[#60A5FA]">${escCoaHtml(row.glAccount)}</span>
            <button
              type="button"
              onclick="copyBookGlCode('${safeGl}', this, event)"
              title="Salin GL Account"
              class="book-copy-feedback opacity-60 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-blue-500 hover:bg-blue-500/10 transition-all"
            >
              <i data-lucide="copy" class="w-3 h-3"></i>
            </button>
          </div>
          ${cols.idPola ? `<span class="block text-[10px] font-mono text-slate-400 mt-0.5">${escCoaHtml(row.idPola)}</span>` : ''}
        </td>

        <td class="py-3 px-3.5 min-w-[240px] max-w-[360px]">
          <p class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${escCoaHtml(row.aktivitasInti || row.namaGLAccount)}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">${escCoaHtml(row.namaGLAccount)}</p>
        </td>

        ${cols.yyy ? `<td class="py-3 px-3 text-center whitespace-nowrap">${yyyCell}</td>` : ''}

        ${cols.bab ? `
          <td class="py-3 px-3 whitespace-nowrap">
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${theme.badge}">
              <span class="w-1.5 h-1.5 rounded-full ${theme.dot}"></span>
              <span>${escCoaHtml(row.kategoriBab || theme.shortLabel)}</span>
            </span>
          </td>
        ` : ''}

        ${cols.tax ? `<td class="py-3 px-3 text-center whitespace-nowrap">${taxCell}</td>` : ''}

        <td class="book-sticky-right py-3 px-3.5 text-right whitespace-nowrap" onclick="event.stopPropagation()">
          <div class="inline-flex items-center gap-1.5">
            <button type="button" onclick="openBookDetailPanel('${safeId}')" class="ef-btn-press px-2.5 py-1.5 rounded-lg book-surface-muted hover:border-blue-500/40 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Detail
            </button>
            <button type="button" onclick="openAccountReferenceModal('${safeId}')" class="ef-btn-press px-2.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-[11px] font-semibold">
              BPH
            </button>
            ${canEdit ? `
              <button type="button" onclick="openEditPatternModal('${safeId}')" title="Edit / Lengkapi Kode YYY" class="ef-btn-press p-1.5 rounded-lg book-surface-muted text-slate-400 hover:text-blue-500">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div class="book-table-wrap custom-scrollbar">
      <table class="w-full text-left border-collapse">
        <thead class="book-sticky-head">
          <tr class="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none">
            <th class="book-sticky-left py-3 px-3.5 font-bold text-blue-700 dark:text-[#60A5FA] whitespace-nowrap">GL Account</th>
            <th class="py-3 px-3.5 font-bold whitespace-nowrap">Aktivitas &amp; Nama GL</th>
            ${cols.yyy ? '<th class="py-3 px-3 text-center font-bold whitespace-nowrap">Kode YYY</th>' : ''}
            ${cols.bab ? '<th class="py-3 px-3 font-bold whitespace-nowrap">Kategori BAB</th>' : ''}
            ${cols.tax ? '<th class="py-3 px-3 text-center font-bold whitespace-nowrap">Pajak / Audit</th>' : ''}
            <th class="book-sticky-right py-3 px-3.5 text-right font-bold whitespace-nowrap">Aksi</th>
          </tr>
        </thead>
        <tbody class="font-sans">
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

function buildBookPaginationHtml(startIndex, endIndex, totalItems, currentPage, totalPages, pageSize) {
  return `
    <div class="px-3.5 py-3 border-t border-slate-200/60 dark:border-[#28364C] book-surface-muted rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-mono">
      <div class="text-[11px] text-slate-500 dark:text-slate-400">
        Menampilkan <strong class="text-slate-900 dark:text-white">${startIndex + 1}–${endIndex}</strong> dari <strong class="text-slate-900 dark:text-white">${formatNumber(totalItems)}</strong>
      </div>
      <div class="flex items-center justify-between sm:justify-end gap-2.5">
        <div class="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Per hal:</span>
          <select onchange="setCoaPageSize(Number(this.value))" aria-label="Jumlah data per halaman" class="glass-input px-2 py-1 rounded-lg text-xs font-mono focus:outline-none">
            <option value="25" ${pageSize === 25 ? 'selected' : ''}>25</option>
            <option value="50" ${pageSize === 50 ? 'selected' : ''}>50</option>
            <option value="100" ${pageSize === 100 ? 'selected' : ''}>100</option>
          </select>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="setCoaPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''} class="ef-btn-press min-h-[34px] px-2.5 py-1 rounded-lg book-surface text-[11px] font-semibold disabled:opacity-35 disabled:cursor-not-allowed">
            &larr; Prev
          </button>
          <span class="px-2 text-[11px] font-bold text-slate-800 dark:text-white">${currentPage}/${totalPages}</span>
          <button type="button" onclick="setCoaPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''} class="ef-btn-press min-h-[34px] px-2.5 py-1 rounded-lg book-surface text-[11px] font-semibold disabled:opacity-35 disabled:cursor-not-allowed">
            Next &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * TAB 2: HIERARKI 4-LEVEL LAZY TREE / ACCORDION
 * BAB (700/710/720) -> Subkategori -> GL Account -> Pola BPH
 */
function renderCoaTree(container, filterKeyword = '', babFilter = 'ALL') {
  const rawList = getActiveCoaFlatList();
  const filtered = filterCoaPatterns(rawList, filterKeyword, babFilter);
  const kw = (filterKeyword || '').trim();

  setBookResultCounter(`${formatNumber(filtered.length)} pola dalam hierarki`);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-8 text-center text-xs text-slate-400 book-surface rounded-2xl">Tidak ada pola GL yang cocok dengan filter yang dipilih.</div>`;
    return;
  }

  // Build 3-level nested Map: bucket -> subkategori -> glAccount -> patterns[]
  const rootMap = new Map([
    ['700', new Map()],
    ['710', new Map()],
    ['720', new Map()]
  ]);

  filtered.forEach(row => {
    const bucket = classifyBabBucket(row);
    const subKey = row.kategoriBab || `BAB ${bucket}`;
    const glKey = row.glAccount || 'TANPA_GL';

    const subMap = rootMap.get(bucket);
    if (!subMap.has(subKey)) subMap.set(subKey, new Map());
    const glMap = subMap.get(subKey);
    if (!glMap.has(glKey)) glMap.set(glKey, { glAccount: row.glAccount, namaGL: row.namaGLAccount, rows: [] });
    glMap.get(glKey).rows.push(row);
  });

  coaHierarchyIndex = new Map();

  const babsHtml = ['700', '710', '720'].map(bucket => {
    const subMap = rootMap.get(bucket);
    if (!subMap || subMap.size === 0) return '';

    const theme = getBabTheme(bucket);
    const babNodeId = `bab_${bucket}`;
    let babPatternCount = 0;
    let babGlCount = 0;
    subMap.forEach(glMap => {
      babGlCount += glMap.size;
      glMap.forEach(g => { babPatternCount += g.rows.length; });
    });

    coaHierarchyIndex.set(babNodeId, { level: 'bab', bucket, subMap });
    const isBabOpen = kw !== '' || babFilter === bucket || coaViewState.expandedTreeNodes.has(babNodeId);

    return `
      <div class="book-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onclick="toggleBookTreeNode('${babNodeId}')"
          class="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full ${theme.dot} flex-shrink-0"></span>
            <div class="min-w-0">
              <p class="text-[13.5px] sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">${theme.label}</p>
              <p class="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">${subMap.size} subkategori · ${babGlCount} GL · ${babPatternCount} pola</p>
            </div>
          </div>
          <i id="tree-chev-${babNodeId}" data-lucide="chevron-down" class="w-4 h-4 text-slate-400 flex-shrink-0 transition-transform duration-200 ${isBabOpen ? 'rotate-180 text-blue-500' : ''}"></i>
        </button>

        <div id="tree-body-${babNodeId}" data-rendered="${isBabOpen ? '1' : '0'}" class="${isBabOpen ? 'book-accordion-body' : 'hidden'} border-t border-slate-200/60 dark:border-[#28364C] p-2.5 sm:p-3 space-y-2 bg-black/[0.015] dark:bg-[#080E1C]/60">
          ${isBabOpen ? buildTreeSubcategoriesHtml(bucket, subMap, kw !== '') : ''}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="space-y-3 pb-4">${babsHtml}</div>`;
}

function buildTreeSubcategoriesHtml(bucket, subMap, forceOpen) {
  const sortedSubs = Array.from(subMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  return sortedSubs.map(([subName, glMap], idx) => {
    const subNodeId = `sub_${bucket}_${idx}`;
    let count = 0;
    glMap.forEach(g => { count += g.rows.length; });
    coaHierarchyIndex.set(subNodeId, { level: 'sub', bucket, subName, glMap });

    const isOpen = forceOpen || coaViewState.expandedTreeNodes.has(subNodeId);
    return `
      <div class="book-surface rounded-xl overflow-hidden">
        <button
          type="button"
          onclick="toggleBookTreeNode('${subNodeId}')"
          class="w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
        >
          <div class="min-w-0 flex items-center gap-2 flex-wrap">
            <i data-lucide="folder" class="w-3.5 h-3.5 text-slate-400 flex-shrink-0"></i>
            <span class="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 break-words">${escCoaHtml(subName)}</span>
            <span class="text-[10px] font-mono text-slate-400">${glMap.size} GL · ${count} pola</span>
          </div>
          <i id="tree-chev-${subNodeId}" data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-blue-500' : ''}"></i>
        </button>

        <div id="tree-body-${subNodeId}" data-rendered="${isOpen ? '1' : '0'}" class="${isOpen ? 'book-accordion-body' : 'hidden'} border-t border-slate-200/50 dark:border-[#28364C] p-2 space-y-1.5">
          ${isOpen ? buildTreeGlAccountsHtml(subNodeId, glMap, forceOpen) : ''}
        </div>
      </div>
    `;
  }).join('');
}

function buildTreeGlAccountsHtml(subNodeId, glMap, forceOpen) {
  const sortedGls = Array.from(glMap.values()).sort((a, b) => String(a.glAccount).localeCompare(String(b.glAccount)));
  return sortedGls.map((glGroup, idx) => {
    const glNodeId = `gl_${subNodeId}_${idx}`;
    coaHierarchyIndex.set(glNodeId, { level: 'gl', glGroup });
    const isOpen = forceOpen || coaViewState.expandedTreeNodes.has(glNodeId);

    return `
      <div class="rounded-xl book-surface-muted overflow-hidden">
        <button
          type="button"
          onclick="toggleBookTreeNode('${glNodeId}')"
          class="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-blue-500/5"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono text-xs font-bold text-blue-700 dark:text-[#60A5FA]">${escCoaHtml(glGroup.glAccount)}</span>
              <span class="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[10px] text-slate-500 dark:text-slate-300">${glGroup.rows.length} pola</span>
            </div>
            <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 break-words">${escCoaHtml(glGroup.namaGL)}</p>
          </div>
          <i id="tree-chev-${glNodeId}" data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-blue-500' : ''}"></i>
        </button>

        <div id="tree-body-${glNodeId}" data-rendered="${isOpen ? '1' : '0'}" class="${isOpen ? 'book-accordion-body' : 'hidden'} border-t border-slate-200/50 dark:border-[#28364C] p-2 space-y-1.5">
          ${isOpen ? buildTreePatternsHtml(glGroup.rows) : ''}
        </div>
      </div>
    `;
  }).join('');
}

function buildTreePatternsHtml(rows) {
  return rows.map(row => {
    const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");
    const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
    return `
      <div
        onclick="openBookDetailPanel('${safeId}')"
        class="p-2.5 rounded-lg book-surface hover:border-blue-500/40 cursor-pointer flex items-center justify-between gap-2 transition-colors"
      >
        <div class="min-w-0 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-mono text-[10px] text-slate-400">${escCoaHtml(row.idPola)}</span>
            ${hasYyy
              ? `<span class="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-blue-500/12 text-blue-700 dark:text-[#60A5FA]">${escCoaHtml(row.kodeYYY)}</span>`
              : `<span class="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-[#FBBF24]">Perlu YYY</span>`}
          </div>
          <p class="text-xs font-semibold text-slate-900 dark:text-white break-words">${escCoaHtml(row.aktivitasInti)}</p>
          ${row.contohBPHRiil ? `<p class="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">${escCoaHtml(row.contohBPHRiil)}</p>` : ''}
        </div>
        <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 flex-shrink-0"></i>
      </div>
    `;
  }).join('');
}

function toggleBookTreeNode(nodeId) {
  const willOpen = !coaViewState.expandedTreeNodes.has(nodeId);
  if (willOpen) coaViewState.expandedTreeNodes.add(nodeId);
  else coaViewState.expandedTreeNodes.delete(nodeId);

  const body = document.getElementById(`tree-body-${nodeId}`);
  const chev = document.getElementById(`tree-chev-${nodeId}`);

  if (body) {
    if (willOpen && body.dataset.rendered !== '1') {
      const meta = coaHierarchyIndex.get(nodeId);
      if (meta) {
        if (meta.level === 'bab') {
          body.innerHTML = buildTreeSubcategoriesHtml(meta.bucket, meta.subMap, false);
        } else if (meta.level === 'sub') {
          body.innerHTML = buildTreeGlAccountsHtml(nodeId, meta.glMap, false);
        } else if (meta.level === 'gl') {
          body.innerHTML = buildTreePatternsHtml(meta.glGroup.rows);
        }
        body.dataset.rendered = '1';
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(body);
      }
    }
    body.classList.toggle('hidden', !willOpen);
    body.classList.toggle('book-accordion-body', willOpen);
  }
  if (chev) {
    chev.classList.toggle('rotate-180', willOpen);
    chev.classList.toggle('text-blue-500', willOpen);
  }
}

/**
 * TAB 3: REFERENSI KODE AKTIVITAS (O(N) INDEXED + WINDOWED)
 */
function renderActivityCodesView(container, filterKeyword = '') {
  const codes = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];
  const kw = (filterKeyword || '').toLowerCase().trim();

  const filtered = codes.filter(c =>
    !kw || c.kodeYYY.toLowerCase().includes(kw) || c.keteranganAktivitas.toLowerCase().includes(kw)
  );
  setBookResultCounter(`${formatNumber(filtered.length)} kode YYY resmi`);

  const usageMap = new Map();
  (window.appState.masterGL || []).forEach(r => {
    if (r.kodeYYY) usageMap.set(r.kodeYYY, (usageMap.get(r.kodeYYY) || 0) + 1);
  });

  const limit = kw ? filtered.length : (coaViewState.codesLimit || 36);
  const visible = filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;

  container.innerHTML = `
    <div class="space-y-3 pb-4">
      <div class="p-3.5 rounded-2xl book-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="text-xs text-slate-600 dark:text-slate-300">
          Ketuk kode 3-karakter untuk menyaring seluruh pola BPH terkait pada Daftar Referensi.
        </div>
        ${isBookAdmin() ? `
          <button type="button" onclick="openContributeModal('ADD_ACTIVITY')" class="ef-btn-press min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 flex-shrink-0">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>Tambah Kode YYY</span>
          </button>
        ` : ''}
      </div>

      ${filtered.length === 0 ? `
        <div class="p-8 text-center book-surface rounded-2xl text-xs text-slate-400">
          Tidak ada kode aktivitas yang cocok dengan "${escCoaHtml(filterKeyword)}".
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${visible.map(item => {
            const safeCode = escCoaHtml(item.kodeYYY).replace(/'/g, "\\'");
            const usageCount = usageMap.get(item.kodeYYY) || 0;
            return `
              <button type="button" onclick="searchPatternsByYyy('${safeCode}')" class="book-smart-card coa-virtual-card min-h-[62px] p-3.5 rounded-2xl text-left flex items-center justify-between gap-3 group hover:border-blue-500/45">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="px-2.5 py-1.5 rounded-xl font-mono font-extrabold text-xs bg-blue-500/12 text-blue-700 dark:text-[#60A5FA] border border-blue-500/25 flex-shrink-0">
                    ${escCoaHtml(item.kodeYYY)}
                  </span>
                  <div class="min-w-0">
                    <p class="text-[13px] font-bold text-slate-900 dark:text-white leading-snug break-words group-hover:text-blue-600 dark:group-hover:text-[#60A5FA]">${escCoaHtml(item.keteranganAktivitas)}</p>
                    <p class="text-[11px] font-mono text-slate-400 mt-0.5">${usageCount} pola BPH</p>
                  </div>
                </div>
                <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 group-hover:text-blue-500 flex-shrink-0"></i>
              </button>
            `;
          }).join('')}
        </div>
        ${remaining > 0 ? `
          <div class="flex justify-center pt-1">
            <button type="button" onclick="loadMoreActivityCodes()" class="ef-btn-press min-h-[44px] px-4 py-2 rounded-xl book-surface text-xs font-semibold text-blue-600 dark:text-[#60A5FA] hover:border-blue-500/40">
              Muat ${Math.min(36, remaining)} kode lainnya (sisa ${remaining})
            </button>
          </div>
        ` : ''}
      `}
    </div>
  `;
}

function loadMoreActivityCodes() {
  coaViewState.codesLimit = (coaViewState.codesLimit || 36) + 36;
  renderCoaView();
}

function searchPatternsByYyy(kodeYYY) {
  coaViewState.keyword = kodeYYY;
  coaViewState.page = 1;
  const inp = document.getElementById('coaFilterInput');
  if (inp) inp.value = kodeYYY;
  syncCoaClearButton();
  setCoaViewMode('table');
}

/**
 * TAB 4: PANDUAN PAJAK UU HPP (Langsung dari tab Tax_Rules_UU_HPP)
 */
function renderTaxRulesView(container, filterKeyword = '') {
  const rules = Array.isArray(window.appState.taxRules) ? window.appState.taxRules : [];
  const masterList = getActiveCoaFlatList();
  const kw = (filterKeyword || '').toLowerCase().trim();

  const countByFlag = {};
  masterList.forEach(r => {
    const f = String(r.taxFlag || r.statusPajak || '').trim().toUpperCase();
    if (f) countByFlag[f] = (countByFlag[f] || 0) + 1;
  });

  const filtered = rules.filter(rule => {
    if (!kw) return true;
    const hay = `${rule.taxFlag} ${rule.jenisPajak} ${rule.tarifPersentase} ${rule.rumusCaraHitung} ${rule.dasarHukum} ${rule.ketentuanCaraPotong}`.toLowerCase();
    return hay.includes(kw);
  });

  setBookResultCounter(`${filtered.length} aturan pajak UU HPP`);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center book-surface rounded-[16px] space-y-2">
        <p class="text-sm font-bold text-slate-800 dark:text-white">Aturan Pajak Belum Termuat</p>
        <p class="text-xs text-slate-500 dark:text-slate-400">Klik tombol Sinkron untuk memuat tab <code>Tax_Rules_UU_HPP</code> dari Google Sheets.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      ${filtered.map(rule => {
        const ti = typeof classifyTaxStatus === 'function' ? classifyTaxStatus(rule) : { label: rule.taxFlag, badgeClass: '', steps: [] };
        const matchedCount = countByFlag[rule.taxFlag] || 0;
        const safeFlag = escCoaHtml(rule.taxFlag).replace(/'/g, "\\'");
        const steps = typeof parseTaxSteps === 'function' ? parseTaxSteps(rule.ketentuanCaraPotong) : [];

        return `
          <article class="book-surface rounded-[16px] p-4 space-y-3 flex flex-col justify-between">
            <div class="space-y-3">
              <div class="flex items-start justify-between gap-2 flex-wrap">
                <div class="space-y-1 min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${ti.badgeClass}">${escCoaHtml(ti.label)}</span>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-mono book-surface-muted text-slate-500 dark:text-slate-400">${escCoaHtml(rule.taxFlag)}</span>
                  </div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white leading-snug">${escCoaHtml(rule.jenisPajak)}</h3>
                </div>
                <button type="button" onclick="filterBookByTaxFlag('${safeFlag}')" class="ef-btn-press px-2.5 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-[#60A5FA] border border-blue-500/20 text-[11px] font-semibold whitespace-nowrap flex-shrink-0">
                  ${matchedCount} Pola →
                </button>
              </div>

              <div class="grid grid-cols-1 gap-2">
                <div class="p-2.5 rounded-xl book-surface-muted space-y-0.5">
                  <span class="text-[10px] font-mono uppercase tracking-wider text-slate-400">Tarif Persentase</span>
                  <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">${escCoaHtml(rule.tarifPersentase || '-')}</p>
                </div>
                <div class="p-2.5 rounded-xl book-surface-muted space-y-0.5">
                  <span class="text-[10px] font-mono uppercase tracking-wider text-slate-400">Rumus Cara Hitung</span>
                  <p class="font-mono text-[11px] font-semibold text-blue-700 dark:text-[#60A5FA] leading-snug">${escCoaHtml(rule.rumusCaraHitung || '-')}</p>
                </div>
              </div>

              ${steps.length > 0 ? `
                <div class="space-y-1.5">
                  <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Ketentuan &amp; Cara Potong (Coretax DJP)</span>
                  <ol class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    ${steps.map((st, idx) => `
                      <li class="flex items-start gap-2">
                        <span class="w-4 h-4 rounded-full bg-blue-500/12 text-blue-600 dark:text-[#60A5FA] font-mono text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">${idx + 1}</span>
                        <span>${escCoaHtml(st)}</span>
                      </li>
                    `).join('')}
                  </ol>
                </div>
              ` : ''}
            </div>

            <div class="pt-2.5 border-t border-slate-200/60 dark:border-[#28364C] flex items-center justify-between gap-2 flex-wrap text-[10px] text-slate-400">
              <span class="font-mono leading-snug">Dasar Hukum: ${escCoaHtml(rule.dasarHukum || '-')}</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

/**
 * TAB 5: RIWAYAT KONTRIBUSI (Log_Kontribusi_BPH — Nama & NPK)
 */
function renderContributionHistoryView(container, filterKeyword = '') {
  const logs = Array.isArray(window.appState.contributionHistory) ? window.appState.contributionHistory : [];
  const kw = (filterKeyword || '').toLowerCase().trim();

  const filtered = logs.filter(l =>
    !kw || `${l.idLog} ${l.namaKontributor} ${l.npk} ${l.jenisAksi} ${l.idTarget} ${l.glAccount} ${l.kodeYYY} ${l.ringkasanPerubahan}`.toLowerCase().includes(kw)
  );
  setBookResultCounter(`${formatNumber(filtered.length)} log kontribusi`);

  const actionBadges = {
    TAMBAH_POLA_BPH: 'bg-emerald-500/12 text-emerald-700 dark:text-[#34D399] border-emerald-500/25',
    LENGKAPI_KODE_YYY: 'bg-blue-500/12 text-blue-700 dark:text-[#60A5FA] border-blue-500/25',
    EDIT_POLA_BPH: 'bg-violet-500/12 text-violet-700 dark:text-[#A78BFA] border-violet-500/25',
    TAMBAH_KODE_AKTIVITAS: 'bg-sky-500/12 text-sky-700 dark:text-sky-400 border-sky-500/25',
    EDIT_KODE_AKTIVITAS: 'bg-amber-500/12 text-amber-700 dark:text-[#FBBF24] border-amber-500/25'
  };

  container.innerHTML = `
    <div class="space-y-3 pb-4">
      <div class="p-3.5 rounded-2xl book-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="text-xs text-slate-600 dark:text-slate-300">
          Log audit kolaboratif setiap penambahan atau pembaruan Master GL &amp; Kode YYY (Nama + NPK).
        </div>
        ${isBookAdmin() ? `
          <button type="button" onclick="openContributeModal('ADD_PATTERN')" class="ef-btn-press min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 flex-shrink-0">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>Tambah Kontribusi</span>
          </button>
        ` : ''}
      </div>

      ${filtered.length === 0 ? `
        <div class="p-7 text-center book-surface rounded-2xl space-y-2">
          <div class="w-10 h-10 rounded-xl bg-blue-500/10 text-[#60A5FA] flex items-center justify-center mx-auto">
            <i data-lucide="history" class="w-5 h-5"></i>
          </div>
          <h4 class="font-bold text-sm text-slate-900 dark:text-white">Belum Ada Riwayat Perubahan</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Setiap perubahan dengan Nama &amp; NPK akan tercatat otomatis di sheet Log_Kontribusi_BPH.
          </p>
        </div>
      ` : `
        <div class="space-y-2.5">
          ${filtered.map(log => {
            const bCls = actionBadges[log.jenisAksi] || 'bg-slate-500/10 text-slate-500 border-slate-500/20';
            return `
              <div class="p-3.5 sm:p-4 rounded-2xl book-surface space-y-2">
                <div class="flex items-start justify-between flex-wrap gap-2">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] border ${bCls}">${escCoaHtml(log.jenisAksi)}</span>
                    <span class="font-mono text-[11px] font-bold text-blue-700 dark:text-[#60A5FA]">${escCoaHtml(log.idTarget)}</span>
                    ${log.glAccount ? `<span class="font-mono text-[10px] text-slate-400">GL ${escCoaHtml(log.glAccount)}</span>` : ''}
                  </div>
                  <span class="font-mono text-[10px] text-slate-400">${escCoaHtml(log.timestamp)} WIB</span>
                </div>

                <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">${escCoaHtml(log.ringkasanPerubahan)}</p>
                ${log.alasanCatatan ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 italic">"${escCoaHtml(log.alasanCatatan)}"</p>` : ''}

                <div class="pt-2 border-t border-slate-200/50 dark:border-[#28364C] flex items-center justify-between flex-wrap gap-2 text-[11px]">
                  <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <i data-lucide="user-check" class="w-3.5 h-3.5 text-[#34D399]"></i>
                    <span class="font-bold">${escCoaHtml(log.namaKontributor)}</span>
                    <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">NPK ${escCoaHtml(log.npk)}</span>
                    ${log.cabangSpc ? `<span class="font-mono text-[10px] text-slate-400">${escCoaHtml(log.cabangSpc)}</span>` : ''}
                  </div>
                  <span class="font-mono text-[10px] text-slate-400">${escCoaHtml(log.idLog)} · ${escCoaHtml(log.statusReview)}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

// ==============================================================================
// SMART DETAIL PANEL (MOBILE BOTTOM SHEET 280ms / DESKTOP RIGHT DRAWER 250ms)
// ==============================================================================

function openBookDetailPanel(idPolaOrGl) {
  const panel = document.getElementById('bookDetailPanel');
  const content = document.getElementById('bookDetailPanelContent');
  if (!panel || !content) return;

  const list = getActiveCoaFlatList();
  const keyUpper = String(idPolaOrGl || '').trim().toUpperCase();
  const row = list.find(r => String(r.idPola || '').toUpperCase() === keyUpper)
    || list.find(r => r.glAccount === String(idPolaOrGl || '').replace(/[^0-9]/g, ''));

  if (!row) {
    if (typeof openAccountReferenceModal === 'function') openAccountReferenceModal(idPolaOrGl);
    return;
  }

  const sc = document.getElementById('workspaceScrollContainer');
  coaViewState.savedScrollBeforeDetail = sc ? sc.scrollTop : 0;
  coaViewState.activeDetailId = row.idPola;

  const bucket = classifyBabBucket(row);
  const theme = getBabTheme(bucket);
  const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
  const yyyMeaning = hasYyy && typeof getActivityCodeDescription === 'function'
    ? getActivityCodeDescription(row.kodeYYY)
    : '';
  const tax = String(row.catatanAuditPajak || '').trim();
  const isObyekPph = tax.toLowerCase().includes('obyek pph') && !tax.toLowerCase().includes('bukan');

  const fav = typeof isFavoriteAccount === 'function' ? isFavoriteAccount(row.glAccount) : false;
  const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");
  const safeGl = escCoaHtml(row.glAccount).replace(/'/g, "\\'");
  const safeName = escCoaHtml(row.aktivitasInti || row.namaGLAccount).replace(/'/g, "\\'");

  // Catatan pribadi terkait GL ini
  const relatedNotes = (window.appState.notes || []).filter(n =>
    n.coaCode && String(n.coaCode).replace(/[^0-9]/g, '') === row.glAccount
  );

  // Riwayat kontribusi terkait ID Pola / GL ini
  const relatedLogs = (window.appState.contributionHistory || []).filter(l =>
    String(l.idTarget || '').toUpperCase() === String(row.idPola || '').toUpperCase() || l.glAccount === row.glAccount
  ).slice(0, 5);

  // Record in recent history
  if (typeof recordRecentAccount === 'function') {
    recordRecentAccount({
      code: row.glAccount,
      idPola: row.idPola,
      name: row.aktivitasInti || row.namaGLAccount,
      groupCode: row.glAccount.slice(0, 3),
      activityCode: row.kodeYYY || ''
    });
  }

  const templateText = String(row.templateBPH || '').trim();
  const exampleText = String(row.contohBPHRiil || '').trim();
  const safeBphPrefill = escCoaHtml(templateText || exampleText || '').replace(/'/g, "\\'");

  content.innerHTML = `
    <!-- Panel Header -->
    <div class="px-5 py-3.5 border-b border-slate-200/60 dark:border-[#28364C] flex items-start justify-between gap-3 flex-shrink-0">
      <div class="min-w-0 space-y-1">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">${escCoaHtml(row.idPola)}</span>
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${theme.badge}">
            <span class="w-1.5 h-1.5 rounded-full ${theme.dot}"></span>
            <span>${escCoaHtml(row.kategoriBab || theme.label)}</span>
          </span>
        </div>
        <h3 class="text-[15px] sm:text-base font-bold text-slate-900 dark:text-white leading-snug break-words">
          ${escCoaHtml(row.aktivitasInti || row.namaGLAccount)}
        </h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 break-words">${escCoaHtml(row.namaGLAccount)}</p>
      </div>

      <button type="button" onclick="closeBookDetailPanel()" aria-label="Tutup panel detail" class="ef-btn-press w-9 h-9 rounded-xl book-surface-muted text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center flex-shrink-0">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
    </div>

    <!-- Panel Scrollable Body -->
    <div class="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4 text-xs">
      <!-- Identitas GL Account & Kode YYY -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div class="p-3 rounded-xl book-surface-muted flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10px] font-mono uppercase tracking-wider text-slate-400">GL Account</p>
            <p class="font-mono text-sm font-extrabold text-blue-700 dark:text-[#60A5FA] mt-0.5 select-all">${escCoaHtml(row.glAccount)}</p>
          </div>
          <button
            type="button"
            onclick="copyBookGlCode('${safeGl}', this, event)"
            aria-label="Salin GL Account"
            class="book-copy-feedback ef-btn-press w-9 h-9 rounded-lg book-surface text-slate-500 hover:text-blue-500 flex items-center justify-center flex-shrink-0"
          >
            <i data-lucide="copy" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-3 rounded-xl book-surface-muted flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10px] font-mono uppercase tracking-wider text-slate-400">Kode YYY</p>
            ${hasYyy
              ? `<p class="font-mono text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">${escCoaHtml(row.kodeYYY)}</p>
                 ${yyyMeaning ? `<p class="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${escCoaHtml(yyyMeaning)}</p>` : ''}`
              : `<p class="font-mono text-xs font-bold text-amber-600 dark:text-[#FBBF24] mt-0.5">Perlu Kode YYY</p>`}
          </div>
          ${(!hasYyy && isBookAdmin()) ? `
            <button type="button" onclick="closeBookDetailPanel(); openEditPatternModal('${safeId}')" class="ef-btn-press px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-[#FBBF24] border border-amber-500/30 font-semibold text-[11px] flex-shrink-0">
              Lengkapi
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Standar Teks BPH (Langsung dari Database — Tanpa Menebak) -->
      <div class="p-3.5 rounded-xl book-surface-muted space-y-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Standar Teks BPH (Database)</span>
          ${templateText ? `
            <div class="flex items-center gap-3">
              <button type="button" onclick="closeBookDetailPanel(); openNoteModal(null, { title: 'BPH ${safeGl} — ${safeName}', bphText: '${safeBphPrefill}', coaCode: '${safeGl}', tag: 'BPH & COA' })" class="ef-btn-press inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" title="Sesuaikan lokasi/bulan lalu simpan ke Notes pribadi">
                <i data-lucide="notebook-pen" class="w-3.5 h-3.5"></i>
                <span>Simpan ke Notes</span>
              </button>
              <button type="button" onclick="copyBookTextValue('${escCoaHtml(templateText).replace(/'/g, "\\'")}', 'Standar Teks BPH', this)" class="book-copy-feedback ef-btn-press inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-[#60A5FA] hover:underline">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>Salin</span>
              </button>
            </div>
          ` : ''}
        </div>
        ${templateText
          ? `<div class="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20 font-mono text-xs font-semibold text-blue-700 dark:text-[#60A5FA] break-words select-all">${escCoaHtml(templateText)}</div>`
          : `<p class="text-[11px] text-slate-400 italic">Standar template teks BPH belum tersedia di database untuk pola ini.</p>`}

        <div class="pt-2 border-t border-slate-200/50 dark:border-[#28364C] space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Contoh BPH Riil</span>
            ${exampleText ? `
              <button type="button" onclick="copyBookTextValue('${escCoaHtml(exampleText).replace(/'/g, "\\'")}', 'Contoh BPH Riil', this)" class="book-copy-feedback ef-btn-press inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-[#60A5FA] hover:underline">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>Salin</span>
              </button>
            ` : ''}
          </div>
          ${exampleText
            ? `<div class="p-2.5 rounded-lg book-surface font-mono text-[11px] text-slate-700 dark:text-slate-200 break-words select-all">${escCoaHtml(exampleText)}</div>`
            : `<p class="text-[11px] text-slate-400 italic">Contoh BPH riil belum tersedia di database.</p>`}
        </div>
      </div>

      <!-- Panduan Pajak UU HPP & Simulasi Potong PPh -->
      ${(() => {
        const ti = typeof classifyTaxStatus === 'function'
          ? classifyTaxStatus(row)
          : { label: 'Belum Diverifikasi', badgeClass: 'bg-slate-500/10 text-slate-500 border-slate-500/20', steps: [], canSimulate: false, hasDetailedGuide: false };
        const safeFlag = escCoaHtml(ti.taxFlag || '').replace(/'/g, "\\'");

        return `
          <div class="p-3.5 rounded-xl book-surface-muted space-y-2.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Panduan Pajak (UU HPP)</span>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${ti.badgeClass}">${escCoaHtml(ti.label)}</span>
            </div>

            ${ti.jenisPajak ? `<p class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${escCoaHtml(ti.jenisPajak)}</p>` : ''}

            ${ti.hasDetailedGuide ? `
              <div class="grid grid-cols-1 gap-2">
                ${ti.tarifPersentase ? `
                  <div class="p-2.5 rounded-lg book-surface space-y-0.5">
                    <span class="text-[10px] font-mono uppercase text-slate-400">Tarif</span>
                    <p class="text-[11px] font-semibold text-slate-800 dark:text-slate-100 leading-snug">${escCoaHtml(ti.tarifPersentase)}</p>
                  </div>
                ` : ''}
                ${ti.rumusCaraHitung ? `
                  <div class="p-2.5 rounded-lg book-surface space-y-0.5">
                    <span class="text-[10px] font-mono uppercase text-slate-400">Rumus Cara Hitung</span>
                    <p class="font-mono text-[11px] font-semibold text-blue-700 dark:text-[#60A5FA] leading-snug">${escCoaHtml(ti.rumusCaraHitung)}</p>
                  </div>
                ` : ''}
              </div>

              ${ti.canSimulate ? `
                <div class="p-3 rounded-xl book-surface border border-blue-500/20 space-y-2">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-[#60A5FA]">Simulasi Hitung Cepat PPh</span>
                    ${ti.taxFlag === 'POTENSI_PPH_23' ? `
                      <label class="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input id="bookTaxSimPp55" type="checkbox" onchange="updateBookTaxSim('${safeFlag}')" class="rounded">
                        <span>Suket PP 55 (0,5%)</span>
                      </label>
                    ` : ''}
                  </div>
                  <input
                    id="bookTaxSimInput"
                    type="text"
                    inputmode="numeric"
                    oninput="updateBookTaxSim('${safeFlag}')"
                    placeholder="Masukkan nominal DPP / Bruto (cth: 5000000)"
                    class="w-full glass-input font-mono text-xs px-3 py-2 rounded-lg focus:outline-none"
                  >
                  <div id="bookTaxSimResult" class="hidden grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div class="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                      <span class="block text-[10px] text-slate-400">Estimasi PPh Dipotong</span>
                      <strong id="bookTaxSimPph" class="font-mono text-rose-600 dark:text-rose-400">Rp 0</strong>
                    </div>
                    <div class="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                      <span class="block text-[10px] text-slate-400">Net Dibayar ke Vendor</span>
                      <strong id="bookTaxSimNet" class="font-mono text-emerald-700 dark:text-[#34D399]">Rp 0</strong>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${ti.steps && ti.steps.length > 0 ? `
                <details class="group">
                  <summary class="text-[11px] font-semibold text-blue-600 dark:text-[#60A5FA] cursor-pointer select-none list-none flex items-center justify-between py-1">
                    <span>Ketentuan &amp; Cara Potong (${ti.steps.length} langkah)</span>
                    <span class="text-[10px] font-mono opacity-75">Lihat ▾</span>
                  </summary>
                  <ol class="mt-1.5 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    ${ti.steps.map((st, idx) => `
                      <li class="flex items-start gap-2">
                        <span class="w-4 h-4 rounded-full bg-blue-500/12 text-blue-600 dark:text-[#60A5FA] font-mono text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">${idx + 1}</span>
                        <span>${escCoaHtml(st)}</span>
                      </li>
                    `).join('')}
                  </ol>
                </details>
              ` : ''}

              ${ti.dasarHukum ? `<p class="text-[10px] font-mono text-slate-400 leading-snug">Dasar Hukum: ${escCoaHtml(ti.dasarHukum)}</p>` : ''}
            ` : `
              <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Status pajak baris ini belum terisi di Master. Verifikasi ke tim Tax/ADH sebelum pemotongan PPh.
              </p>
            `}

            ${ti.note ? `<p class="text-[11px] text-slate-500 dark:text-slate-400">Catatan Audit: <strong class="text-slate-700 dark:text-slate-200">${escCoaHtml(ti.note)}</strong></p>` : ''}

            <div class="pt-2 border-t border-slate-200/50 dark:border-white/5 space-y-1">
              <span class="text-[10px] font-mono uppercase text-slate-400">Konteks Pilihan</span>
              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                ${escCoaHtml(row.konteksPilihan || 'Tidak ada keterangan konteks tambahan pada database.')}
              </p>
              ${row.skorPopularitas ? `<p class="text-[10px] font-mono text-slate-400">Frekuensi penggunaan SAP: ${row.skorPopularitas}x</p>` : ''}
            </div>
          </div>
        `;
      })()}

      <!-- Catatan Pribadi Terkait -->
      <div class="p-3.5 rounded-xl book-surface-muted space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Catatan & Template Pribadi (${relatedNotes.length})</span>
          <button type="button" onclick="closeBookDetailPanel(); openNoteModal(null, { title: 'BPH ${safeGl} — ${safeName}', bphText: '${safeBphPrefill}', coaCode: '${safeGl}', tag: 'BPH & COA' })" class="text-[11px] font-semibold text-blue-600 dark:text-[#60A5FA] hover:underline">
            + Simpan ke Notes
          </button>
        </div>
        ${relatedNotes.length > 0 ? relatedNotes.map(n => `
          <div class="w-full p-2.5 rounded-lg book-surface flex items-center justify-between gap-2">
            <button type="button" onclick="closeBookDetailPanel(); openNoteModal('${n.id}')" class="min-w-0 flex-1 text-left hover:opacity-80 transition-opacity">
              <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">${escCoaHtml(n.title)}</p>
              ${n.bphText ? `<p class="font-mono text-[11px] font-semibold text-blue-600 dark:text-[#60A5FA] truncate mt-0.5">${escCoaHtml(n.bphText)}</p>` : ''}
              ${n.content ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${escCoaHtml(n.content)}</p>` : ''}
            </button>
            ${n.bphText ? `
              <button type="button" onclick="copyNoteBphText('${n.id}', this)" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[10px] flex-shrink-0 transition-all active:scale-95" title="Salin Teks BPH Pribadi">
                <i data-lucide="copy" class="w-3 h-3"></i>
                <span>Salin</span>
              </button>
            ` : ''}
          </div>
        `).join('') : `<p class="text-[11px] text-slate-400">Belum ada catatan atau template BPH pribadi untuk GL ${escCoaHtml(row.glAccount)}.</p>`}
      </div>

      <!-- Riwayat Perubahan Terkait (jika tersedia di Log_Kontribusi_BPH) -->
      ${relatedLogs.length > 0 ? `
        <div class="p-3.5 rounded-xl book-surface-muted space-y-2">
          <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">Riwayat Perubahan (${relatedLogs.length})</span>
          ${relatedLogs.map(l => `
            <div class="p-2.5 rounded-lg book-surface space-y-1">
              <div class="flex items-center justify-between gap-2 text-[10px] font-mono">
                <span class="font-bold text-blue-600 dark:text-[#60A5FA]">${escCoaHtml(l.jenisAksi)}</span>
                <span class="text-slate-400">${escCoaHtml(l.timestamp)}</span>
              </div>
              <p class="text-[11px] text-slate-700 dark:text-slate-200">${escCoaHtml(l.ringkasanPerubahan)}</p>
              <p class="text-[10px] text-slate-400">${escCoaHtml(l.namaKontributor)} (NPK ${escCoaHtml(l.npk)})</p>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <!-- Panel Footer Actions -->
    <div class="px-5 py-3.5 border-t border-slate-200/60 dark:border-[#28364C] flex items-center justify-between gap-2 flex-wrap flex-shrink-0">
      <div class="flex items-center gap-1.5">
        <button
          id="bookDetailFavBtn"
          type="button"
          onclick="toggleBookDetailFavorite('${safeGl}', '${safeId}', '${safeName}', '${escCoaHtml(row.kodeYYY || '')}')"
          class="ef-btn-press min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${fav ? 'bg-amber-500/15 text-amber-500 border-amber-500/30' : 'book-surface-muted text-slate-600 dark:text-slate-300'}"
        >
          <i data-lucide="star" class="w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}"></i>
          <span>${fav ? 'Favorit' : 'Simpan'}</span>
        </button>

        ${isBookAdmin() ? `
          <button
            type="button"
            onclick="closeBookDetailPanel(); openEditPatternModal('${safeId}')"
            class="ef-btn-press min-h-[40px] px-3 rounded-xl book-surface-muted hover:border-blue-500/40 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            <span>${hasYyy ? 'Edit' : 'Isi YYY'}</span>
          </button>
        ` : ''}
      </div>

      <button
        type="button"
        onclick="closeBookDetailPanel(); openAccountReferenceModal('${safeId}')"
        class="ef-btn-press min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
      >
        <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
        <span>Generator Teks BPH</span>
      </button>
    </div>
  `;

  panel.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(panel, true);
}

function closeBookDetailPanel() {
  const panel = document.getElementById('bookDetailPanel');
  if (panel) panel.classList.add('hidden');
  coaViewState.activeDetailId = null;

  // Restore exact scroll position when closing detail panel
  const sc = document.getElementById('workspaceScrollContainer');
  if (sc && typeof coaViewState.savedScrollBeforeDetail === 'number') {
    sc.scrollTop = coaViewState.savedScrollBeforeDetail;
  }
}

function toggleBookDetailFavorite(glCode, idPola, name, activityCode) {
  if (typeof toggleFavoriteAccount !== 'function') return;
  const nowFav = toggleFavoriteAccount(glCode, { idPola, name, groupCode: glCode.slice(0, 3), activityCode });
  const btn = document.getElementById('bookDetailFavBtn');
  if (btn) {
    btn.className = `ef-btn-press min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${nowFav ? 'bg-amber-500/15 text-amber-500 border-amber-500/30' : 'book-surface-muted text-slate-600 dark:text-slate-300'}`;
    btn.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${nowFav ? 'fill-amber-400 text-amber-400' : ''}"></i><span>${nowFav ? 'Favorit' : 'Simpan'}</span>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btn, true);
  }
}

// ==============================================================================
// VIEW CONTROLS, COLUMN VISIBILITY, COPY FEEDBACK (150ms) & SCROLL PRESERVATION
// ==============================================================================

function setCoaViewMode(mode) {
  const sc = document.getElementById('workspaceScrollContainer');
  if (sc && coaViewState.mode) {
    coaViewState.tabScrollPositions[coaViewState.mode] = sc.scrollTop;
  }
  coaViewState.mode = mode;

  const modes = [
    { key: 'table', id: 'coaBtnViewTable' },
    { key: 'tree', id: 'coaBtnViewTree' },
    { key: 'codes', id: 'coaBtnViewCodes' },
    { key: 'tax', id: 'coaBtnViewTax' },
    { key: 'history', id: 'coaBtnViewHistory' }
  ];

  modes.forEach(m => {
    const btn = document.getElementById(m.id);
    if (!btn) return;
    if (m.key === mode) {
      btn.className = 'book-tab-btn min-h-[38px] md:min-h-[36px] px-2.5 md:px-3.5 py-1.5 rounded-lg md:rounded-xl text-[11px] md:text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 bg-[#2563EB] text-white whitespace-nowrap flex-shrink-0';
    } else {
      btn.className = 'book-tab-btn min-h-[38px] md:min-h-[36px] px-2.5 md:px-3.5 py-1.5 rounded-lg md:rounded-xl text-[11px] md:text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap flex-shrink-0';
    }
  });

  const mainContainer = document.getElementById('coaMainContainer');
  if (mainContainer) {
    mainContainer.classList.remove('book-tab-enter');
    void mainContainer.offsetWidth;
    mainContainer.classList.add('book-tab-enter');
  }

  renderCoaView();

  if (sc) {
    sc.scrollTop = coaViewState.tabScrollPositions[mode] || 0;
  }
}

function setBookMobilePresentation(presentation) {
  coaViewState.mobilePresentation = presentation === 'table' ? 'table' : 'cards';
  const btnCard = document.getElementById('bookMobModeCard');
  const btnTable = document.getElementById('bookMobModeTable');
  if (btnCard && btnTable) {
    const isCard = coaViewState.mobilePresentation === 'cards';
    btnCard.className = isCard
      ? 'h-7 px-2 rounded-md text-[10px] font-semibold bg-[#2563EB] text-white inline-flex items-center gap-1'
      : 'h-7 px-2 rounded-md text-[10px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1';
    btnTable.className = !isCard
      ? 'h-7 px-2 rounded-md text-[10px] font-semibold bg-[#2563EB] text-white inline-flex items-center gap-1'
      : 'h-7 px-2 rounded-md text-[10px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1';
  }
  renderCoaView();
}

function toggleBookColumnMenu() {
  const menu = document.getElementById('bookColumnMenu');
  if (menu) menu.classList.toggle('hidden');
}

function toggleBookColumn(colKey, visible) {
  coaViewState.visibleCols[colKey] = Boolean(visible);
  renderCoaView();
}

function setCoaTaxFilter(taxFlag) {
  coaViewState.activeTaxFilter = taxFlag || 'ALL';
  coaViewState.page = 1;
  const sel = document.getElementById('coaTaxFilterSelect');
  if (sel && sel.value !== coaViewState.activeTaxFilter) {
    sel.value = coaViewState.activeTaxFilter;
  }
  renderCoaView();
}

function filterBookByTaxFlag(taxFlag) {
  coaViewState.activeBab = 'ALL';
  coaViewState.activeTaxFilter = taxFlag || 'ALL';
  coaViewState.page = 1;
  const sel = document.getElementById('coaTaxFilterSelect');
  if (sel) sel.value = coaViewState.activeTaxFilter;
  setCoaViewMode('table');
}

function updateBookTaxSim(taxFlag) {
  const inputEl = document.getElementById('bookTaxSimInput');
  const pp55El = document.getElementById('bookTaxSimPp55');
  const resBox = document.getElementById('bookTaxSimResult');
  const pphEl = document.getElementById('bookTaxSimPph');
  const netEl = document.getElementById('bookTaxSimNet');
  if (!inputEl || !resBox || typeof calculateTaxSimulation !== 'function') return;

  const rawDigits = String(inputEl.value || '').replace(/[^0-9]/g, '');
  if (!rawDigits) {
    resBox.classList.add('hidden');
    return;
  }
  const sim = calculateTaxSimulation(taxFlag, rawDigits, Boolean(pp55El && pp55El.checked));
  const fmt = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  if (pphEl) pphEl.textContent = fmt(sim.pph);
  if (netEl) netEl.textContent = fmt(sim.net);
  resBox.classList.remove('hidden');
}

function setCoaBabFilter(bab) {
  coaViewState.activeBab = bab;
  coaViewState.page = 1;

  const pills = ['ALL', '700', '710', '720', 'PERLU_KODE'];
  pills.forEach(p => {
    const el = document.getElementById(`coaBabPill-${p}`);
    if (!el) return;
    if (p === bab) {
      el.className = p === 'PERLU_KODE'
        ? 'coa-bab-pill ef-btn-press min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold border bg-amber-500 text-slate-950 border-amber-500 whitespace-nowrap'
        : 'coa-bab-pill ef-btn-press min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold border bg-[#2563EB] text-white border-[#2563EB] whitespace-nowrap';
    } else {
      el.className = p === 'PERLU_KODE'
        ? 'coa-bab-pill ef-btn-press min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold border book-surface-muted text-amber-600 dark:text-[#FBBF24] hover:border-amber-400/50 whitespace-nowrap'
        : 'coa-bab-pill ef-btn-press min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold border book-surface-muted text-slate-700 dark:text-slate-300 hover:border-blue-400/50 whitespace-nowrap';
    }
  });

  if (coaViewState.mode === 'codes' || coaViewState.mode === 'history') {
    setCoaViewMode('table');
    return;
  }

  renderCoaView();
}

function syncCoaClearButton() {
  const btn = document.getElementById('coaFilterClearBtn');
  if (btn) btn.classList.toggle('hidden', !coaViewState.keyword);
}

function handleCoaSearchInput(val) {
  if (coaSearchDebounceTimer) clearTimeout(coaSearchDebounceTimer);
  coaSearchDebounceTimer = setTimeout(() => {
    coaViewState.keyword = String(val || '');
    coaViewState.page = 1;
    syncCoaClearButton();
    renderCoaView();
  }, 120);
}

function clearCoaSearchFilter() {
  coaViewState.keyword = '';
  coaViewState.page = 1;
  const inp = document.getElementById('coaFilterInput');
  if (inp) inp.value = '';
  syncCoaClearButton();
  renderCoaView();
}

function filterCoaTree(val) {
  handleCoaSearchInput(val);
}

function setCoaPage(newPage) {
  if (newPage < 1) return;
  coaViewState.page = newPage;
  renderCoaView();
  const sc = document.getElementById('workspaceScrollContainer');
  if (sc) sc.scrollTop = 0;
}

function setCoaPageSize(newSize) {
  coaViewState.pageSize = newSize;
  coaViewState.page = 1;
  renderCoaView();
}

function copyBookGlCode(code, btnEl, event) {
  if (event) event.stopPropagation();
  const clean = String(code || '').trim();
  if (!clean) return;

  const done = () => {
    if (typeof showToast === 'function') showToast(`GL Account ${clean} disalin!`, 'success');
    if (btnEl) {
      const origHtml = btnEl.innerHTML;
      btnEl.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-[#34D399]"></i>';
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      setTimeout(() => {
        btnEl.innerHTML = origHtml;
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      }, 1400);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(clean).then(done).catch(() => {
      if (typeof fallbackCopy === 'function') fallbackCopy(clean);
      done();
    });
  } else {
    if (typeof fallbackCopy === 'function') fallbackCopy(clean);
    done();
  }
}

function copyBookTextValue(text, label, btnEl) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const done = () => {
    if (typeof showToast === 'function') showToast(`${label} disalin ke clipboard!`, 'success');
    if (btnEl) {
      const orig = btnEl.innerHTML;
      btnEl.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5 text-[#34D399]"></i><span class="text-[#34D399]">Tersalin</span>';
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      setTimeout(() => {
        btnEl.innerHTML = orig;
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      }, 1400);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(clean).then(done).catch(() => {
      if (typeof fallbackCopy === 'function') fallbackCopy(clean);
      done();
    });
  } else {
    if (typeof fallbackCopy === 'function') fallbackCopy(clean);
    done();
  }
}

function copyCoaCode(code) {
  copyBookGlCode(code, null, null);
}

// Compatibility aliases
function toggleSubBabAccordion(nodeId) {
  toggleBookTreeNode(nodeId);
}

// Re-render adaptive presentation layer when crossing mobile/desktop 768px breakpoint
if (window.matchMedia) {
  const mqDesktopBook = window.matchMedia('(min-width: 768px)');
  const onBookBpChange = () => {
    const viewEl = document.getElementById('view-coa');
    if (viewEl && !viewEl.classList.contains('hidden') && coaViewState.mode === 'table') {
      renderCoaView();
    }
  };
  if (mqDesktopBook.addEventListener) mqDesktopBook.addEventListener('change', onBookBpChange);
  else if (mqDesktopBook.addListener) mqDesktopBook.addListener(onBookBpChange);
}

// Close desktop column visibility dropdown on outside click
document.addEventListener('click', (e) => {
  const wrap = document.getElementById('bookColumnMenuWrap');
  const menu = document.getElementById('bookColumnMenu');
  if (wrap && menu && !menu.classList.contains('hidden') && !wrap.contains(e.target)) {
    menu.classList.add('hidden');
  }
}, { passive: true });

// Expose globally
window.coaViewState = coaViewState;
window.getActiveCoaFlatList = getActiveCoaFlatList;
window.classifyBabBucket = classifyBabBucket;
window.updateBookHeaderStats = updateBookHeaderStats;
window.updateCoaFromData = updateCoaFromData;
window.renderCoaView = renderCoaView;
window.renderCoaTable = renderCoaTable;
window.renderCoaTree = renderCoaTree;
window.toggleBookTreeNode = toggleBookTreeNode;
window.toggleSubBabAccordion = toggleSubBabAccordion;
window.loadMoreActivityCodes = loadMoreActivityCodes;
window.setCoaViewMode = setCoaViewMode;
window.setBookMobilePresentation = setBookMobilePresentation;
window.toggleBookColumnMenu = toggleBookColumnMenu;
window.toggleBookColumn = toggleBookColumn;
window.setCoaBabFilter = setCoaBabFilter;
window.setCoaTaxFilter = setCoaTaxFilter;
window.filterBookByTaxFlag = filterBookByTaxFlag;
window.updateBookTaxSim = updateBookTaxSim;
window.handleCoaSearchInput = handleCoaSearchInput;
window.clearCoaSearchFilter = clearCoaSearchFilter;
window.filterCoaTree = filterCoaTree;
window.setCoaPage = setCoaPage;
window.setCoaPageSize = setCoaPageSize;
window.openBookDetailPanel = openBookDetailPanel;
window.closeBookDetailPanel = closeBookDetailPanel;
window.toggleBookDetailFavorite = toggleBookDetailFavorite;
window.searchPatternsByYyy = searchPatternsByYyy;
window.copyBookGlCode = copyBookGlCode;
window.copyBookTextValue = copyBookTextValue;
window.copyCoaCode = copyCoaCode;
