/**
 * js/modules/dashboard.js
 * ExpenseFlow Astra Daihatsu Lampung — Knowledge Workspace Dashboard Controller
 * Mengelola:
 * 1. Knowledge Overview Bento Grid (data aktual Master COA & Catatan Pribadi + Skeleton Loading)
 * 2. Account Directory Counts & Navigasi BAB (700, 710, 720)
 * 3. My Workspace Unified Tabs (Favorit, Terakhir Dibuka, Catatan Pekerjaan)
 * Tanpa data dummy, tanpa grafik transaksi, 100% Knowledge Workspace.
 */

function escapeDashHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Hitung statistik aktual langsung dari Master COA yang termuat
 */
function computeMasterCoaMetrics() {
  const flatList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const isLoading = Boolean(window.appState.coaLoading) && flatList.length === 0;

  if (flatList.length === 0) {
    return {
      isLoading,
      hasData: false,
      totalAccounts: 0,
      uniqueBabs: 0,
      count700: 0,
      count710: 0,
      count720: 0
    };
  }

  const leafAccounts = (typeof getAllLeafAccounts === 'function') ? getAllLeafAccounts() : [];
  const sourceList = leafAccounts.length > 0 ? leafAccounts : flatList;

  const babSet = new Set();
  let count700 = 0;
  let count710 = 0;
  let count720 = 0;

  sourceList.forEach(item => {
    const babCode = String(item.groupCode || item.kodeBab || item.code || item.kodeCOA || '').trim();
    if (!babCode) return;

    if (babCode.startsWith('70')) {
      babSet.add('700');
      count700++;
    } else if (babCode.startsWith('71')) {
      babSet.add('710');
      count710++;
    } else {
      babSet.add('720');
      count720++;
    }
  });

  return {
    isLoading: false,
    hasData: true,
    totalAccounts: flatList.length,
    leafCount: leafAccounts.length,
    uniqueBabs: babSet.size,
    count700,
    count710,
    count720
  };
}

/**
 * Render seluruh komponen dinamis Dashboard Knowledge Workspace
 */
function renderDashboard() {
  const metrics = computeMasterCoaMetrics();
  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const activeNotesCount = notes.filter(n => !n.done).length;

  // 1. Hero & Sidebar Master Status
  const heroStatus = document.getElementById('heroMasterStatus');
  const sidebarSub = document.getElementById('sidebarMasterSubtitle');
  if (heroStatus) {
    if (metrics.hasData) {
      heroStatus.textContent = `${formatNumber(metrics.totalAccounts)} Baris COA`;
    } else if (metrics.isLoading) {
      heroStatus.textContent = 'Menyinkronkan...';
    } else {
      heroStatus.textContent = 'Siap Sinkronisasi';
    }
  }
  if (sidebarSub) {
    sidebarSub.textContent = metrics.hasData
      ? `${formatNumber(metrics.totalAccounts)} Baris · Sinkron`
      : (metrics.isLoading ? 'Menyinkronkan Sheet...' : 'Menunggu Sinkronisasi');
  }

  // 2. Knowledge Overview Bento Grid
  const elCatCount = document.getElementById('overviewCategoryCount');
  const elCatMeta = document.getElementById('overviewCategoryMeta');
  const elCoaCount = document.getElementById('overviewCoaCount');
  const elCoaMeta = document.getElementById('overviewCoaMeta');
  const elNotesCount = document.getElementById('overviewNotesCount');
  const elNotesMeta = document.getElementById('overviewNotesMeta');

  if (elCatCount) {
    if (metrics.isLoading) {
      elCatCount.innerHTML = '<span class="inline-block w-14 h-5 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      elCatCount.textContent = `${metrics.uniqueBabs} BAB`;
    } else {
      elCatCount.textContent = '3 BAB';
    }
  }
  if (elCatMeta) {
    elCatMeta.textContent = '700 · 710 · 720';
  }

  if (elCoaCount) {
    if (metrics.isLoading) {
      elCoaCount.innerHTML = '<span class="inline-block w-20 h-5 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      elCoaCount.textContent = `${formatNumber(metrics.totalAccounts)} Akun`;
    } else {
      elCoaCount.textContent = 'Belum Dimuat';
    }
  }
  if (elCoaMeta) {
    elCoaMeta.textContent = metrics.hasData ? 'SO 2021 · Live Sheet' : 'Klik untuk sinkron';
  }

  if (elNotesCount) {
    elNotesCount.textContent = `${notes.length} Catatan`;
  }
  if (elNotesMeta) {
    elNotesMeta.textContent = activeNotesCount > 0
      ? `${activeNotesCount} pengingat aktif`
      : 'Pengingat & memo harian';
  }

  // 3. Account Directory Live Counts
  const el700 = document.getElementById('dirCount700');
  const el710 = document.getElementById('dirCount710');
  const el720 = document.getElementById('dirCount720');

  const renderDirCount = (el, count) => {
    if (!el) return;
    if (metrics.isLoading) {
      el.innerHTML = '<span class="inline-block w-16 h-3.5 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      el.textContent = `${formatNumber(count)} akun`;
    } else {
      el.textContent = 'Lihat direktori';
    }
  };

  renderDirCount(el700, metrics.count700);
  renderDirCount(el710, metrics.count710);
  renderDirCount(el720, metrics.count720);

  // 4. My Workspace Compact Component
  renderMyWorkspace();
}

/**
 * Navigasi langsung ke halaman Book dengan filter BAB aktif
 */
function openDirectoryBab(bab) {
  if (typeof switchView === 'function') {
    switchView('coa');
  }
  setTimeout(() => {
    if (typeof setCoaBabFilter === 'function') {
      setCoaBabFilter(bab);
    }
  }, 40);
}

/**
 * Ganti tab aktif pada komponen My Workspace ('favorites' | 'recent' | 'notes')
 */
function setMyWorkspaceTab(tabKey) {
  window.appState.activeWorkspaceTab = tabKey;

  const tabs = ['favorites', 'recent', 'notes'];
  tabs.forEach(t => {
    const btn = document.getElementById(`wsTab-${t}`);
    if (!btn) return;
    if (t === tabKey) {
      btn.className = 'px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-600 text-white shadow-sm flex items-center gap-1.5 whitespace-nowrap transition-all';
    } else {
      btn.className = 'px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap transition-all';
    }
  });

  renderMyWorkspace();
}

/**
 * Render isi komponen My Workspace secara ringkas (tanpa kartu kosong besar)
 */
function renderMyWorkspace() {
  const container = document.getElementById('myWorkspaceBody');
  if (!container) return;

  const favorites = Array.isArray(window.appState.favorites) ? window.appState.favorites : [];
  const recent = Array.isArray(window.appState.recentAccounts) ? window.appState.recentAccounts : [];
  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const activeTab = window.appState.activeWorkspaceTab || 'favorites';

  // Sync badge counters
  const bFav = document.getElementById('wsBadge-favorites');
  const bRec = document.getElementById('wsBadge-recent');
  const bNot = document.getElementById('wsBadge-notes');
  if (bFav) bFav.textContent = favorites.length;
  if (bRec) bRec.textContent = recent.length;
  if (bNot) bNot.textContent = notes.length;

  // TAB 1: FAVORIT
  if (activeTab === 'favorites') {
    if (favorites.length === 0) {
      container.innerHTML = `
        <div class="px-3.5 py-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <i data-lucide="star" class="w-4 h-4 text-amber-500 flex-shrink-0"></i>
            <span>Belum ada akun favorit. Tandai bintang pada detail akun untuk akses cepat.</span>
          </div>
          <button onclick="openSearchModal()" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto whitespace-nowrap">
            Cari Akun &rarr;
          </button>
        </div>
      `;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        ${favorites.slice(0, 6).map(item => {
          const safeCode = escapeDashHtml(item.code).replace(/'/g, "\\'");
          return `
            <div onclick="openAccountReferenceModal('${safeCode}')" class="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/10 hover:border-blue-500/35 cursor-pointer transition-all flex items-center justify-between gap-2 group">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">${escapeDashHtml(item.code)}</span>
                  ${item.activityCode ? `<span class="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[9px] font-bold">${escapeDashHtml(item.activityCode)}</span>` : ''}
                </div>
                <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">${escapeDashHtml(item.name)}</p>
              </div>
              <button
                type="button"
                onclick="event.stopPropagation(); toggleFavoriteAccount('${safeCode}')"
                title="Hapus dari Favorit"
                class="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/10 flex-shrink-0"
              >
                <i data-lucide="star" class="w-3.5 h-3.5 fill-amber-400"></i>
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  // TAB 2: TERAKHIR DIBUKA
  if (activeTab === 'recent') {
    if (recent.length === 0) {
      container.innerHTML = `
        <div class="px-3.5 py-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <i data-lucide="history" class="w-4 h-4 text-blue-500 flex-shrink-0"></i>
            <span>Riwayat akun yang Anda buka dari Quick Reference, Book, atau Cari Akun akan muncul di sini.</span>
          </div>
          <button onclick="switchView('coa')" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto whitespace-nowrap">
            Buka Kamus &rarr;
          </button>
        </div>
      `;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        ${recent.slice(0, 6).map(item => {
          const safeCode = escapeDashHtml(item.code).replace(/'/g, "\\'");
          return `
            <button type="button" onclick="openAccountReferenceModal('${safeCode}')" class="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/10 hover:border-blue-500/35 text-left transition-all flex items-center justify-between gap-2 group">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">${escapeDashHtml(item.code)}</span>
                  ${item.activityCode ? `<span class="px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-600 dark:text-slate-300 font-mono text-[9px] font-bold">${escapeDashHtml(item.activityCode)}</span>` : ''}
                </div>
                <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">${escapeDashHtml(item.name)}</p>
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 group-hover:text-blue-500 flex-shrink-0"></i>
            </button>
          `;
        }).join('')}
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  // TAB 3: CATATAN PEKERJAAN
  const topNotes = [...notes]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.done !== b.done) return a.done ? 1 : -1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    })
    .slice(0, 4);

  if (topNotes.length === 0) {
    container.innerHTML = `
      <div class="px-3.5 py-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
          <i data-lucide="notebook-pen" class="w-4 h-4 text-indigo-500 flex-shrink-0"></i>
          <span>Belum ada catatan pekerjaan atau pengingat yang tersimpan.</span>
        </div>
        <button onclick="openNoteModal()" class="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto whitespace-nowrap">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>Buat Catatan</span>
        </button>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="space-y-2">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${topNotes.map(note => `
          <div onclick="openNoteModal('${note.id}')" class="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/10 hover:border-blue-500/35 cursor-pointer transition-all flex items-start justify-between gap-2.5">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                ${note.pinned ? '<i data-lucide="pin" class="w-3 h-3 text-amber-500 flex-shrink-0"></i>' : ''}
                <p class="text-xs font-bold text-slate-900 dark:text-white truncate ${note.done ? 'line-through opacity-60' : ''}">${escapeDashHtml(note.title)}</p>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeDashHtml(note.content || note.tag || 'Catatan pribadi')}</p>
            </div>
            <span class="px-2 py-0.5 rounded-md text-[9px] font-mono font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex-shrink-0">
              ${escapeDashHtml(note.tag || 'Umum')}
            </span>
          </div>
        `).join('')}
      </div>
      <div class="flex items-center justify-between pt-1">
        <button onclick="openNoteModal()" class="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>Tambah Catatan</span>
        </button>
        <button onclick="switchView('notes')" class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400">
          Lihat Semua Catatan &rarr;
        </button>
      </div>
    </div>
  `;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

// Expose globally
window.renderDashboard = renderDashboard;
window.openDirectoryBab = openDirectoryBab;
window.setMyWorkspaceTab = setMyWorkspaceTab;
window.renderMyWorkspace = renderMyWorkspace;
