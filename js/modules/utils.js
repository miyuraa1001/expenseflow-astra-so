/**
 * js/modules/utils.js
 * Formatting, Theme Controller, Lucide Icon Helper, and Toast Notifications
 */

/**
 * Format a number to Indonesian locale string
 */
function formatNumber(num) {
  return new Intl.NumberFormat('id-ID').format(num || 0);
}

/**
 * Convert kebab-case Lucide icon name (e.g. 'arrow-up-right') to PascalCase ('ArrowUpRight')
 */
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

  // Fast-path: hydrate only unrendered nodes directly via lucide.createElement (avoids full-DOM scan)
  if (window.lucide.icons && typeof window.lucide.createElement === 'function') {
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const rawName = el.getAttribute('data-lucide');
      if (!rawName) continue;
      const iconDef = window.lucide.icons[toLucidePascal(rawName)];
      if (!iconDef) continue;

      const svg = window.lucide.createElement(iconDef);
      // Copy classes, id, aria, style, title attributes cleanly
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

  // Safe fallback if UMD shape differs
  if (typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/**
 * Re-render Lucide icons efficiently (scoped & coalesced per frame)
 * @param {Element|Document} [rootEl] Optional container to restrict DOM query
 * @param {boolean} [immediate=false] Run synchronously when needed (e.g. instant copy check)
 */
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
 * Displays glass animated toast notification
 * @param {string} msg
 * @param {'success'|'error'|'info'} type
 */
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const colors = {
    success: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400',
    error: 'border-rose-500/40 text-rose-600 dark:text-rose-400',
    info: 'border-blue-500/40 text-blue-600 dark:text-blue-400'
  };

  toast.className = `px-3.5 py-2.5 rounded-2xl glass-panel border ${colors[type] || colors.info} text-xs font-semibold shadow-2xl flex items-center gap-2 transition-all transform duration-300 opacity-0 translate-y-2 pointer-events-auto max-w-xs`;
  toast.innerHTML = `
    <span class="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0"></span>
    <span class="leading-snug">${msg}</span>
  `;

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', 'translate-y-2');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function updateThemeColorMeta(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'light' ? '#f3f6fb' : '#060b1d');
  }
}

/**
 * Set theme explicitly to 'dark' or 'light'
 */
function setAppTheme(theme) {
  if (theme === 'light') {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    StorageManager.setTheme('light');
    updateThemeColorMeta('light');
  } else {
    document.documentElement.classList.add('dark');
    document.documentElement.classList.remove('light');
    StorageManager.setTheme('dark');
    updateThemeColorMeta('dark');
  }
  updateThemeUi();
}

/**
 * Update visual active indicators on theme cards
 */
function updateThemeUi() {
  const isDark = document.documentElement.classList.contains('dark');
  const cardLight = document.getElementById('themeCardLight');
  const cardDark = document.getElementById('themeCardDark');
  const dotLight = document.getElementById('themeIndicatorLight');
  const dotDark = document.getElementById('themeIndicatorDark');

  if (cardLight && cardDark) {
    if (isDark) {
      cardDark.className = 'p-4 rounded-2xl border-2 border-blue-500 bg-blue-500/10 text-left transition-all flex items-center justify-between shadow-sm';
      cardLight.className = 'p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 text-left transition-all flex items-center justify-between hover:border-blue-500/50';
      if (dotDark) dotDark.innerHTML = '<span class="w-2 h-2 rounded-full bg-blue-500"></span>';
      if (dotLight) dotLight.innerHTML = '<span class="w-2 h-2 rounded-full bg-transparent"></span>';
    } else {
      cardLight.className = 'p-4 rounded-2xl border-2 border-blue-500 bg-blue-500/10 text-left transition-all flex items-center justify-between shadow-sm';
      cardDark.className = 'p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 text-left transition-all flex items-center justify-between hover:border-blue-500/50';
      if (dotLight) dotLight.innerHTML = '<span class="w-2 h-2 rounded-full bg-blue-500"></span>';
      if (dotDark) dotDark.innerHTML = '<span class="w-2 h-2 rounded-full bg-transparent"></span>';
    }
  }
}

/**
 * Initialize theme based on LocalStorage or default dark mode
 */
function initTheme() {
  const isLight = StorageManager.getTheme() === 'light';
  if (isLight) {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    updateThemeColorMeta('light');
  } else {
    document.documentElement.classList.add('dark');
    document.documentElement.classList.remove('light');
    updateThemeColorMeta('dark');
  }
  updateThemeUi();
}

/**
 * Toggle between Dark and Light mode
 */
function toggleTheme() {
  const isDark = document.documentElement.classList.contains('dark');
  setAppTheme(isDark ? 'light' : 'dark');
}

/**
 * Reset local COA cache safely without affecting Google Sheets or Personal Notes
 */
function resetLocalCache() {
  if (confirm('Bersihkan cache lokal Master GL & Kode YYY di browser ini? Catatan pribadi dan Google Spreadsheet tidak akan terhapus.')) {
    if (window.STORAGE_KEYS) {
      localStorage.removeItem(window.STORAGE_KEYS.MASTER_COA);
      localStorage.removeItem(window.STORAGE_KEYS.ACTIVITY_CODES);
      localStorage.removeItem(window.STORAGE_KEYS.CONTRIBUTION_HISTORY);
    }
    localStorage.removeItem('EF_MASTER_COA');
    localStorage.removeItem('astra_master_coa_cache');
    showToast('Cache Master GL dibersihkan. Menyinkronkan ulang...', 'info');
    setTimeout(() => {
      window.location.reload();
    }, 700);
  }
}

// Expose to window for global access
window.formatNumber = formatNumber;
window.refreshLucideIcons = refreshLucideIcons;
window.showToast = showToast;
window.initTheme = initTheme;
window.toggleTheme = toggleTheme;
window.setAppTheme = setAppTheme;
window.updateThemeUi = updateThemeUi;
window.resetLocalCache = resetLocalCache;
