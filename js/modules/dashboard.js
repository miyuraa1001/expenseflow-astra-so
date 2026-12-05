/**
 * js/modules/dashboard.js
 * ExpenseFlow v2 — Premium Enterprise SaaS Knowledge Workspace Dashboard Controller
 * Mengolah metrik aktual langsung dari 3-sheet live database tanpa data dummy:
 * - Master GL Reference (pola BPH, unique GL Accounts, validasi 9-char BPH)
 * - Referensi Kode Aktivitas (kode YYY resmi)
 * - Quick Reference personalisasi lokal (full GL + salin cepat)
 * - My Workspace (Favorit, Riwayat, Notes, Pinned Reminder & Daily Work Journal per tanggal)
 */

const QUICK_REF_ACCENT_STYLES = {
  sky: {
    iconBox: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/20',
    badge: 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/20'
  },
  amber: {
    iconBox: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20',
    badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/20'
  },
  cyan: {
    iconBox: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
    badge: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-300 border-cyan-500/20'
  },
  indigo: {
    iconBox: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    badge: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-indigo-500/20'
  },
  emerald: {
    iconBox: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
  },
  blue: {
    iconBox: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/20',
    badge: 'bg-blue-500/12 text-blue-600 dark:text-blue-300 border-blue-500/20'
  },
  violet: {
    iconBox: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/20',
    badge: 'bg-violet-500/12 text-violet-600 dark:text-violet-300 border-violet-500/20'
  },
  rose: {
    iconBox: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
    badge: 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/20'
  }
};

function escapeDashHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLocalTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSyncTimeShort(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch (e) {
    return '';
  }
}

function formatJournalShortDate(isoDate) {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short'
    }).format(d);
  } catch (e) {
    return isoDate;
  }
}

function formatJournalHeadingDate(isoDate) {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(d);
  } catch (e) {
    return isoDate;
  }
}

function computeMasterCoaMetrics() {
  const glList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const actList = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];
  const isLoading = Boolean(window.appState.coaLoading) && glList.length === 0;

  if (glList.length === 0) {
    return {
      isLoading,
      hasData: false,
      totalPatterns: 0,
      validBphCount: 0,
      pendingBphCount: 0,
      uniqueGlCount: 0,
      uniqueCategories: 0,
      activityCodeCount: actList.length,
      count700: 0,
      count710: 0,
      count720: 0,
      gl700: 0,
      gl710: 0,
      gl720: 0
    };
  }

  const uniqueGlSet = new Set();
  const uniqueCatSet = new Set();
  const glSet700 = new Set();
  const glSet710 = new Set();
  const glSet720 = new Set();
  let count700 = 0;
  let count710 = 0;
  let count720 = 0;
  let validBphCount = 0;

  glList.forEach(item => {
    if (item.glAccount) uniqueGlSet.add(item.glAccount);
    if (item.kategoriBab) uniqueCatSet.add(item.kategoriBab);

    const kodeY = String(item.kodeYYY || '').trim();
    if (item.statusKode === 'LENGKAP' && kodeY.length === 3) {
      validBphCount++;
    }

    const bucket = typeof classifyBabBucket === 'function'
      ? classifyBabBucket(item)
      : (String(item.glAccount || '').startsWith('70') ? '700' : String(item.glAccount || '').startsWith('71') ? '710' : '720');

    if (bucket === '700') {
      count700++;
      if (item.glAccount) glSet700.add(item.glAccount);
    } else if (bucket === '710') {
      count710++;
      if (item.glAccount) glSet710.add(item.glAccount);
    } else {
      count720++;
      if (item.glAccount) glSet720.add(item.glAccount);
    }
  });

  return {
    isLoading: false,
    hasData: true,
    totalPatterns: glList.length,
    validBphCount,
    pendingBphCount: Math.max(0, glList.length - validBphCount),
    uniqueGlCount: uniqueGlSet.size,
    uniqueCategories: uniqueCatSet.size,
    activityCodeCount: actList.length,
    count700,
    count710,
    count720,
    gl700: glSet700.size,
    gl710: glSet710.size,
    gl720: glSet720.size
  };
}

function renderDashboard() {
  const metrics = computeMasterCoaMetrics();
  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const activeNotesCount = notes.filter(n => !n.done).length;
  const syncMeta = window.appState.syncMeta || { state: 'idle', source: '', lastSyncedAt: null };

  // 1. Validated System Sync & BPH Status (Hero & Sidebar)
  const heroStatus = document.getElementById('heroMasterStatus');
  const heroDot = document.getElementById('heroSyncDot');
  const heroBphStatus = document.getElementById('heroBphStatus');
  const sidebarSub = document.getElementById('sidebarMasterSubtitle');
  const syncTime = formatSyncTimeShort(syncMeta.lastSyncedAt);

  if (heroDot) {
    if (syncMeta.state === 'live') {
      heroDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0';
    } else if (syncMeta.state === 'syncing') {
      heroDot.className = 'w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse flex-shrink-0';
    } else if (syncMeta.state === 'cache' || metrics.hasData) {
      heroDot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0';
    } else {
      heroDot.className = 'w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0';
    }
  }

  if (heroStatus) {
    if (syncMeta.state === 'syncing' && !metrics.hasData) {
      heroStatus.textContent = 'Menyinkronkan Sheet...';
    } else if (syncMeta.state === 'live' && metrics.hasData) {
      heroStatus.textContent = syncTime
        ? `Live ${syncTime} · ${formatNumber(metrics.totalPatterns)} Pola`
        : `Live · ${formatNumber(metrics.totalPatterns)} Pola`;
    } else if (metrics.hasData) {
      heroStatus.textContent = `Cache Lokal · ${formatNumber(metrics.totalPatterns)} Pola`;
    } else if (syncMeta.state === 'error') {
      heroStatus.textContent = 'Offline · Klik Sinkron';
    } else {
      heroStatus.textContent = 'Siap Sinkronisasi';
    }
  }

  if (heroBphStatus) {
    if (metrics.hasData) {
      heroBphStatus.textContent = `${formatNumber(metrics.validBphCount)}/${formatNumber(metrics.totalPatterns)} BPH Valid`;
    } else if (metrics.isLoading) {
      heroBphStatus.textContent = 'Memvalidasi BPH...';
    } else {
      heroBphStatus.textContent = 'Menunggu Master COA';
    }
  }

  if (sidebarSub) {
    if (syncMeta.state === 'syncing' && !metrics.hasData) {
      sidebarSub.textContent = 'Menyinkronkan Sheet...';
    } else if (metrics.hasData) {
      const modeTag = syncMeta.state === 'live' ? 'Live' : 'Cache';
      sidebarSub.textContent = `${modeTag} · ${formatNumber(metrics.totalPatterns)} Pola`;
    } else {
      sidebarSub.textContent = 'Menunggu Sinkronisasi';
    }
  }

  // 2A. Mobile Compact 3-Column Knowledge Overview (BAB | Pola COA | GL Account)
  const elMobBab = document.getElementById('mobOverviewBabCount');
  const elMobPola = document.getElementById('mobOverviewPolaCount');
  const elMobGl = document.getElementById('mobOverviewGlCount');

  if (elMobBab) {
    elMobBab.innerHTML = metrics.isLoading
      ? '<span class="inline-block w-8 h-4 skeleton-bar"></span>'
      : formatNumber(metrics.hasData ? metrics.uniqueCategories : 0);
  }
  if (elMobPola) {
    elMobPola.innerHTML = metrics.isLoading
      ? '<span class="inline-block w-10 h-4 skeleton-bar"></span>'
      : formatNumber(metrics.hasData ? metrics.totalPatterns : 0);
  }
  if (elMobGl) {
    elMobGl.innerHTML = metrics.isLoading
      ? '<span class="inline-block w-8 h-4 skeleton-bar"></span>'
      : formatNumber(metrics.hasData ? metrics.uniqueGlCount : 0);
  }

  // 2B. Desktop Compact Horizontal Knowledge Overview Metrics (3 Kartu)
  const elCatCount = document.getElementById('overviewCategoryCount');
  const elCatMeta = document.getElementById('overviewCategoryMeta');
  const elCoaCount = document.getElementById('overviewCoaCount');
  const elCoaMeta = document.getElementById('overviewCoaMeta');
  const elNotesCount = document.getElementById('overviewNotesCount');
  const elNotesMeta = document.getElementById('overviewNotesMeta');

  if (elCatCount) {
    if (metrics.isLoading) {
      elCatCount.innerHTML = '<span class="inline-block w-12 h-4 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      elCatCount.textContent = `${metrics.uniqueCategories} BAB`;
    } else {
      elCatCount.textContent = '0 BAB';
    }
  }
  if (elCatMeta) {
    elCatMeta.textContent = metrics.activityCodeCount > 0
      ? `${metrics.activityCodeCount} Kode YYY aktif`
      : '700 · 710 · 720';
  }

  if (elCoaCount) {
    if (metrics.isLoading) {
      elCoaCount.innerHTML = '<span class="inline-block w-16 h-4 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      elCoaCount.textContent = `${formatNumber(metrics.totalPatterns)} Pola`;
    } else {
      elCoaCount.textContent = 'Belum Dimuat';
    }
  }
  if (elCoaMeta) {
    elCoaMeta.textContent = metrics.hasData
      ? `${metrics.uniqueGlCount} GL · ${metrics.validBphCount} lengkap`
      : 'Klik untuk sinkron';
  }

  if (elNotesCount) {
    elNotesCount.textContent = `${notes.length} Catatan`;
  }
  if (elNotesMeta) {
    elNotesMeta.textContent = activeNotesCount > 0
      ? `${activeNotesCount} pengingat aktif`
      : 'Memo & pengingat lokal';
  }

  // 3. Quick Reference Grid (Full GL Account + 1-Click Copy + Personalizable)
  renderQuickReferenceGrid();

  // 4. Account Directory Live Counts (Patterns + Unique GL)
  const renderDirCount = (el, count, glCount) => {
    if (!el) return;
    if (metrics.isLoading) {
      el.innerHTML = '<span class="inline-block w-16 h-3.5 skeleton-bar align-middle"></span>';
    } else if (metrics.hasData) {
      el.textContent = `${formatNumber(count)} pola · ${glCount} GL`;
    } else {
      el.textContent = 'Belum dimuat';
    }
  };

  renderDirCount(document.getElementById('dirCount700'), metrics.count700, metrics.gl700);
  renderDirCount(document.getElementById('dirCount710'), metrics.count710, metrics.gl710);
  renderDirCount(document.getElementById('dirCount720'), metrics.count720, metrics.gl720);
  renderDirCount(document.getElementById('mobDirCount700'), metrics.count700, metrics.gl700);
  renderDirCount(document.getElementById('mobDirCount710'), metrics.count710, metrics.gl710);
  renderDirCount(document.getElementById('mobDirCount720'), metrics.count720, metrics.gl720);

  // 5. My Workspace + Pinned Reminder + Daily Work Journal (Desktop & Mobile)
  renderMyWorkspace();
  renderPinnedReminders();
  renderDailyWorkJournal();
  renderMobileWorkspaceSummary();
}

/**
 * Render 6+ Kartu Quick Reference dengan Nomor Akun Lengkap (tanpa truncation) & Tombol Salin
 */
function renderQuickReferenceGrid() {
  const grid = document.getElementById('quickReferenceGrid');
  if (!grid || typeof getQuickReferenceItems !== 'function') return;

  const items = getQuickReferenceItems();
  grid.innerHTML = items.map(item => {
    const accent = QUICK_REF_ACCENT_STYLES[item.accent] || QUICK_REF_ACCENT_STYLES.blue;
    const safeKey = escapeDashHtml(item.key).replace(/'/g, "\\'");
    const safeCoa = escapeDashHtml(item.coa).replace(/'/g, "\\'");
    const actBadge = item.activityCode
      ? `<span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold border ${accent.badge} flex-shrink-0">${escapeDashHtml(item.activityCode)}</span>`
      : '';

    return `
      <div
        role="button"
        tabindex="0"
        onclick="openQuickReference('${safeKey}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openQuickReference('${safeKey}');}"
        class="qr-carousel-card p-3 rounded-[16px] sm:rounded-2xl glass-panel saas-card text-left flex flex-col justify-between gap-2 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-blue-500/40"
      >
        <!-- Row 1 (Mobile: Icon + Kode YYY | Desktop: Icon + Name + Kode YYY) -->
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl border ${accent.iconBox} flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <i data-lucide="${escapeDashHtml(item.icon || 'bookmark')}" class="w-3.5 h-3.5 sm:w-4 sm:h-4"></i>
            </div>
            <p class="hidden sm:block text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
              ${escapeDashHtml(item.label)}
            </p>
          </div>
          ${actBadge}
        </div>

        <!-- Row 2 (Mobile: Full Un-truncated Account Name) -->
        <p class="sm:hidden text-[13.5px] font-bold text-slate-900 dark:text-white leading-snug break-words">
          ${escapeDashHtml(item.label)}
        </p>

        <!-- Row 3: Full Un-truncated GL Number + Dedicated Copy Button -->
        <div class="pt-1.5 sm:pt-2 border-t border-slate-200/50 dark:border-white/[0.07] flex items-center justify-between gap-1">
          <span class="qr-mobile-gl font-mono text-[11px] font-semibold tracking-tight text-slate-600 dark:text-slate-300 whitespace-nowrap select-all">
            ${escapeDashHtml(item.coa)}
          </span>
          <button
            type="button"
            onclick="copyQuickRefAccount('${safeCoa}', this, event)"
            title="Salin nomor akun ${escapeDashHtml(item.coa)}"
            aria-label="Salin nomor akun ${escapeDashHtml(item.coa)}"
            class="w-9 h-9 -mr-2 -my-1.5 sm:w-7 sm:h-7 sm:-mr-1 sm:my-0 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-500/10 flex items-center justify-center transition-colors flex-shrink-0 active:scale-90"
          >
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(grid);
  if (typeof initQuickRefCarousel === 'function') initQuickRefCarousel();
}

function openDirectoryBab(bab) {
  if (typeof switchView === 'function') switchView('coa');
  setTimeout(() => {
    if (typeof setCoaBabFilter === 'function') setCoaBabFilter(bab);
  }, 40);
}

function setMyWorkspaceTab(tabKey) {
  window.appState.activeWorkspaceTab = tabKey;

  const tabs = ['favorites', 'recent', 'notes'];
  tabs.forEach(t => {
    const btn = document.getElementById(`wsTab-${t}`);
    if (!btn) return;
    if (t === tabKey) {
      btn.className = 'px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-600 text-white shadow-sm flex items-center justify-center gap-1 whitespace-nowrap transition-all';
    } else {
      btn.className = 'px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1 whitespace-nowrap transition-all';
    }
  });

  renderMyWorkspace();
}

function renderMyWorkspace() {
  if (typeof renderMobileWorkspaceSummary === 'function') renderMobileWorkspaceSummary();
  const container = document.getElementById('myWorkspaceBody');
  if (!container) return;

  const favorites = Array.isArray(window.appState.favorites) ? window.appState.favorites : [];
  const recent = Array.isArray(window.appState.recentAccounts) ? window.appState.recentAccounts : [];
  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const activeTab = window.appState.activeWorkspaceTab || 'favorites';

  const bFav = document.getElementById('wsBadge-favorites');
  const bRec = document.getElementById('wsBadge-recent');
  const bNot = document.getElementById('wsBadge-notes');
  if (bFav) bFav.textContent = favorites.length;
  if (bRec) bRec.textContent = recent.length;
  if (bNot) bNot.textContent = notes.length;

  if (activeTab === 'favorites') {
    if (favorites.length === 0) {
      container.innerHTML = `
        <div class="px-3 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.07] flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
            <i data-lucide="star" class="w-3.5 h-3.5 text-amber-500 flex-shrink-0"></i>
            <span class="truncate text-[11px]">Belum ada akun favorit tersimpan.</span>
          </div>
          <button type="button" onclick="openSearchModal()" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap flex-shrink-0">
            Cari &rarr;
          </button>
        </div>
      `;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
      return;
    }

    container.innerHTML = `
      <div class="space-y-1.5">
        ${favorites.slice(0, 4).map(item => {
          const safeTarget = escapeDashHtml(item.idPola || item.code).replace(/'/g, "\\'");
          const safeCode = escapeDashHtml(item.code).replace(/'/g, "\\'");
          return `
            <div onclick="openAccountReferenceModal('${safeTarget}')" class="px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/[0.08] hover:border-blue-500/35 cursor-pointer transition-all flex items-center justify-between gap-2 group">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono font-bold text-[11px] text-blue-600 dark:text-blue-400">${escapeDashHtml(item.code)}</span>
                  ${item.activityCode ? `<span class="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-300 font-mono text-[9px] font-bold">${escapeDashHtml(item.activityCode)}</span>` : ''}
                </div>
                <p class="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">${escapeDashHtml(item.name)}</p>
              </div>
              <button type="button" onclick="event.stopPropagation(); toggleFavoriteAccount('${safeCode}')" title="Hapus dari Favorit" class="p-1 rounded-lg text-amber-400 hover:bg-amber-500/10 flex-shrink-0">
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

  if (activeTab === 'recent') {
    if (recent.length === 0) {
      container.innerHTML = `
        <div class="px-3 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.07] flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
            <i data-lucide="history" class="w-3.5 h-3.5 text-blue-500 flex-shrink-0"></i>
            <span class="truncate text-[11px]">Riwayat akun dibuka tampil di sini.</span>
          </div>
          <button type="button" onclick="switchView('coa')" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap flex-shrink-0">
            Book &rarr;
          </button>
        </div>
      `;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
      return;
    }

    container.innerHTML = `
      <div class="space-y-1.5">
        ${recent.slice(0, 4).map(item => {
          const safeTarget = escapeDashHtml(item.idPola || item.code).replace(/'/g, "\\'");
          return `
            <button type="button" onclick="openAccountReferenceModal('${safeTarget}')" class="w-full px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/[0.08] hover:border-blue-500/35 text-left transition-all flex items-center justify-between gap-2 group">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono font-bold text-[11px] text-blue-600 dark:text-blue-400">${escapeDashHtml(item.code)}</span>
                  ${item.activityCode ? `<span class="px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-600 dark:text-slate-300 font-mono text-[9px] font-bold">${escapeDashHtml(item.activityCode)}</span>` : ''}
                </div>
                <p class="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">${escapeDashHtml(item.name)}</p>
              </div>
              <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 flex-shrink-0"></i>
            </button>
          `;
        }).join('')}
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  const topNotes = [...notes]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.done !== b.done) return a.done ? 1 : -1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    })
    .slice(0, 3);

  if (topNotes.length === 0) {
    container.innerHTML = `
      <div class="px-3 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.07] flex items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
          <i data-lucide="notebook-pen" class="w-3.5 h-3.5 text-indigo-500 flex-shrink-0"></i>
          <span class="truncate text-[11px]">Belum ada catatan tersimpan.</span>
        </div>
        <button type="button" onclick="openNoteModal()" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap flex-shrink-0">
          + Buat
        </button>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="space-y-1.5">
      ${topNotes.map(note => `
        <div onclick="openNoteModal('${note.id}')" class="px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-blue-500/10 border border-slate-200/60 dark:border-white/[0.08] hover:border-blue-500/35 cursor-pointer transition-all flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              ${note.pinned ? '<i data-lucide="pin" class="w-3 h-3 text-amber-500 flex-shrink-0"></i>' : ''}
              <p class="text-[11px] font-bold text-slate-900 dark:text-white truncate ${note.done ? 'line-through opacity-60' : ''}">${escapeDashHtml(note.title)}</p>
            </div>
            <p class="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeDashHtml(note.content || note.tag || 'Catatan pribadi')}</p>
          </div>
          <span class="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex-shrink-0">
            ${escapeDashHtml(note.tag || 'Umum')}
          </span>
        </div>
      `).join('')}
      <div class="flex items-center justify-end pt-0.5">
        <button type="button" onclick="switchView('notes')" class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline">
          Semua Catatan &rarr;
        </button>
      </div>
    </div>
  `;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container);
}

/**
 * Render Pinned Reminder di bawah My Workspace Tabs
 * Mengambil langsung dari catatan pribadi yang disematkan (pinned) atau memiliki tanggal pengingat aktif.
 */
function renderPinnedReminders() {
  const container = document.getElementById('pinnedReminderBody');
  const countBadge = document.getElementById('pinnedReminderCount');
  if (!container) return;

  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const todayStr = getLocalTodayIso();

  const reminders = notes
    .filter(n => !n.done && (n.pinned || Boolean(n.reminderDate)))
    .sort((a, b) => {
      const aOverdue = a.reminderDate && a.reminderDate < todayStr ? 1 : 0;
      const bOverdue = b.reminderDate && b.reminderDate < todayStr ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;

      const aToday = a.reminderDate === todayStr ? 1 : 0;
      const bToday = b.reminderDate === todayStr ? 1 : 0;
      if (aToday !== bToday) return bToday - aToday;

      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.reminderDate && b.reminderDate) return a.reminderDate.localeCompare(b.reminderDate);
      if (a.reminderDate) return -1;
      if (b.reminderDate) return 1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });

  if (countBadge) {
    countBadge.textContent = reminders.length;
  }

  if (reminders.length === 0) {
    container.innerHTML = `
      <div class="px-3 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.07] flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
          <i data-lucide="bell-ring" class="w-3.5 h-3.5 text-amber-500 flex-shrink-0"></i>
          <span class="text-[11px] truncate">Belum ada pengingat disematkan.</span>
        </div>
        <button type="button" onclick="openQuickPinnedReminder()" class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap flex-shrink-0">
          + Sematkan
        </button>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="space-y-1.5">
      ${reminders.slice(0, 3).map(item => {
        const overdue = item.reminderDate && item.reminderDate < todayStr;
        const dueToday = item.reminderDate === todayStr;
        const dueCls = overdue
          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25'
          : dueToday
            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/25'
            : 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20';
        const dueLabel = item.reminderDate
          ? (overdue ? 'Terlewat' : dueToday ? 'Hari Ini' : item.reminderDate.slice(5).replace('-', '/'))
          : 'Disematkan';

        return `
          <div class="px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-amber-500/[0.07] border border-slate-200/60 dark:border-white/[0.08] transition-all flex items-center justify-between gap-2 group">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onclick="toggleNoteDone('${item.id}')"
                title="Tandai selesai"
                class="w-4 h-4 rounded-md border border-slate-300 dark:border-white/25 hover:border-emerald-500 flex items-center justify-center flex-shrink-0 transition-colors"
              >
                <i data-lucide="check" class="w-2.5 h-2.5 opacity-0 group-hover:opacity-60 text-emerald-500"></i>
              </button>
              <button type="button" onclick="openNoteModal('${item.id}')" class="min-w-0 flex-1 text-left">
                <p class="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">${escapeDashHtml(item.title)}</p>
              </button>
            </div>
            <span class="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-semibold border ${dueCls} flex-shrink-0">
              ${escapeDashHtml(dueLabel)}
            </span>
          </div>
        `;
      }).join('')}
    </div>
  `;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(container);
}

function openQuickPinnedReminder() {
  if (typeof openNoteModal === 'function') {
    openNoteModal(null, {
      tag: 'Pengingat',
      pinned: true,
      reminderDate: getLocalTodayIso()
    });
  }
}

// ==============================================================================
// DAILY WORK JOURNAL BERDASARKAN TANGGAL (LOCALSTORAGE, ZERO DUMMY DATA)
// ==============================================================================

function getActiveJournalDate() {
  if (!window.appState.activeJournalDate) {
    window.appState.activeJournalDate = getLocalTodayIso();
  }
  return window.appState.activeJournalDate;
}

function shiftJournalDate(deltaDays) {
  const current = getActiveJournalDate();
  const d = new Date(current + 'T00:00:00');
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  window.appState.activeJournalDate = `${y}-${m}-${day}`;
  renderDailyWorkJournal();
}

function setJournalDate(dateStr) {
  if (!dateStr) return;
  window.appState.activeJournalDate = dateStr;
  renderDailyWorkJournal();
}

function jumpJournalToday() {
  window.appState.activeJournalDate = getLocalTodayIso();
  renderDailyWorkJournal();
}

function addDailyJournalEntry(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('dailyJournalInput');
  if (!input) return;

  const text = input.value.trim();
  if (!text) return;

  const dateKey = getActiveJournalDate();
  const journal = window.appState.dailyJournal && typeof window.appState.dailyJournal === 'object'
    ? { ...window.appState.dailyJournal }
    : {};
  const entries = Array.isArray(journal[dateKey]) ? [...journal[dateKey]] : [];

  const glMatch = text.match(/\b7\d{10}\b/);
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  entries.unshift({
    id: `JRN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    text,
    glCode: glMatch ? glMatch[0] : '',
    time: timeStr,
    done: false
  });

  journal[dateKey] = entries;
  window.appState.dailyJournal = journal;
  StorageManager.saveDailyJournal(journal);
  input.value = '';
  renderDailyWorkJournal();
}

function toggleDailyJournalEntry(dateKey, entryId) {
  const journal = { ...(window.appState.dailyJournal || {}) };
  if (!Array.isArray(journal[dateKey])) return;
  journal[dateKey] = journal[dateKey].map(item =>
    item.id === entryId ? { ...item, done: !item.done } : item
  );
  window.appState.dailyJournal = journal;
  StorageManager.saveDailyJournal(journal);
  renderDailyWorkJournal();
}

function deleteDailyJournalEntry(dateKey, entryId) {
  const journal = { ...(window.appState.dailyJournal || {}) };
  if (!Array.isArray(journal[dateKey])) return;
  journal[dateKey] = journal[dateKey].filter(item => item.id !== entryId);
  if (journal[dateKey].length === 0) delete journal[dateKey];
  window.appState.dailyJournal = journal;
  StorageManager.saveDailyJournal(journal);
  renderDailyWorkJournal();
}

function renderDailyWorkJournal() {
  const listEl = document.getElementById('dailyJournalList');
  const datePicker = document.getElementById('dailyJournalDateInput');
  const dateLabel = document.getElementById('dailyJournalDateLabel');
  const todayBtn = document.getElementById('dailyJournalTodayBtn');

  const dateKey = getActiveJournalDate();
  const todayKey = getLocalTodayIso();
  const journal = window.appState.dailyJournal || {};
  const entries = Array.isArray(journal[dateKey]) ? journal[dateKey] : [];
  const todayEntries = Array.isArray(journal[todayKey]) ? journal[todayKey] : [];

  // Update Mobile Compact Daily Work Journal Card meta (concise date so count never truncates)
  const mobJournalMeta = document.getElementById('mobJournalMeta');
  if (mobJournalMeta) {
    mobJournalMeta.textContent = `${formatJournalShortDate(todayKey)} · ${todayEntries.length} catatan`;
  }

  // Sync Bottom Sheet Journal if present
  const sheetDateInput = document.getElementById('sheetJournalDateInput');
  const sheetDateLabel = document.getElementById('sheetJournalDateLabel');
  const sheetTodayBtn = document.getElementById('sheetJournalTodayBtn');
  const sheetListEl = document.getElementById('sheetJournalList');

  if (sheetDateInput && sheetDateInput.value !== dateKey) sheetDateInput.value = dateKey;
  if (sheetDateLabel) sheetDateLabel.textContent = formatJournalHeadingDate(dateKey);
  if (sheetTodayBtn) sheetTodayBtn.classList.toggle('hidden', dateKey === todayKey);

  if (datePicker && datePicker.value !== dateKey) datePicker.value = dateKey;
  if (dateLabel) dateLabel.textContent = formatJournalHeadingDate(dateKey);
  if (todayBtn) todayBtn.classList.toggle('hidden', dateKey === todayKey);

  const emptyMarkup = `
    <div class="px-3 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.07] flex items-center gap-2 text-slate-500 dark:text-slate-400">
      <i data-lucide="calendar-days" class="w-3.5 h-3.5 text-blue-500 flex-shrink-0"></i>
      <span class="text-[11px] truncate">Belum ada log kerja untuk tanggal ini.</span>
    </div>
  `;

  const renderEntriesMarkup = (maxHCls) => `
    <div class="space-y-1.5 ${maxHCls}">
      ${entries.map(item => {
        const safeDate = escapeDashHtml(dateKey).replace(/'/g, "\\'");
        const safeId = escapeDashHtml(item.id).replace(/'/g, "\\'");
        const safeGl = escapeDashHtml(item.glCode).replace(/'/g, "\\'");
        return `
          <div class="px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.08] flex items-start justify-between gap-2 group">
            <div class="flex items-start gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                onclick="toggleDailyJournalEntry('${safeDate}', '${safeId}')"
                title="${item.done ? 'Tandai belum selesai' : 'Tandai selesai'}"
                class="mt-0.5 w-5 h-5 sm:w-4 sm:h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${item.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-white/25 hover:border-blue-500 text-transparent'}"
              >
                <i data-lucide="check" class="w-3 h-3 sm:w-2.5 sm:h-2.5"></i>
              </button>
              <div class="min-w-0 flex-1">
                <p class="text-[12.5px] sm:text-[11px] leading-snug text-slate-800 dark:text-slate-100 break-words ${item.done ? 'line-through opacity-55' : ''}">
                  ${escapeDashHtml(item.text)}
                </p>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="text-[10px] sm:text-[9px] font-mono text-slate-400">${escapeDashHtml(item.time || '')}</span>
                  ${item.glCode ? `
                    <button type="button" onclick="closeJournalBottomSheet(); openAccountReferenceModal('${safeGl}')" class="px-1.5 py-0.5 rounded bg-blue-500/12 text-blue-600 dark:text-blue-300 font-mono text-[10px] sm:text-[9px] font-bold hover:underline">
                      ${escapeDashHtml(item.glCode)}
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onclick="deleteDailyJournalEntry('${safeDate}', '${safeId}')"
              title="Hapus log"
              class="w-7 h-7 sm:w-6 sm:h-6 rounded-lg text-slate-400 opacity-75 sm:opacity-0 group-hover:opacity-100 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-all flex-shrink-0"
            >
              <i data-lucide="x" class="w-3.5 h-3.5 sm:w-3 sm:h-3"></i>
            </button>
          </div>
        `;
      }).join('')}
    </div>
  `;

  if (listEl) {
    listEl.innerHTML = entries.length === 0 ? emptyMarkup : renderEntriesMarkup('max-h-44 overflow-y-auto custom-scrollbar pr-0.5');
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(listEl);
  }
  if (sheetListEl) {
    sheetListEl.innerHTML = entries.length === 0 ? emptyMarkup : renderEntriesMarkup('');
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(sheetListEl);
  }
}

// ==============================================================================
// MOBILE WORKSPACE 2×2 BENTO SUMMARY & BOTTOM SHEETS
// ==============================================================================

function renderMobileWorkspaceSummary() {
  const favorites = Array.isArray(window.appState.favorites) ? window.appState.favorites : [];
  const recent = Array.isArray(window.appState.recentAccounts) ? window.appState.recentAccounts : [];
  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const todayStr = getLocalTodayIso();
  const activeReminders = notes
    .filter(n => !n.done && (n.pinned || Boolean(n.reminderDate)))
    .sort((a, b) => {
      const aOver = a.reminderDate && a.reminderDate < todayStr ? 1 : 0;
      const bOver = b.reminderDate && b.reminderDate < todayStr ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });

  const elFav = document.getElementById('mobWsFavCount');
  const elRec = document.getElementById('mobWsRecCount');
  const elRem = document.getElementById('mobWsRemCount');
  const elNote = document.getElementById('mobWsNoteCount');
  if (elFav) elFav.textContent = `${favorites.length} akun`;
  if (elRec) elRec.textContent = `${recent.length} dibuka`;
  if (elRem) elRem.textContent = `${activeReminders.length} aktif`;
  if (elNote) elNote.textContent = `${notes.length} catatan`;

  // Compact Active Pinned Reminder Strip — hidden completely when 0 active reminders
  const strip = document.getElementById('mobilePinnedStrip');
  if (strip) {
    if (activeReminders.length === 0) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
    } else {
      const top = activeReminders[0];
      const overdue = top.reminderDate && top.reminderDate < todayStr;
      const dueToday = top.reminderDate === todayStr;
      const dueCls = overdue
        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25'
        : dueToday
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/25'
          : 'bg-blue-500/12 text-blue-600 dark:text-blue-300 border-blue-500/20';
      const dueText = top.reminderDate
        ? (overdue ? 'Terlewat' : dueToday ? 'Hari Ini' : top.reminderDate.slice(5).replace('-', '/'))
        : 'Pinned';

      strip.classList.remove('hidden');
      strip.innerHTML = `
        <div class="px-3 py-2.5 rounded-[14px] glass-panel border border-amber-500/25 flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onclick="toggleNoteDone('${top.id}')"
              aria-label="Tandai pengingat selesai"
              class="w-6 h-6 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-500 flex items-center justify-center flex-shrink-0 active:scale-90"
            >
              <i data-lucide="pin" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="openNoteModal('${top.id}')" class="min-w-0 flex-1 text-left">
              <p class="text-[12.5px] font-semibold text-slate-900 dark:text-white truncate">${escapeDashHtml(top.title)}</p>
              ${activeReminders.length > 1 ? `<p class="text-[10px] font-mono text-slate-500 dark:text-slate-400">+${activeReminders.length - 1} pengingat aktif lainnya</p>` : ''}
            </button>
          </div>
          <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${dueCls} flex-shrink-0">
            ${escapeDashHtml(dueText)}
          </span>
        </div>
      `;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    }
  }
}

function openMobileNotesFiltered(filterKey) {
  if (typeof switchView === 'function') switchView('notes');
  setTimeout(() => {
    if (typeof setNotesFilter === 'function') setNotesFilter(filterKey || 'ALL');
  }, 40);
}

function openJournalBottomSheet(focusInput = false) {
  const sheet = document.getElementById('journalBottomSheet');
  if (!sheet) return;
  renderDailyWorkJournal();
  sheet.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
  if (focusInput) {
    setTimeout(() => document.getElementById('sheetJournalInput')?.focus(), 80);
  }
}

function closeJournalBottomSheet() {
  const sheet = document.getElementById('journalBottomSheet');
  if (sheet) sheet.classList.add('hidden');
}

function addSheetJournalEntry(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('sheetJournalInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  const dateKey = getActiveJournalDate();
  const journal = window.appState.dailyJournal && typeof window.appState.dailyJournal === 'object'
    ? { ...window.appState.dailyJournal }
    : {};
  const entries = Array.isArray(journal[dateKey]) ? [...journal[dateKey]] : [];

  const glMatch = text.match(/\b7\d{10}\b/);
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  entries.unshift({
    id: `JRN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    text,
    glCode: glMatch ? glMatch[0] : '',
    time: timeStr,
    done: false
  });

  journal[dateKey] = entries;
  window.appState.dailyJournal = journal;
  StorageManager.saveDailyJournal(journal);
  input.value = '';
  renderDailyWorkJournal();
}

function openMobileWorkspaceSheet(tabKey = 'favorites') {
  const sheet = document.getElementById('mobileWorkspaceSheet');
  const titleEl = document.getElementById('mobileWsSheetTitle');
  const bodyEl = document.getElementById('mobileWsSheetBody');
  if (!sheet || !bodyEl) return;

  const isFav = tabKey !== 'recent';
  if (titleEl) titleEl.textContent = isFav ? 'Akun Favorit' : 'Riwayat Akun Dibuka';

  const tabFav = document.getElementById('mobSheetTab-favorites');
  const tabRec = document.getElementById('mobSheetTab-recent');
  if (tabFav && tabRec) {
    tabFav.className = isFav
      ? 'min-h-[40px] rounded-lg text-xs font-semibold bg-blue-600 text-white flex items-center justify-center gap-1.5'
      : 'min-h-[40px] rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5';
    tabRec.className = !isFav
      ? 'min-h-[40px] rounded-lg text-xs font-semibold bg-blue-600 text-white flex items-center justify-center gap-1.5'
      : 'min-h-[40px] rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5';
  }

  const list = isFav
    ? (Array.isArray(window.appState.favorites) ? window.appState.favorites : [])
    : (Array.isArray(window.appState.recentAccounts) ? window.appState.recentAccounts : []);

  if (list.length === 0) {
    bodyEl.innerHTML = `
      <div class="px-4 py-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between gap-3">
        <span class="text-xs text-slate-500 dark:text-slate-400">
          ${isFav ? 'Belum ada akun yang ditandai favorit.' : 'Belum ada riwayat akun yang dibuka.'}
        </span>
        <button type="button" onclick="closeMobileWorkspaceSheet(); openSearchModal()" class="min-h-[38px] px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold flex-shrink-0">
          Cari Akun
        </button>
      </div>
    `;
  } else {
    bodyEl.innerHTML = list.map(item => {
      const safeTarget = escapeDashHtml(item.idPola || item.code).replace(/'/g, "\\'");
      const safeCode = escapeDashHtml(item.code).replace(/'/g, "\\'");
      return `
        <div onclick="closeMobileWorkspaceSheet(); openAccountReferenceModal('${safeTarget}')" class="min-h-[56px] px-3.5 py-2.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">${escapeDashHtml(item.code)}</span>
              ${item.activityCode ? `<span class="px-1.5 py-0.5 rounded bg-blue-500/12 text-blue-600 dark:text-blue-300 font-mono text-[10px] font-bold">${escapeDashHtml(item.activityCode)}</span>` : ''}
            </div>
            <p class="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">${escapeDashHtml(item.name)}</p>
          </div>
          ${isFav ? `
            <button type="button" onclick="event.stopPropagation(); toggleFavoriteAccount('${safeCode}'); openMobileWorkspaceSheet('favorites')" aria-label="Hapus favorit" class="w-9 h-9 rounded-xl text-amber-400 hover:bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
            </button>
          ` : '<i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 flex-shrink-0"></i>'}
        </div>
      `;
    }).join('');
  }

  sheet.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(sheet, true);
}

function closeMobileWorkspaceSheet() {
  const sheet = document.getElementById('mobileWorkspaceSheet');
  if (sheet) sheet.classList.add('hidden');
}

window.renderDashboard = renderDashboard;
window.renderQuickReferenceGrid = renderQuickReferenceGrid;
window.openDirectoryBab = openDirectoryBab;
window.setMyWorkspaceTab = setMyWorkspaceTab;
window.renderMyWorkspace = renderMyWorkspace;
window.renderPinnedReminders = renderPinnedReminders;
window.openQuickPinnedReminder = openQuickPinnedReminder;
window.shiftJournalDate = shiftJournalDate;
window.setJournalDate = setJournalDate;
window.jumpJournalToday = jumpJournalToday;
window.addDailyJournalEntry = addDailyJournalEntry;
window.toggleDailyJournalEntry = toggleDailyJournalEntry;
window.deleteDailyJournalEntry = deleteDailyJournalEntry;
window.renderDailyWorkJournal = renderDailyWorkJournal;
window.renderMobileWorkspaceSummary = renderMobileWorkspaceSummary;
window.openMobileNotesFiltered = openMobileNotesFiltered;
window.openJournalBottomSheet = openJournalBottomSheet;
window.closeJournalBottomSheet = closeJournalBottomSheet;
window.addSheetJournalEntry = addSheetJournalEntry;
window.openMobileWorkspaceSheet = openMobileWorkspaceSheet;
window.closeMobileWorkspaceSheet = closeMobileWorkspaceSheet;
