/**
 * js/app.js
 * ExpenseFlow — Internal Knowledge Workspace (Astra Daihatsu Lampung)
 * Application Bootstrap, View Transitions Router & Keyboard Shortcuts
 */

function applyViewDomUpdate(viewKey) {
  const views = ['dashboard', 'coa', 'notes', 'account'];

  views.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.classList.add('hidden');

    const navEl = document.getElementById(`nav-${v}`);
    if (navEl) {
      navEl.classList.remove('bg-blue-600/10', 'text-blue-600', 'dark:text-blue-400', 'border-blue-500/20');
      navEl.classList.add('text-slate-600', 'dark:text-slate-300', 'border-transparent');
    }

    const mobEl = document.getElementById(`mobile-nav-${v}`);
    if (mobEl) {
      mobEl.classList.remove('text-blue-600', 'dark:text-blue-400');
      mobEl.classList.add('text-slate-500', 'dark:text-slate-400');
    }
  });

  const activeEl = document.getElementById(`view-${viewKey}`);
  if (activeEl) activeEl.classList.remove('hidden');

  const activeNav = document.getElementById(`nav-${viewKey}`);
  if (activeNav) {
    activeNav.classList.add('bg-blue-600/10', 'text-blue-600', 'dark:text-blue-400', 'border-blue-500/20');
    activeNav.classList.remove('text-slate-600', 'dark:text-slate-300', 'dark:text-slate-400', 'border-transparent');
  }

  const activeMob = document.getElementById(`mobile-nav-${viewKey}`);
  if (activeMob) {
    activeMob.classList.add('text-blue-600', 'dark:text-blue-400');
    activeMob.classList.remove('text-slate-500', 'dark:text-slate-400');
  }

  const titleEl = document.getElementById('pageTitle');
  const subEl = document.getElementById('pageSubtitle');

  if (viewKey === 'dashboard') {
    if (titleEl) titleEl.textContent = 'ExpenseFlow';
    if (subEl) subEl.textContent = 'Astra Daihatsu Lampung';
    if (typeof renderDashboard === 'function') renderDashboard();
  } else if (viewKey === 'coa') {
    if (titleEl) titleEl.textContent = 'Book Master COA';
    if (subEl) subEl.textContent = 'Kamus Referensi SO 2021 · Astra Daihatsu Lampung';
    if (typeof renderCoaView === 'function') renderCoaView();
    if (typeof fetchFromGoogleSheets === 'function' && (!window.appState.masterCoa || window.appState.masterCoa.length === 0)) {
      fetchFromGoogleSheets(false);
    }
  } else if (viewKey === 'notes') {
    if (titleEl) titleEl.textContent = 'Notes & Pengingat';
    if (subEl) subEl.textContent = 'Buku Harian & Pengingat Pekerjaan Pribadi';
    if (typeof renderNotesView === 'function') renderNotesView();
  } else if (viewKey === 'account') {
    if (titleEl) titleEl.textContent = 'Setting Workspace';
    if (subEl) subEl.textContent = 'Astra Daihatsu Lampung · Preferensi & Database COA';
    if (typeof updateAccountViewStats === 'function') updateAccountViewStats();
    if (typeof updateThemeUi === 'function') updateThemeUi();
    syncSettingSpcDropdown();
  }

  const scrollContainer = document.getElementById('workspaceScrollContainer');
  if (scrollContainer) scrollContainer.scrollTop = 0;

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function syncSettingSpcDropdown() {
  const spcSelect = document.getElementById('settingDefaultSpc');
  if (spcSelect && typeof getSavedSubProfitCenter === 'function') {
    const saved = getSavedSubProfitCenter();
    const hasOption = Array.from(spcSelect.options).some(opt => opt.value === saved);
    if (hasOption) spcSelect.value = saved;
  }
}

/**
 * Smooth View Router menggunakan View Transitions API dengan fallback & accessibility focus routing
 */
function switchView(viewKey) {
  const validViews = ['dashboard', 'coa', 'notes', 'account'];
  const target = validViews.includes(viewKey) ? viewKey : 'dashboard';

  if (!document.startViewTransition) {
    applyViewDomUpdate(target);
    document.getElementById('pageTitle')?.focus({ preventScroll: true });
    return;
  }

  const transition = document.startViewTransition(() => {
    applyViewDomUpdate(target);
  });

  transition.finished.finally(() => {
    document.getElementById('pageTitle')?.focus({ preventScroll: true });
  });
}

// Collapsible Desktop Sidebar Controller
function applyDesktopSidebarState(collapsed) {
  const sidebar = document.getElementById('desktopSidebar');
  const icon = document.getElementById('sidebarCollapseIcon');
  if (!sidebar) return;

  sidebar.classList.toggle('sidebar-collapsed', Boolean(collapsed));
  if (icon) {
    icon.setAttribute('data-lucide', collapsed ? 'panel-left-open' : 'panel-left-close');
  }
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function toggleDesktopSidebar() {
  const sidebar = document.getElementById('desktopSidebar');
  if (!sidebar) return;
  const next = !sidebar.classList.contains('sidebar-collapsed');
  StorageManager.setSidebarCollapsed(next);
  applyDesktopSidebarState(next);
}

function initDesktopSidebar() {
  applyDesktopSidebarState(StorageManager.getSidebarCollapsed());
}

// Global router exposure
window.switchView = switchView;
window.toggleDesktopSidebar = toggleDesktopSidebar;

// Application Lifecycle Initialization
window.addEventListener('DOMContentLoaded', () => {
  // 1. Load API & Security Token Configuration
  const savedGas = StorageManager.getGasUrl();
  const savedToken = StorageManager.getApiToken();
  const cfgGasInput = document.getElementById('cfgGasUrl');
  const cfgTokenInput = document.getElementById('cfgApiToken');
  if (cfgGasInput && savedGas) cfgGasInput.value = savedGas;
  if (cfgTokenInput && savedToken) cfgTokenInput.value = savedToken;

  // 2. Load locally cached 3-Sheet Database & Knowledge Workspace state
  window.appState.favorites = StorageManager.loadFavorites();
  window.appState.recentAccounts = StorageManager.loadRecentAccounts();
  window.appState.notes = StorageManager.loadNotes();
  window.appState.quickRefs = StorageManager.loadQuickRefs();
  window.appState.dailyJournal = StorageManager.loadDailyJournal();
  window.appState.activityCodes = StorageManager.loadActivityCodes();
  window.appState.contributionHistory = StorageManager.loadContributionHistory();

  const cachedGL = StorageManager.loadMasterGL();
  if (cachedGL && typeof updateCoaFromData === 'function') {
    window.appState.syncMeta = { state: 'cache', source: 'cache', lastSyncedAt: null };
    updateCoaFromData(cachedGL);
  }

  // 3. Initialize Theme, Sidebar, PWA, Hero 3D Parallax, Icons & Views
  initTheme();
  initDesktopSidebar();
  syncSettingSpcDropdown();
  if (typeof initPwa === 'function') initPwa();
  if (typeof initHero3dParallax === 'function') initHero3dParallax();
  if (typeof renderNotesView === 'function') renderNotesView();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderCoaView === 'function') renderCoaView();
  if (typeof updateAccountViewStats === 'function') updateAccountViewStats();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();

  // 4. Automatic Live Sync with Google Sheets Master COA (GViz Realtime & Apps Script)
  if (typeof fetchFromGoogleSheets === 'function') {
    fetchFromGoogleSheets(false);
  }

  // 5. Periodic Background Sync (Realtime Master COA refresh setiap 60 detik)
  setInterval(() => {
    if (typeof fetchFromGoogleSheets === 'function') {
      fetchFromGoogleSheets(false);
    }
  }, 60000);

  // 6. Keyboard Shortcuts Listener
  document.addEventListener('keydown', (e) => {
    // Ctrl+K atau Cmd+K membuka pencarian cerdas dari mana saja
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (typeof openSearchModal === 'function') openSearchModal();
      return;
    }

    const activeTag = document.activeElement ? document.activeElement.tagName : '';

    // Tombol '/' saat tidak fokus di input
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) {
      e.preventDefault();
      if (typeof openSearchModal === 'function') openSearchModal();
      return;
    }

    // Escape selalu menutup modal yang sedang terbuka
    if (e.key === 'Escape') {
      if (typeof closeSearchModal === 'function') closeSearchModal();
      if (typeof closeAccountReferenceModal === 'function') closeAccountReferenceModal();
      if (typeof closeQuickRefEditorModal === 'function') closeQuickRefEditorModal();
      if (typeof closeJournalBottomSheet === 'function') closeJournalBottomSheet();
      if (typeof closeMobileWorkspaceSheet === 'function') closeMobileWorkspaceSheet();
      if (typeof closeNoteModal === 'function') closeNoteModal();
      if (typeof closeContributeModal === 'function') closeContributeModal();
      if (typeof closePwaInstallModal === 'function') closePwaInstallModal();
      if (typeof closeScriptModal === 'function') closeScriptModal();
      return;
    }

    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) {
      return;
    }

    if (e.key === '[') {
      toggleDesktopSidebar();
    } else if (e.key === 'd' || e.key === 'D') {
      switchView('dashboard');
    } else if (e.key === 'k' || e.key === 'K') {
      switchView('coa');
    } else if (e.key === 'n' || e.key === 'N') {
      switchView('notes');
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      if (typeof openSearchModal === 'function') openSearchModal();
    }
  });
});
