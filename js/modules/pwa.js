/**
 * js/modules/pwa.js
 * ExpenseFlow PWA Controller — Service Worker Registration & 1-Click Install App
 * Memudahkan pengguna menginstall ExpenseFlow di HP (Android/iOS) dan Desktop (Windows/Mac)
 * agar bisa langsung dibuka dari layar utama tanpa perlu mencari tautan browser.
 */

let deferredPwaPrompt = null;
let waitingSwWorker = null;
let swStatusLabel = 'Memeriksa...';

function getPwaStatusSnapshot() {
  return {
    standalone: isRunningStandalone(),
    canInstallPrompt: Boolean(deferredPwaPrompt),
    updateAvailable: Boolean(waitingSwWorker),
    swStatus: swStatusLabel
  };
}

function applyPwaUpdate() {
  if (!waitingSwWorker) {
    if (typeof showToast === 'function') showToast('Aplikasi sudah menggunakan versi terbaru.', 'info');
    return;
  }
  // Pembaruan SW aman: hanya mengganti cache App Shell tanpa menyentuh localStorage pengguna
  waitingSwWorker.postMessage({ type: 'SKIP_WAITING' });
  if (typeof showToast === 'function') showToast('Menerapkan pembaruan aplikasi...', 'info');
}

function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true
  );
}

function detectPwaPlatform() {
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isFile = window.location.protocol === 'file:';
  return { isIos, isAndroid, isDesktop: !isIos && !isAndroid, isFile };
}

/**
 * Sinkronkan seluruh tombol & badge status Install Aplikasi pada UI
 */
function updatePwaInstallUi() {
  const standalone = isRunningStandalone();
  const headerBtn = document.getElementById('headerInstallBtn');
  const sidebarBtn = document.getElementById('sidebarInstallBtn');
  const settingBadge = document.getElementById('settingPwaStatusBadge');
  const settingBtn = document.getElementById('settingPwaInstallBtn');
  const settingBtnLabel = document.getElementById('settingPwaInstallLabel');
  const settingDesc = document.getElementById('settingPwaDesc');

  if (standalone) {
    if (headerBtn) headerBtn.classList.add('hidden');
    if (sidebarBtn) sidebarBtn.classList.add('hidden');
    if (settingBadge) {
      settingBadge.textContent = 'TERINSTALL · APP MODE';
      settingBadge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 self-start sm:self-auto';
    }
    if (settingBtn) {
      settingBtn.disabled = true;
      settingBtn.className = 'px-4 py-2.5 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-semibold text-xs flex items-center justify-center gap-2 cursor-default';
    }
    if (settingBtnLabel) settingBtnLabel.textContent = 'Aplikasi Sudah Terinstall';
    if (settingDesc) settingDesc.textContent = 'ExpenseFlow sedang berjalan dalam mode aplikasi terpasang di perangkat Anda.';
    return;
  }

  // Belum terinstall — tampilkan tombol Install App yang bersih
  if (headerBtn) headerBtn.classList.remove('hidden');
  if (sidebarBtn) sidebarBtn.classList.remove('hidden');

  if (settingBadge) {
    if (deferredPwaPrompt) {
      settingBadge.textContent = 'SIAP DIINSTALL · 1-KLIK';
      settingBadge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 self-start sm:self-auto';
    } else {
      settingBadge.textContent = 'TERSEDIA UNTUK PERANGKAT';
      settingBadge.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 self-start sm:self-auto';
    }
  }

  if (settingBtn) {
    settingBtn.disabled = false;
    settingBtn.className = 'px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/25 transition-all flex items-center justify-center gap-2 active:scale-95';
  }
  if (typeof renderSettingsView === 'function') {
    const accView = document.getElementById('view-account');
    if (accView && !accView.classList.contains('hidden')) renderSettingsView();
  }
}

/**
 * Trigger instalasi PWA (native prompt jika tersedia, atau modal panduan cerdas per perangkat)
 */
async function triggerPwaInstall() {
  if (isRunningStandalone()) {
    if (typeof showToast === 'function') {
      showToast('ExpenseFlow sudah berjalan dalam mode aplikasi.', 'info');
    }
    return;
  }

  if (deferredPwaPrompt) {
    try {
      deferredPwaPrompt.prompt();
      const { outcome } = await deferredPwaPrompt.userChoice;
      if (outcome === 'accepted') {
        if (typeof showToast === 'function') {
          showToast('Menginstall aplikasi ExpenseFlow ke perangkat Anda...', 'success');
        }
        deferredPwaPrompt = null;
        updatePwaInstallUi();
      } else {
        if (typeof showToast === 'function') {
          showToast('Instalasi dibatalkan. Anda dapat menginstall kapan saja dari menu Setting.', 'info');
        }
      }
      return;
    } catch (err) {
      console.warn('PWA prompt error:', err);
    }
  }

  // Fallback elegan: tampilkan modal panduan instalasi sesuai perangkat (iOS / Android / Desktop)
  openPwaInstallModal();
}

function openPwaInstallModal() {
  const modal = document.getElementById('pwaInstallModal');
  const stepsEl = document.getElementById('pwaInstallSteps');
  const badgeEl = document.getElementById('pwaPlatformBadge');
  if (!modal || !stepsEl) return;

  const { isIos, isAndroid, isFile } = detectPwaPlatform();

  let platformLabel = 'Desktop (Chrome / Edge)';
  let stepsHtml = '';

  if (isFile) {
    platformLabel = 'Mode File Lokal';
    stepsHtml = `
      <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
        Aplikasi saat ini dibuka langsung melalui file lokal (<code>file://</code>). Untuk mengaktifkan fitur <strong>1-Klik Install PWA</strong>, buka aplikasi melalui URL <strong>HTTPS</strong> (seperti GitHub Pages) atau <code>localhost</code>.
      </div>
    `;
  } else if (isIos) {
    platformLabel = 'iPhone / iPad (Safari)';
    stepsHtml = `
      <ol class="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
          <span>Ketuk tombol <strong>Bagikan (Share)</strong> <span class="font-mono text-blue-500">[↑]</span> pada bilah bawah Safari.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
          <span>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
          <span>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon ExpenseFlow akan langsung tampil di layar utama Anda.</span>
        </li>
      </ol>
    `;
  } else if (isAndroid) {
    platformLabel = 'Android (Chrome / Edge)';
    stepsHtml = `
      <ol class="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
          <span>Ketuk menu titik tiga <strong>(⋮)</strong> di pojok kanan atas browser Chrome.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
          <span>Pilih <strong>Install aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
          <span>Konfirmasi <strong>Install</strong> — ExpenseFlow dapat dibuka langsung seperti aplikasi native tanpa mencari link lagi.</span>
        </li>
      </ol>
    `;
  } else {
    platformLabel = 'Desktop (Chrome / Edge)';
    stepsHtml = `
      <ol class="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
          <span>Klik ikon <strong>Install</strong> (monitor dengan panah bawah) di ujung kanan kolom alamat browser, atau klik menu <strong>⋮</strong>.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
          <span>Pilih <strong>Install ExpenseFlow</strong> lalu klik <strong>Install</strong>.</span>
        </li>
        <li class="flex items-start gap-2.5">
          <span class="w-5 h-5 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
          <span>Aplikasi akan otomatis terpasang di Desktop / Start Menu / Taskbar untuk akses cepat harian.</span>
        </li>
      </ol>
    `;
  }

  if (badgeEl) badgeEl.textContent = platformLabel;
  stepsEl.innerHTML = stepsHtml;
  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function closePwaInstallModal() {
  const modal = document.getElementById('pwaInstallModal');
  if (modal) modal.classList.add('hidden');
}

/**
 * Inisialisasi PWA Service Worker & Install Event Listeners
 */
function initPwa() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      swStatusLabel = reg.active ? 'Aktif (Offline Siap)' : 'Terdaftar';
      if (reg.waiting) {
        waitingSwWorker = reg.waiting;
        swStatusLabel = 'Update Tersedia';
      }
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            waitingSwWorker = newWorker;
            swStatusLabel = 'Update Tersedia';
            updatePwaInstallUi();
          }
        });
      });
      updatePwaInstallUi();
    }).catch(() => {
      swStatusLabel = 'Tidak Aktif';
      updatePwaInstallUi();
    });

    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  } else {
    swStatusLabel = 'Tidak Didukung';
  }

  // 2. Tangkap native install prompt browser (Chrome / Edge / Android)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    updatePwaInstallUi();
  });

  // 3. Tangkap event sukses instalasi
  window.addEventListener('appinstalled', () => {
    deferredPwaPrompt = null;
    closePwaInstallModal();
    updatePwaInstallUi();
    if (typeof showToast === 'function') {
      showToast('ExpenseFlow berhasil terinstall di perangkat Anda!', 'success');
    }
  });

  // 4. Sinkronkan tampilan awal
  updatePwaInstallUi();
}

// Expose globally
window.initPwa = initPwa;
window.triggerPwaInstall = triggerPwaInstall;
window.openPwaInstallModal = openPwaInstallModal;
window.closePwaInstallModal = closePwaInstallModal;
window.updatePwaInstallUi = updatePwaInstallUi;
window.getPwaStatusSnapshot = getPwaStatusSnapshot;
window.applyPwaUpdate = applyPwaUpdate;
