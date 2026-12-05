/**
 * js/modules/coa.js
 * ExpenseFlow v4 — Book Master GL Reference, Referensi Kode Aktivitas (YYY) & Riwayat Perubahan
 * Mempertahankan desain UI glassmorphism & kontras tabel yang sudah ada, diselaraskan 100%
 * dengan struktur 3-sheet Google Spreadsheet terbaru.
 */

const coaViewState = {
  mode: 'table',            // 'table' | 'tree' | 'codes' | 'history'
  keyword: '',
  activeBab: 'ALL',         // 'ALL' | '700' | '710' | '720' | 'PERLU_KODE'
  page: 1,
  pageSize: 25,
  codesLimit: 36,
  treeGroupLimits: {},
  expandedIds: new Set(),
  expandedTreeGroups: new Set()
};

let coaTreeCache = new Map();

let coaSearchDebounceTimer = null;

function escCoaHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Ambil daftar aktif Master GL Reference (12 kolom)
 */
function getActiveCoaFlatList() {
  if (Array.isArray(window.appState.masterGL) && window.appState.masterGL.length > 0) {
    return window.appState.masterGL;
  }
  return [];
}

/**
 * Klasifikasikan baris ke kelompok BAB utama ('700' | '710' | '720')
 */
function classifyBabBucket(row) {
  const code = String(row.glAccount || row.kategoriBab || '').trim();
  if (code.startsWith('70')) return '700';
  if (code.startsWith('71')) return '710';
  return '720';
}

function matchesBabFilter(row, babFilter) {
  if (!babFilter || babFilter === 'ALL') return true;
  if (babFilter === 'PERLU_KODE') {
    return row.statusKode !== 'LENGKAP' || !row.kodeYYY;
  }
  return classifyBabBucket(row) === babFilter;
}

/**
 * Update state & tandai Book dirty (lazy render agar tidak membebani DOM saat Book tersembunyi)
 */
function updateCoaFromData(glList) {
  if (Array.isArray(glList)) {
    window.appState.masterGL = glList;
    window.appState.masterCoa = glList;
  }
  coaViewState.page = 1;
  coaViewState.codesLimit = 36;
  coaViewState.treeGroupLimits = {};
  coaViewState.expandedIds.clear();

  const coaViewEl = document.getElementById('view-coa');
  const isCoaVisible = coaViewEl && !coaViewEl.classList.contains('hidden');
  if (isCoaVisible) {
    renderCoaView();
  } else {
    if (!window.appState.dirtyViews) window.appState.dirtyViews = {};
    window.appState.dirtyViews.coa = true;
    if (typeof updateCoaLiveStatusUi === 'function') updateCoaLiveStatusUi();
  }
}

/**
 * Router render utama halaman Book (4 Mode: Tabel Pola BPH, Hierarki GL, Kode YYY, Riwayat)
 */
function renderCoaView() {
  const container = document.getElementById('coaMainContainer');
  if (!container) return;

  if (typeof updateCoaLiveStatusUi === 'function') updateCoaLiveStatusUi();

  // Tampilkan atau sembunyikan BAB pills sesuai tab aktif
  const babPillsBar = document.getElementById('coaBabPillsBar');
  if (babPillsBar) {
    babPillsBar.classList.toggle('hidden', coaViewState.mode === 'codes' || coaViewState.mode === 'history');
  }

  if (coaViewState.mode === 'codes') {
    renderActivityCodesView(container, coaViewState.keyword);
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

/**
 * MODE 1: TABEL MASTER GL REFERENCE (12 KOLOM)
 */
function renderCoaTable(container, filterKeyword = '', babFilter = 'ALL') {
  const rawList = getActiveCoaFlatList();
  const kw = (filterKeyword || '').toLowerCase().trim();
  const kwDigits = kw.replace(/[^0-9]/g, '');

  if (rawList.length === 0) {
    container.innerHTML = `
      <div class="p-8 rounded-2xl glass-panel text-center space-y-2.5 border border-slate-200/60 dark:border-white/10">
        <div class="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mx-auto">
          <i data-lucide="refresh-cw" class="w-5 h-5 ${window.appState.coaLoading ? 'animate-spin' : ''}"></i>
        </div>
        <h4 class="text-sm font-bold text-slate-900 dark:text-white">
          ${window.appState.coaLoading ? 'Menyinkronkan Master GL Reference...' : 'Database Master GL Belum Dimuat'}
        </h4>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Klik tombol Sinkron Sheet di atas untuk menarik data terbaru dari Google Spreadsheet.
        </p>
      </div>
    `;
    return;
  }

  // Filter data
  const filtered = rawList.filter(row => {
    if (!matchesBabFilter(row, babFilter)) return false;
    if (!kw) return true;

    const hay = `${row.idPola} ${row.glAccount} ${row.namaGLAccount} ${row.kategoriBab} ${row.kodeYYY} ${row.statusKode} ${row.aktivitasInti} ${row.konteksPilihan} ${row.contohBPHRiil} ${row.catatanAuditPajak}`.toLowerCase();
    if (hay.includes(kw)) return true;
    if (kwDigits.length >= 3 && row.glAccount.includes(kwDigits)) return true;
    return false;
  });

  if (filtered.length === 0) {
    const safeKw = escCoaHtml(filterKeyword).replace(/'/g, "\\'");
    container.innerHTML = `
      <div class="p-8 text-center glass-panel rounded-2xl space-y-3 border border-slate-200/60 dark:border-white/10">
        <p class="text-xs text-slate-500 dark:text-slate-400">Kata kunci <strong>"${escCoaHtml(filterKeyword)}"</strong> belum ditemukan pada Master GL Reference.</p>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <button onclick="handleCoaSearchInput(''); const i=document.getElementById('coaFilterInput'); if(i) i.value=''; setCoaBabFilter('ALL');" class="px-3 py-1.5 rounded-xl glass-panel text-xs font-semibold hover:text-blue-500">
            Reset Filter
          </button>
          <button onclick="openContributeModal('ADD_PATTERN', { aktivitasInti: '${safeKw}' })" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>Tambah Pola Baru (Nama + NPK)</span>
          </button>
        </div>
      </div>
    `;
    return;
  }

  // Paginasi
  const totalItems = filtered.length;
  const pageSize = coaViewState.pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (coaViewState.page > totalPages) coaViewState.page = totalPages;

  const currentPage = coaViewState.page;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(totalItems, startIndex + pageSize);
  const pageItems = filtered.slice(startIndex, endIndex);

  const tableRowsHtml = pageItems.map((row, idx) => {
    const num = startIndex + idx + 1;
    const isExpanded = coaViewState.expandedIds.has(row.idPola);
    const bucket = classifyBabBucket(row);

    const babBadgeCls = bucket === '700'
      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
      : bucket === '710'
        ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'
        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';

    const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
    const yyyMeaning = hasYyy && typeof getActivityCodeDescription === 'function'
      ? getActivityCodeDescription(row.kodeYYY)
      : '';

    const yyyBadgeHtml = hasYyy
      ? `<span class="px-2 py-0.5 rounded-md font-mono font-bold text-[11px] bg-blue-600/12 text-blue-600 dark:text-blue-400 border border-blue-500/25" title="${escCoaHtml(yyyMeaning)}">${escCoaHtml(row.kodeYYY)}</span>`
      : `<button type="button" onclick="event.stopPropagation(); openEditPatternModal('${escCoaHtml(row.idPola)}')" class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors whitespace-nowrap" title="Klik untuk melengkapi Kode YYY">+ Isi YYY</button>`;

    const tax = row.catatanAuditPajak || '';
    const isObyekPph = tax.toLowerCase().includes('obyek pph') && !tax.toLowerCase().includes('bukan');
    const taxBadgeHtml = tax
      ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap border ${isObyekPph ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20'}">${escCoaHtml(tax)}</span>`
      : `<span class="text-slate-400 text-[10px]">-</span>`;

    const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");

    let expandedHtml = '';
    if (isExpanded) {
      expandedHtml = `
        <tr class="bg-blue-500/5 dark:bg-blue-500/10 border-b border-blue-500/20">
          <td colspan="7" class="p-3.5 sm:p-5">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-sans">
              <div class="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-white/10 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-slate-800 dark:text-slate-100">Konteks Pilihan & Audit</span>
                  <span class="font-mono text-[10px] text-slate-400">${escCoaHtml(row.idPola)} · Skor SAP: ${row.skorPopularitas}</span>
                </div>
                <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${escCoaHtml(row.konteksPilihan || '-')}</p>
                ${yyyMeaning ? `<p class="text-[11px] font-mono text-blue-600 dark:text-blue-400">Kode ${escCoaHtml(row.kodeYYY)}: ${escCoaHtml(yyyMeaning)}</p>` : ''}
                <p class="text-[11px] text-slate-500 font-mono">Kategori: <strong>${escCoaHtml(row.kategoriBab || '-')}</strong></p>
              </div>

              <div class="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-white/10 space-y-2 flex flex-col justify-between">
                <div class="space-y-1.5">
                  <span class="font-bold text-slate-800 dark:text-slate-100 block">Template & Contoh Teks BPH Riil</span>
                  <div class="font-mono text-[11px] text-blue-700 dark:text-blue-300 bg-blue-500/10 px-2.5 py-2 rounded-lg border border-blue-500/20 break-words">
                    ${escCoaHtml(row.contohBPHRiil || row.templateBPH || '-')}
                  </div>
                  <p class="text-[10px] font-mono text-slate-400 break-words">Template: ${escCoaHtml(row.templateBPH || '-')}</p>
                </div>

                <div class="flex items-center justify-end gap-2 pt-1.5 flex-wrap">
                  <button type="button" onclick="openEditPatternModal('${safeId}')" class="px-3 py-1.5 rounded-lg glass-panel hover:text-blue-500 text-xs font-semibold inline-flex items-center gap-1.5">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    <span>${hasYyy ? 'Edit Pola' : 'Lengkapi Kode YYY'}</span>
                  </button>
                  <button type="button" onclick="openAccountReferenceModal('${safeId}')" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5">
                    <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
                    <span>Buka Generator BPH</span>
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    return `
      <tr class="${isExpanded ? 'bg-blue-500/10 dark:bg-blue-500/15 border-b border-blue-500/30' : 'hover:bg-blue-500/5 transition-all border-b border-slate-200/40 dark:border-white/5'} cursor-pointer group" onclick="toggleCoaRowDetail('${safeId}')">
        <td class="py-2.5 sm:py-3 px-2 sm:px-3 text-center font-mono text-[11px] text-slate-400 select-none">${num}</td>

        <td class="py-2.5 sm:py-3 px-2.5 sm:px-3.5 whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <span class="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">${escCoaHtml(row.glAccount)}</span>
            <button type="button" onclick="event.stopPropagation(); copyCoaCode('${escCoaHtml(row.glAccount)}')" title="Salin GL Account" class="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-blue-500 transition-opacity">
              <i data-lucide="copy" class="w-3 h-3"></i>
            </button>
          </div>
          <span class="text-[10px] font-mono text-slate-400">${escCoaHtml(row.idPola)}</span>
        </td>

        <td class="py-2.5 sm:py-3 px-2.5 sm:px-3.5 min-w-[200px]">
          <p class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${escCoaHtml(row.aktivitasInti || row.namaGLAccount)}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[280px]">${escCoaHtml(row.namaGLAccount)}</p>
        </td>

        <td class="py-2.5 sm:py-3 px-2.5 sm:px-3.5 text-center whitespace-nowrap">
          ${yyyBadgeHtml}
        </td>

        <td class="py-2.5 sm:py-3 px-2.5 sm:px-3.5 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${babBadgeCls}">
            ${escCoaHtml(row.kategoriBab || ('BAB ' + bucket))}
          </span>
        </td>

        <td class="py-2.5 sm:py-3 px-2 sm:px-3 text-center whitespace-nowrap">
          ${taxBadgeHtml}
        </td>

        <td class="py-2.5 sm:py-3 px-2 sm:px-3 text-right whitespace-nowrap" onclick="event.stopPropagation()">
          <div class="flex items-center gap-1.5 justify-end">
            <button type="button" onclick="openAccountReferenceModal('${safeId}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-all shadow-sm active:scale-95" title="Buka Detail & Generator Teks BPH">
              BPH
            </button>
            <button type="button" onclick="openEditPatternModal('${safeId}')" class="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-black/5 dark:hover:bg-white/5 transition-all" title="Edit / Lengkapi Kode YYY">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </td>
      </tr>
      ${expandedHtml}
    `;
  }).join('');

  const paginationHtml = (totalPages > 1 || totalItems > 25) ? `
    <div class="px-3.5 sm:px-4 py-2.5 sm:py-3 border-t border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-black/5 dark:bg-white/5 text-[11px] sm:text-xs font-mono">
      <div class="text-slate-500 dark:text-slate-400">
        Menampilkan <strong class="text-slate-900 dark:text-white">${startIndex + 1}</strong> - <strong class="text-slate-900 dark:text-white">${endIndex}</strong> dari <strong class="text-slate-900 dark:text-white">${totalItems}</strong> pola
      </div>
      <div class="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
        <div class="flex items-center gap-1.5 text-slate-500">
          <span>Baris:</span>
          <select onchange="setCoaPageSize(Number(this.value))" class="glass-input px-2 py-1 rounded-lg text-xs font-mono focus:outline-none">
            <option value="25" ${pageSize === 25 ? 'selected' : ''}>25</option>
            <option value="50" ${pageSize === 50 ? 'selected' : ''}>50</option>
            <option value="100" ${pageSize === 100 ? 'selected' : ''}>100</option>
            <option value="9999" ${pageSize >= 9999 ? 'selected' : ''}>Semua</option>
          </select>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="setCoaPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled class="px-2.5 py-1 rounded-lg border border-slate-200/40 dark:border-white/5 text-slate-300 dark:text-slate-600 cursor-not-allowed"' : 'class="px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300"'}>&larr; Prev</button>
          <span class="px-2 font-bold text-slate-800 dark:text-white">${currentPage}/${totalPages}</span>
          <button onclick="setCoaPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled class="px-2.5 py-1 rounded-lg border border-slate-200/40 dark:border-white/5 text-slate-300 dark:text-slate-600 cursor-not-allowed"' : 'class="px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300"'}>Next &rarr;</button>
        </div>
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    <div class="glass-panel rounded-2xl overflow-hidden shadow-sm border border-slate-200/70 dark:border-white/10">
      <div class="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-black/5 dark:bg-white/5">
        <div class="flex items-center gap-2 text-[11px] sm:text-xs font-mono">
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span class="font-bold text-slate-800 dark:text-slate-200">Master GL Reference</span>
          <span class="text-slate-400">&bull; ${totalItems} Pola BPH</span>
        </div>
        <div class="text-[10px] sm:text-[11px] text-slate-400 font-mono">
          Tap baris untuk konteks & contoh BPH riil
        </div>
      </div>

      <div class="overflow-x-auto md:max-h-[70vh] md:overflow-y-auto custom-scrollbar">
        <table class="w-full text-left border-collapse">
          <thead class="sticky top-0 z-20 shadow-sm">
            <tr class="text-[10px] sm:text-[11px] font-mono tracking-wider select-none">
              <th class="py-3 px-2.5 text-center w-10 bg-slate-200/95 dark:bg-[#0c1322] text-slate-600 dark:text-slate-300 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">#</th>
              <th class="py-3 px-3 whitespace-nowrap bg-slate-200/95 dark:bg-[#0c1322] text-blue-700 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">GL ACCOUNT</th>
              <th class="py-3 px-3 whitespace-nowrap bg-slate-200/95 dark:bg-[#0c1322] text-slate-800 dark:text-slate-100 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">AKTIVITAS & NAMA GL</th>
              <th class="py-3 px-3 text-center whitespace-nowrap bg-slate-200/95 dark:bg-[#0c1322] text-sky-700 dark:text-sky-400 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">KODE YYY</th>
              <th class="py-3 px-3 whitespace-nowrap bg-slate-200/95 dark:bg-[#0c1322] text-indigo-700 dark:text-indigo-400 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">KATEGORI BAB</th>
              <th class="py-3 px-3 text-center whitespace-nowrap bg-slate-200/95 dark:bg-[#0c1322] text-amber-700 dark:text-amber-400 border-b-2 border-blue-600 dark:border-blue-500 border-r border-slate-300/70 dark:border-white/10 font-bold">PAJAK / AUDIT</th>
              <th class="py-3 px-3 text-right whitespace-nowrap w-24 bg-slate-200/95 dark:bg-[#0c1322] text-slate-700 dark:text-slate-300 border-b-2 border-blue-600 dark:border-blue-500 font-bold">AKSI</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200/40 dark:divide-white/5 font-sans">
            ${tableRowsHtml}
          </tbody>
        </table>
      </div>
      ${paginationHtml}
    </div>
  `;
}

function buildCoaTreeCardsHtml(grpId, items) {
  const limit = coaViewState.treeGroupLimits[grpId] || 24;
  const visible = items.slice(0, limit);
  const remaining = items.length - visible.length;

  const cardsHtml = visible.map(row => {
    const safeId = escCoaHtml(row.idPola).replace(/'/g, "\\'");
    const hasYyy = row.kodeYYY && row.kodeYYY.length === 3;
    return `
      <div class="coa-virtual-card p-3.5 rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/70 dark:border-white/10 hover:border-blue-500/45 transition-colors flex flex-col justify-between gap-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-md bg-blue-600/10 text-blue-600 dark:text-blue-400 font-mono font-bold text-xs border border-blue-500/20">${escCoaHtml(row.glAccount)}</span>
            ${hasYyy
              ? `<span class="px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 font-mono font-bold text-[10px]">${escCoaHtml(row.kodeYYY)}</span>`
              : `<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-mono font-bold text-[10px]">Perlu YYY</span>`}
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <button type="button" onclick="openEditPatternModal('${safeId}')" class="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-400 hover:text-blue-500" title="Edit / Lengkapi YYY">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="openAccountReferenceModal('${safeId}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold">
              Detail BPH
            </button>
          </div>
        </div>
        <div>
          <h4 class="font-bold text-xs text-slate-900 dark:text-white">${escCoaHtml(row.aktivitasInti)}</h4>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${escCoaHtml(row.namaGLAccount)}</p>
        </div>
        ${row.contohBPHRiil ? `<div class="font-mono text-[10px] text-blue-600 dark:text-blue-400 bg-blue-500/5 px-2 py-1 rounded border border-blue-500/15 truncate">${escCoaHtml(row.contohBPHRiil)}</div>` : ''}
      </div>
    `;
  }).join('');

  const loadMoreHtml = remaining > 0 ? `
    <div class="md:col-span-2 flex justify-center pt-1">
      <button type="button" onclick="loadMoreCoaTreeGroup('${grpId}')" class="min-h-[40px] px-4 py-2 rounded-xl glass-panel text-xs font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500/40">
        Muat ${Math.min(24, remaining)} pola lainnya (sisa ${remaining})
      </button>
    </div>
  ` : '';

  return cardsHtml + loadMoreHtml;
}

function loadMoreCoaTreeGroup(grpId) {
  coaViewState.treeGroupLimits[grpId] = (coaViewState.treeGroupLimits[grpId] || 24) + 24;
  const panel = document.getElementById(`panel-${grpId}`);
  const items = coaTreeCache.get(grpId);
  if (panel && items) {
    panel.innerHTML = buildCoaTreeCardsHtml(grpId, items);
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(panel);
  }
}

/**
 * MODE 2: HIERARKI DIKELOMPOKKAN BERDASARKAN KATEGORI BAB & GL ACCOUNT (LAZY VIRTUALIZED)
 */
function renderCoaTree(container, filterKeyword = '', babFilter = 'ALL') {
  const rawList = getActiveCoaFlatList();
  const kw = (filterKeyword || '').toLowerCase().trim();
  const kwDigits = kw.replace(/[^0-9]/g, '');

  const filtered = rawList.filter(row => {
    if (!matchesBabFilter(row, babFilter)) return false;
    if (!kw) return true;
    const hay = `${row.idPola} ${row.glAccount} ${row.namaGLAccount} ${row.kategoriBab} ${row.kodeYYY} ${row.aktivitasInti} ${row.konteksPilihan}`.toLowerCase();
    return hay.includes(kw) || (kwDigits.length >= 3 && row.glAccount.includes(kwDigits));
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-8 text-center text-xs text-slate-400 glass-panel rounded-2xl">Tidak ada pola GL yang cocok dengan filter yang dipilih.</div>`;
    return;
  }

  const catMap = new Map();
  filtered.forEach(row => {
    const catKey = row.kategoriBab || `BAB ${classifyBabBucket(row)}`;
    if (!catMap.has(catKey)) catMap.set(catKey, []);
    catMap.get(catKey).push(row);
  });

  const sortedCats = Array.from(catMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  coaTreeCache = new Map();

  const html = sortedCats.map(([catName, items], idx) => {
    const grpId = `grp_${idx}`;
    coaTreeCache.set(grpId, items);
    const isOpen = kw !== '' || coaViewState.expandedTreeGroups.has(grpId) || idx === 0;
    const bucket = classifyBabBucket(items[0]);
    const accentDot = bucket === '700' ? 'bg-emerald-500' : bucket === '710' ? 'bg-violet-500' : 'bg-blue-500';

    return `
      <div class="rounded-2xl glass-panel border border-slate-200/70 dark:border-white/10 overflow-hidden">
        <button type="button" onclick="toggleSubBabAccordion('${grpId}')" class="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full ${accentDot} flex-shrink-0"></span>
            <span class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">${escCoaHtml(catName)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-300 flex-shrink-0">${items.length} pola</span>
          </div>
          <i id="chevron-${grpId}" data-lucide="chevron-down" class="w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-blue-500' : ''}"></i>
        </button>

        <div id="panel-${grpId}" data-rendered="${isOpen ? '1' : '0'}" class="${isOpen ? '' : 'hidden'} p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 border-t border-slate-200/60 dark:border-white/10 bg-black/[0.02] dark:bg-black/20">
          ${isOpen ? buildCoaTreeCardsHtml(grpId, items) : ''}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="space-y-3 pb-6">${html}</div>`;
}

/**
 * MODE 3: REFERENSI KODE AKTIVITAS (88+ KODE YYY TAB BUDGET — O(N) + WINDOWED)
 */
function renderActivityCodesView(container, filterKeyword = '') {
  const codes = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];
  const kw = (filterKeyword || '').toLowerCase().trim();

  const filtered = codes.filter(c =>
    !kw || c.kodeYYY.toLowerCase().includes(kw) || c.keteranganAktivitas.toLowerCase().includes(kw)
  );

  // Single O(N) pass to count Master GL usage per Kode_YYY
  const usageMap = new Map();
  (window.appState.masterGL || []).forEach(r => {
    if (r.kodeYYY) usageMap.set(r.kodeYYY, (usageMap.get(r.kodeYYY) || 0) + 1);
  });

  const limit = kw ? filtered.length : (coaViewState.codesLimit || 36);
  const visible = filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;

  container.innerHTML = `
    <div class="space-y-3 pb-6">
      <div class="p-3.5 sm:px-5 rounded-2xl glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2 text-xs font-mono">
          <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
          <span class="font-bold text-slate-900 dark:text-white">Referensi Kode Aktivitas (YYY)</span>
          <span class="text-slate-400">&bull; ${filtered.length} Kode Resmi</span>
        </div>
        <button type="button" onclick="openContributeModal('ADD_ACTIVITY')" class="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>Tambah Kode YYY Baru</span>
        </button>
      </div>

      ${filtered.length === 0 ? `
        <div class="p-8 text-center glass-panel rounded-2xl text-xs text-slate-400">
          Tidak ada kode aktivitas yang cocok dengan "${escCoaHtml(filterKeyword)}".
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${visible.map(item => {
            const safeCode = escCoaHtml(item.kodeYYY).replace(/'/g, "\\'");
            const usageCount = usageMap.get(item.kodeYYY) || 0;
            return `
              <button type="button" onclick="searchPatternsByYyy('${safeCode}')" class="coa-virtual-card min-h-[60px] p-3.5 rounded-2xl glass-panel saas-card text-left flex items-center justify-between gap-3 group">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="px-2.5 py-1.5 rounded-xl font-mono font-extrabold text-xs bg-blue-600/12 text-blue-600 dark:text-blue-400 border border-blue-500/25 flex-shrink-0">
                    ${escCoaHtml(item.kodeYYY)}
                  </span>
                  <div class="min-w-0">
                    <p class="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">${escCoaHtml(item.keteranganAktivitas)}</p>
                    <p class="text-[10px] font-mono text-slate-400 mt-0.5">${usageCount} pola di Master GL</p>
                  </div>
                </div>
                <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 group-hover:text-blue-500 flex-shrink-0"></i>
              </button>
            `;
          }).join('')}
        </div>
        ${remaining > 0 ? `
          <div class="flex justify-center pt-1">
            <button type="button" onclick="loadMoreActivityCodes()" class="min-h-[44px] px-4 py-2 rounded-xl glass-panel text-xs font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500/40">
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
  const inp = document.getElementById('coaFilterInput');
  if (inp) inp.value = kodeYYY;
  setCoaViewMode('table');
}

/**
 * MODE 4: RIWAYAT KONTRIBUSI & AUDIT LOG (Log_Kontribusi_BPH — Nama & NPK)
 */
function renderContributionHistoryView(container, filterKeyword = '') {
  const logs = Array.isArray(window.appState.contributionHistory) ? window.appState.contributionHistory : [];
  const kw = (filterKeyword || '').toLowerCase().trim();

  const filtered = logs.filter(l =>
    !kw || `${l.idLog} ${l.namaKontributor} ${l.npk} ${l.jenisAksi} ${l.idTarget} ${l.glAccount} ${l.kodeYYY} ${l.ringkasanPerubahan}`.toLowerCase().includes(kw)
  );

  const actionBadges = {
    TAMBAH_POLA_BPH: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    LENGKAPI_KODE_YYY: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25',
    EDIT_POLA_BPH: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
    TAMBAH_KODE_AKTIVITAS: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
    EDIT_KODE_AKTIVITAS: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25'
  };

  container.innerHTML = `
    <div class="space-y-3 pb-6">
      <div class="p-3.5 sm:px-5 rounded-2xl glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2 text-xs font-mono">
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span class="font-bold text-slate-900 dark:text-white">Riwayat Kontribusi (Log_Kontribusi_BPH)</span>
          <span class="text-slate-400">&bull; ${filtered.length} Log</span>
        </div>
        <button type="button" onclick="openContributeModal('ADD_PATTERN')" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>Tambah Kontribusi</span>
        </button>
      </div>

      ${filtered.length === 0 ? `
        <div class="p-8 text-center glass-panel rounded-2xl space-y-2 border border-slate-200/60 dark:border-white/10">
          <div class="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mx-auto">
            <i data-lucide="history" class="w-5 h-5"></i>
          </div>
          <h4 class="font-bold text-sm text-slate-900 dark:text-white">Belum Ada Riwayat Perubahan</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Setiap penambahan akun GL, pola BPH, atau kode aktivitas YYY dengan Nama & NPK akan tercatat otomatis di sini secara transparan.
          </p>
        </div>
      ` : `
        <div class="space-y-2.5">
          ${filtered.map(log => {
            const bCls = actionBadges[log.jenisAksi] || 'bg-slate-500/10 text-slate-500 border-slate-500/20';
            return `
              <div class="p-4 rounded-2xl glass-panel border border-slate-200/60 dark:border-white/10 space-y-2">
                <div class="flex items-start justify-between flex-wrap gap-2">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] border ${bCls}">${escCoaHtml(log.jenisAksi)}</span>
                    <span class="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">${escCoaHtml(log.idTarget)}</span>
                    ${log.glAccount ? `<span class="font-mono text-[10px] text-slate-400">GL ${escCoaHtml(log.glAccount)}</span>` : ''}
                  </div>
                  <span class="font-mono text-[10px] text-slate-400">${escCoaHtml(log.timestamp)} WIB</span>
                </div>

                <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">${escCoaHtml(log.ringkasanPerubahan)}</p>
                ${log.alasanCatatan ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 italic">"${escCoaHtml(log.alasanCatatan)}"</p>` : ''}

                <div class="pt-2 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between flex-wrap gap-2 text-[11px]">
                  <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <i data-lucide="user-check" class="w-3.5 h-3.5 text-emerald-500"></i>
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
// VIEW CONTROLS & EVENT HANDLERS
// ==============================================================================

function setCoaViewMode(mode) {
  coaViewState.mode = mode;

  const modes = [
    { key: 'table', id: 'coaBtnViewTable' },
    { key: 'tree', id: 'coaBtnViewTree' },
    { key: 'codes', id: 'coaBtnViewCodes' },
    { key: 'history', id: 'coaBtnViewHistory' }
  ];

  modes.forEach(m => {
    const btn = document.getElementById(m.id);
    if (!btn) return;
    if (m.key === mode) {
      btn.className = 'justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 bg-blue-600 text-white shadow-sm whitespace-nowrap';
    } else {
      btn.className = 'justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap';
    }
  });

  renderCoaView();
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
        ? 'coa-bab-pill px-2.5 sm:px-3 py-1 rounded-lg text-[11px] font-semibold border transition-all bg-amber-500 text-white border-amber-500 shadow-sm whitespace-nowrap'
        : 'coa-bab-pill px-2.5 sm:px-3 py-1 rounded-lg text-[11px] font-semibold border transition-all bg-blue-600 text-white border-blue-600 shadow-sm whitespace-nowrap';
    } else {
      el.className = 'coa-bab-pill px-2.5 sm:px-3 py-1 rounded-lg text-[11px] font-semibold border transition-all bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200/60 dark:border-white/10 hover:border-blue-500/50 whitespace-nowrap';
    }
  });

  if (coaViewState.mode === 'codes' || coaViewState.mode === 'history') {
    setCoaViewMode('table');
    return;
  }

  renderCoaView();
}

function handleCoaSearchInput(val) {
  if (coaSearchDebounceTimer) clearTimeout(coaSearchDebounceTimer);
  coaSearchDebounceTimer = setTimeout(() => {
    coaViewState.keyword = val;
    coaViewState.page = 1;
    renderCoaView();
  }, 160);
}

function filterCoaTree(val) {
  handleCoaSearchInput(val);
}

function setCoaPage(newPage) {
  if (newPage < 1) return;
  coaViewState.page = newPage;
  renderCoaView();
  document.getElementById('coaMainContainer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setCoaPageSize(newSize) {
  coaViewState.pageSize = newSize;
  coaViewState.page = 1;
  renderCoaView();
}

function toggleCoaRowDetail(idPola) {
  if (coaViewState.expandedIds.has(idPola)) {
    coaViewState.expandedIds.delete(idPola);
  } else {
    coaViewState.expandedIds.add(idPola);
  }
  renderCoaView();
}

function toggleSubBabAccordion(grpId) {
  const willOpen = !coaViewState.expandedTreeGroups.has(grpId);
  if (willOpen) coaViewState.expandedTreeGroups.add(grpId);
  else coaViewState.expandedTreeGroups.delete(grpId);

  const panel = document.getElementById(`panel-${grpId}`);
  const chevron = document.getElementById(`chevron-${grpId}`);
  if (panel) {
    if (willOpen && panel.dataset.rendered !== '1') {
      const items = coaTreeCache.get(grpId);
      if (items) {
        panel.innerHTML = buildCoaTreeCardsHtml(grpId, items);
        panel.dataset.rendered = '1';
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(panel);
      }
    }
    panel.classList.toggle('hidden', !willOpen);
  }
  if (chevron) {
    chevron.classList.toggle('rotate-180', willOpen);
    chevron.classList.toggle('text-blue-500', willOpen);
  }
}

function copyCoaCode(code) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      if (typeof showToast === 'function') showToast(`GL Account ${code} disalin ke clipboard!`, 'success');
    }).catch(() => {});
  }
}

// Expose globally
window.coaViewState = coaViewState;
window.getActiveCoaFlatList = getActiveCoaFlatList;
window.classifyBabBucket = classifyBabBucket;
window.updateCoaFromData = updateCoaFromData;
window.renderCoaView = renderCoaView;
window.renderCoaTable = renderCoaTable;
window.renderCoaTree = renderCoaTree;
window.loadMoreCoaTreeGroup = loadMoreCoaTreeGroup;
window.loadMoreActivityCodes = loadMoreActivityCodes;
window.setCoaViewMode = setCoaViewMode;
window.setCoaBabFilter = setCoaBabFilter;
window.handleCoaSearchInput = handleCoaSearchInput;
window.filterCoaTree = filterCoaTree;
window.setCoaPage = setCoaPage;
window.setCoaPageSize = setCoaPageSize;
window.toggleCoaRowDetail = toggleCoaRowDetail;
window.toggleSubBabAccordion = toggleSubBabAccordion;
window.searchPatternsByYyy = searchPatternsByYyy;
window.copyCoaCode = copyCoaCode;
