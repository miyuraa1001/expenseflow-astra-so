/**
 * js/app.js
 * ExpenseFlow — Internal Knowledge Workspace (Astra Daihatsu Lampung)
 * Application Bootstrap, View Transitions Router & Keyboard Shortcuts
 */

const viewScrollPositions = {
  dashboard: 0,
  coa: 0,
  notes: 0,
  account: 0
};
let activeViewKey = 'dashboard';

function updateMobileNavIndicator(viewKey) {
  const indicator = document.getElementById('mobileNavIndicator');
  const nav = document.getElementById('mobileBottomNav');
  const activeTab = document.getElementById(`mobile-nav-${viewKey}`);
  if (!indicator || !nav || !activeTab) return;

  const navRect = nav.getBoundingClientRect();
  const tabRect = activeTab.getBoundingClientRect();
  if (!navRect.width || !tabRect.width) return;

  const centerOffset = (tabRect.left - navRect.left) + (tabRect.width / 2) - 14;
  indicator.style.transform = `translate3d(${Math.round(centerOffset)}px, 0, 0)`;
  indicator.style.opacity = '1';
}

function applyViewDomUpdate(viewKey) {
  const views = ['dashboard', 'coa', 'notes', 'account'];
  const scrollContainer = document.getElementById('workspaceScrollContainer');

  // Preserve previous view scroll position
  if (scrollContainer && activeViewKey) {
    viewScrollPositions[activeViewKey] = scrollContainer.scrollTop;
  }
  activeViewKey = viewKey;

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
  if (activeEl) {
    activeEl.classList.remove('hidden');
    // Re-trigger lightweight 200ms page entrance animation
    activeEl.classList.remove('view-enter');
    void activeEl.offsetWidth;
    activeEl.classList.add('view-enter');
  }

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
    // Lazy render Book view only when opened or marked dirty
    const container = document.getElementById('coaMainContainer');
    const isDirty = !window.appState.dirtyViews || window.appState.dirtyViews.coa !== false || !container || !container.children.length;
    if (isDirty && typeof renderCoaView === 'function') renderCoaView();
    if (typeof fetchFromGoogleSheets === 'function' && (!window.appState.masterGL || window.appState.masterGL.length === 0)) {
      fetchFromGoogleSheets(false);
    }
  } else if (viewKey === 'notes') {
    if (titleEl) titleEl.textContent = 'Notes & Pengingat';
    if (subEl) subEl.textContent = 'Buku Harian & Pengingat Pekerjaan Pribadi';
    if (typeof renderNotesView === 'function') renderNotesView();
  } else if (viewKey === 'account') {
    if (titleEl) titleEl.textContent = 'Setting Workspace';
    if (subEl) subEl.textContent = 'Astra Daihatsu Lampung · Preferensi, Akses & Sistem';
    if (typeof renderSettingsView === 'function') renderSettingsView();
  }

  // Restore saved scroll position for this view
  if (scrollContainer) {
    scrollContainer.scrollTop = viewScrollPositions[viewKey] || 0;
  }

  updateMobileNavIndicator(viewKey);
  if (typeof refreshLucideIcons === 'function' && activeEl) refreshLucideIcons(activeEl);
}

function syncSettingSpcDropdown() {
  if (typeof syncSettingSpcUi === 'function') syncSettingSpcUi();
  if (typeof renderSettingsView === 'function') {
    const accView = document.getElementById('view-account');
    if (accView && !accView.classList.contains('hidden')) renderSettingsView();
  }
}

/**
 * Smooth View Router menggunakan View Transitions API dengan protected route guard
 */
function switchView(viewKey) {
  if (typeof closeActiveCustomSelect === 'function') {
    closeActiveCustomSelect(false);
  }
  if (typeof requireAuthenticatedRoute === 'function' && !requireAuthenticatedRoute()) {
    return;
  }
  const validViews = ['dashboard', 'coa', 'notes', 'account'];
  const target = validViews.includes(viewKey) ? viewKey : 'dashboard';
  const isMobile = window.innerWidth < 768;

  // On mobile, skip full-screen ViewTransition bitmap capture for instant <50ms tab switch
  if (isMobile || !document.startViewTransition) {
    applyViewDomUpdate(target);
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

let _workspaceBootedOnce = false;
let _lastAuthenticatedScope = '';
let _periodicSyncIntervalId = null;

function onWorkspaceAuthenticated(session) {
  const nextScope = session?.scopeId || '';
  if (typeof StorageManager !== 'undefined' && typeof StorageManager.setActiveScope === 'function') {
    StorageManager.setActiveScope(nextScope);
  }

  // Muat ulang data terisolasi setiap kali pertama boot ATAU saat NPK scope berubah
  const scopeChanged = nextScope !== _lastAuthenticatedScope;
  _lastAuthenticatedScope = nextScope;

  if (!_workspaceBootedOnce || scopeChanged) {
    window.appState.favorites = StorageManager.loadFavorites();
    window.appState.recentAccounts = StorageManager.loadRecentAccounts();
    window.appState.notes = StorageManager.loadNotes();
    window.appState.quickRefs = StorageManager.loadQuickRefs();
    window.appState.dailyJournal = StorageManager.loadDailyJournal();
    window.appState.activityCodes = StorageManager.loadActivityCodes();
    window.appState.taxRules = typeof StorageManager.loadTaxRules === 'function' ? StorageManager.loadTaxRules() : [];
    window.appState.contributionHistory = StorageManager.loadContributionHistory();
    window.appState.pendingLocalChanges = [];

    const cachedGL = StorageManager.loadMasterGL();
    if (cachedGL && typeof updateCoaFromData === 'function') {
      window.appState.syncMeta = {
        state: 'cache',
        source: 'cache',
        lastSyncedAt: StorageManager.getLastSyncAt(),
        errorMessage: ''
      };
      updateCoaFromData(cachedGL);
    } else {
      window.appState.masterGL = [];
      window.appState.masterCoa = [];
    }

    window.appState.dirtyViews = { coa: true, notes: true };
    applyViewDomUpdate('dashboard');
    if (typeof updateNotesBadges === 'function') updateNotesBadges();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons(document, true);

    if (!_workspaceBootedOnce) {
      _workspaceBootedOnce = true;
      if (typeof initHero3dParallax === 'function') initHero3dParallax();
      if (typeof initSectionReveals === 'function') initSectionReveals();
    }

    requestAnimationFrame(() => updateMobileNavIndicator('dashboard'));

    if (typeof fetchFromGoogleSheets === 'function') {
      const delayMs = cachedGL ? 450 : 0;
      setTimeout(() => fetchFromGoogleSheets(false, scopeChanged), delayMs);
    }
    if (typeof fetchUserNotesFromCloud === 'function') {
      setTimeout(() => fetchUserNotesFromCloud(), 350);
    }

    if (!_periodicSyncIntervalId) {
      _periodicSyncIntervalId = setInterval(() => {
        if (!document.hidden && typeof fetchFromGoogleSheets === 'function' && (typeof isUserAuthenticated !== 'function' || isUserAuthenticated())) {
          fetchFromGoogleSheets(false);
        }
      }, 180000);
    }
  } else {
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof renderSettingsView === 'function') renderSettingsView();
  }
}

window.onWorkspaceAuthenticated = onWorkspaceAuthenticated;

// Application Lifecycle Initialization
window.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Theme, Appearance, Sidebar & PWA (tanpa memuat data terlindungi sebelum login)
  initTheme();
  initDesktopSidebar();
  if (typeof initPwa === 'function') initPwa();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(document, true);
  window.addEventListener('resize', () => updateMobileNavIndicator(activeViewKey), { passive: true });

  // 2. Jalankan Secure Workspace Auth Gate sebelum membuka App Shell
  if (typeof initAuthGate === 'function') {
    initAuthGate();
  } else {
    onWorkspaceAuthenticated();
  }

  // 3. Keyboard Shortcuts Listener (Protected Routes)
  document.addEventListener('keydown', (e) => {
    if (typeof isUserAuthenticated === 'function' && !isUserAuthenticated()) {
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (typeof openSearchModal === 'function') openSearchModal();
      return;
    }

    const activeTag = document.activeElement ? document.activeElement.tagName : '';

    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) {
      e.preventDefault();
      if (typeof openSearchModal === 'function') openSearchModal();
      return;
    }

    // Escape menutup modal lapis paling atas terlebih dahulu
    if (e.key === 'Escape') {
      const resetModal = document.getElementById('resetCacheConfirmModal');
      if (resetModal && !resetModal.classList.contains('hidden')) {
        if (typeof closeResetCacheModal === 'function') closeResetCacheModal();
        return;
      }
      const mobSettings = document.getElementById('mobileSettingsSheet');
      if (mobSettings && !mobSettings.classList.contains('hidden')) {
        if (typeof closeMobileSettingsSheet === 'function') closeMobileSettingsSheet();
        return;
      }
      const bphModal = document.getElementById('bphGeneratorModal');
      if (bphModal && !bphModal.classList.contains('hidden')) {
        if (typeof closeBphGenerator === 'function') closeBphGenerator();
        return;
      }
      const bookPanel = document.getElementById('bookDetailPanel');
      if (bookPanel && !bookPanel.classList.contains('hidden')) {
        if (typeof closeBookDetailPanel === 'function') closeBookDetailPanel();
        return;
      }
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
