/**
 * js/modules/reference.js
 * ExpenseFlow — COA & Text BPH Reference Detail Modal, Favorites & History Controller
 * Menghubungkan Quick Reference, Book, Search, My Workspace, dan Notes secara utuh.
 */

const QUICK_REFERENCE_ITEMS = [
  {
    key: 'galon',
    label: 'Air Galon',
    subtitle: '701.02 · CAF / SWD',
    icon: 'droplets',
    accent: 'sky',
    coa: '701.02.00.000',
    activityCode: 'CAF',
    defaultDesc: 'Pembelian air mineral galon operasional staf kantor cabang',
    contextTip: 'Air galon ruang kerja staf masuk ke 701.02.00.000 (CAF). Jika khusus tamu/customer lounge showroom, gunakan 711.12.00.000 (SWD).',
    alternateCode: '711.12.00.000',
    alternateLabel: 'Lihat 711.12 (SWD Tamu)'
  },
  {
    key: 'listrik',
    label: 'Token PLN',
    subtitle: '720.01 · PLN',
    icon: 'zap',
    accent: 'amber',
    coa: '720.01.00.000',
    activityCode: 'PLN',
    defaultDesc: 'Pembayaran token & rekening listrik PLN showroom cabang'
  },
  {
    key: 'ac',
    label: 'Cuci AC',
    subtitle: '712.00.01 · RPR',
    icon: 'wind',
    accent: 'cyan',
    coa: '712.00.01.000',
    activityCode: 'RPR',
    defaultDesc: 'Jasa servis berkala & cuci AC showroom ruang pamer',
    contextTip: 'Jasa cuci & perbaikan AC (712.00.01.000) merupakan Obyek PPh Pasal 23. Pembelian sparepart fisik tanpa jasa masuk ke 712.00.00.000 (MNB).',
    alternateCode: '712.00.00.000',
    alternateLabel: 'Lihat 712.00 (Sparepart)'
  },
  {
    key: 'bbm',
    label: 'BBM Sales',
    subtitle: '713.00 · FUL / PDI',
    icon: 'fuel',
    accent: 'indigo',
    coa: '713.00.00.000',
    activityCode: 'FUL',
    defaultDesc: 'Pembelian BBM operasional kendaraan dinas sales cabang',
    contextTip: 'BBM operasional armada dinas menggunakan 713.00.00.000 (FUL). Untuk BBM unit Test Drive / PDI gunakan 734.00.00.000 (PDI).',
    alternateCode: '734.00.00.000',
    alternateLabel: 'Lihat 734.00 (Test Drive)'
  },
  {
    key: 'lembur',
    label: 'Lembur',
    subtitle: '701.02 · CAF / OVT',
    icon: 'clock',
    accent: 'emerald',
    coa: '701.02.00.000',
    activityCode: 'CAF',
    defaultDesc: 'Konsumsi makan lembur & piket penutupan buku cabang',
    contextTip: 'Konsumsi/nasi kotak lembur masuk 701.02.00.000 (CAF). Untuk kompensasi upah lembur tunai (Obyek PPh 21) gunakan 700.04.00.000 (OVT).',
    alternateCode: '700.04.00.000',
    alternateLabel: 'Lihat 700.04 (Upah OVT)'
  },
  {
    key: 'atk',
    label: 'ATK & SPK',
    subtitle: '722.06 · ATK',
    icon: 'file-text',
    accent: 'blue',
    coa: '722.06.00.000',
    activityCode: 'ATK',
    defaultDesc: 'Pengadaan kertas A4, alat tulis kantor & form SPK administrasi'
  }
];

function escapeRefHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Cari akun COA presisi dari Master COA live Google Spreadsheet
 */
function findCoaAccountByCode(code) {
  const target = String(code || '').trim();
  if (!target) return null;

  if (typeof getAllLeafAccounts === 'function') {
    const all = getAllLeafAccounts();
    const exact = all.find(a => a.code === target);
    if (exact) return exact;
  }

  const flatList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const rawMatch = flatList.find(r =>
    String(r.kodeSubSubBab || '').trim() === target ||
    String(r.kodeSubBab || '').trim() === target ||
    String(r.kodeCOA || '').trim() === target
  );

  if (rawMatch) {
    const hasSubSub = rawMatch.kodeSubSubBab && rawMatch.kodeSubSubBab !== '-' && rawMatch.kodeSubSubBab.includes('.');
    const name = hasSubSub ? rawMatch.namaSubSubBab : (rawMatch.namaSubBab && rawMatch.namaSubBab !== '-' ? rawMatch.namaSubBab : rawMatch.namaAkun);
    const groupCode = rawMatch.kodeBab || target.slice(0, 3) || '720';
    const groupName = rawMatch.kategoriBab || 'OPEX';
    const subgroupName = (rawMatch.namaSubBab && rawMatch.namaSubBab !== '-') ? rawMatch.namaSubBab : groupName;
    const subSubName = hasSubSub ? rawMatch.namaSubSubBab : '';

    return {
      code: target,
      name: name || target,
      groupCode,
      groupName,
      subgroupName,
      subSubName,
      hierarchyPath: subSubName && subSubName !== subgroupName
        ? `${groupName} &rsaquo; ${subgroupName} &rsaquo; <span class="font-semibold text-slate-800 dark:text-slate-100">${subSubName}</span>`
        : `${groupName} &rsaquo; <span class="font-semibold text-slate-800 dark:text-slate-100">${subgroupName}</span>`,
      cc: rawMatch.catatanPosting || 'Opex',
      tax: rawMatch.statusPajak || '-',
      detail: rawMatch.detailPenjelasan || '',
      example: rawMatch.contohRedaksi || '',
      fromLiveMaster: true
    };
  }

  // Fallback metadata jika master spreadsheet masih sinkronisasi di latar belakang
  const intent = (window.intentKeywords || []).find(k => k.coa === target);
  const groupCode = target.slice(0, 3) || '720';
  const groupName = groupCode.startsWith('70')
    ? 'EMPLOYEE COMPENSATION'
    : groupCode.startsWith('71')
      ? 'SELLING EXPENSES'
      : 'GENERAL & ADMINISTRATION';

  return {
    code: target,
    name: intent ? intent.name.replace(`${target} - `, '') : `Akun COA ${target}`,
    groupCode,
    groupName,
    subgroupName: intent ? intent.name.replace(`${target} - `, '') : groupName,
    subSubName: '',
    hierarchyPath: `${groupName} &rsaquo; <span class="font-semibold text-slate-800 dark:text-slate-100">${intent ? intent.name.replace(`${target} - `, '') : target}</span>`,
    cc: 'Opex',
    tax: '-',
    detail: '',
    example: intent ? intent.defaultDesc : '',
    fromLiveMaster: false
  };
}

/**
 * Cek apakah kode akun tersimpan di Favorit
 */
function isFavoriteAccount(code) {
  const target = String(code || '').trim();
  return (window.appState.favorites || []).some(f => f.code === target);
}

/**
 * Toggle simpan / hapus akun dari daftar Favorit Workspace
 */
function toggleFavoriteAccount(code, meta = {}) {
  const target = String(code || '').trim();
  if (!target) return false;

  const current = Array.isArray(window.appState.favorites) ? [...window.appState.favorites] : [];
  const existsIdx = current.findIndex(f => f.code === target);

  let isNowFavorite = false;
  if (existsIdx !== -1) {
    current.splice(existsIdx, 1);
    isNowFavorite = false;
    showToast(`Akun ${target} dihapus dari Favorit.`, 'info');
  } else {
    const resolved = findCoaAccountByCode(target);
    const actCode = meta.activityCode || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(target, resolved?.name || meta.name || '') : 'OPX');
    current.unshift({
      code: target,
      name: meta.name || resolved?.name || target,
      groupCode: meta.groupCode || resolved?.groupCode || target.slice(0, 3),
      activityCode: actCode,
      savedAt: new Date().toISOString()
    });
    isNowFavorite = true;
    showToast(`Akun ${target} disimpan ke Favorit Workspace.`, 'success');
  }

  window.appState.favorites = current;
  StorageManager.saveFavorites(current);

  // Sync tombol bintang di modal referensi jika sedang terbuka
  syncReferenceFavButton(target);

  // Perbarui tampilan My Workspace di Dashboard
  if (typeof renderMyWorkspace === 'function') renderMyWorkspace();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();

  return isNowFavorite;
}

/**
 * Catat riwayat akun terakhir dibuka (maks 10 akun terbaru)
 */
function recordRecentAccount(accountObj) {
  if (!accountObj || !accountObj.code) return;
  const target = String(accountObj.code).trim();
  const current = (window.appState.recentAccounts || []).filter(r => r.code !== target);

  const actCode = accountObj.activityCode || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(target, accountObj.name || '') : 'OPX');
  current.unshift({
    code: target,
    name: accountObj.name || target,
    groupCode: accountObj.groupCode || target.slice(0, 3),
    activityCode: actCode,
    openedAt: new Date().toISOString()
  });

  window.appState.recentAccounts = current.slice(0, 10);
  StorageManager.saveRecentAccounts(window.appState.recentAccounts);

  if (typeof renderMyWorkspace === 'function') renderMyWorkspace();
}

function syncReferenceFavButton(code) {
  const btn = document.getElementById('refModalFavBtn');
  if (!btn) return;
  const fav = isFavoriteAccount(code);
  btn.className = fav
    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 transition-all active:scale-95'
    : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-panel text-slate-600 dark:text-slate-300 hover:text-amber-500 transition-all active:scale-95';
  btn.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}"></i><span>${fav ? 'Tersimpan' : 'Favorit'}</span>`;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

/**
 * Buka quick reference berdasarkan key ('galon', 'listrik', 'ac', 'bbm', 'lembur', 'atk')
 */
function openQuickReference(key) {
  const item = QUICK_REFERENCE_ITEMS.find(q => q.key === key);
  if (!item) return;
  openAccountReferenceModal(item.coa, {
    activityCode: item.activityCode,
    defaultDesc: item.defaultDesc,
    contextTip: item.contextTip,
    alternateCode: item.alternateCode,
    alternateLabel: item.alternateLabel
  });
}

/**
 * Buka Modal Detail Referensi COA & Generator Text BPH 9-Karakter
 */
function openAccountReferenceModal(code, opts = {}) {
  const modal = document.getElementById('referenceDetailModal');
  const body = document.getElementById('referenceDetailBody');
  if (!modal || !body) return;

  const acc = findCoaAccountByCode(code);
  if (!acc) {
    showToast(`Akun ${code} belum ditemukan di Master COA.`, 'info');
    return;
  }

  const intent = (window.intentKeywords || []).find(k => k.coa === acc.code);
  const actCode = opts.activityCode || intent?.activityCode || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(acc.code, acc.name) : 'OPX');
  const spc = (typeof getSavedSubProfitCenter === 'function') ? getSavedSubProfitCenter() : 'V0001';

  let initialDesc = opts.defaultDesc || intent?.defaultDesc || '';
  if (!initialDesc) {
    if (acc.example && acc.example !== '-') {
      initialDesc = acc.example.replace(/^[A-Z0-9]{5}-[A-Z0-9]{3}\s+/i, '').trim();
    } else {
      initialDesc = acc.name;
    }
  }

  const contextTip = opts.contextTip || intent?.contextTip || '';
  const initialBph = `${spc}-${actCode} ${initialDesc}`;

  // Catat ke riwayat akun terakhir dibuka
  recordRecentAccount({
    code: acc.code,
    name: acc.name,
    groupCode: acc.groupCode,
    activityCode: actCode
  });

  // Kategori BAB color & label
  const gCode = String(acc.groupCode || '720');
  const babMeta = gCode.startsWith('70')
    ? { label: '700 Employee Expense', cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25' }
    : gCode.startsWith('71')
      ? { label: '710 Selling Expense', cls: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25' }
      : { label: '720 General & Admin', cls: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25' };

  const isTaxSubject = acc.tax && acc.tax.toLowerCase().includes('obyek pph') && !acc.tax.toLowerCase().includes('bukan obyek');
  const taxBadgeClass = isTaxSubject
    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 font-bold'
    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium';

  const fav = isFavoriteAccount(acc.code);
  const safeCodeJs = acc.code.replace(/'/g, "\\'");
  const safeNameJs = (acc.name || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');

  const knownSpcs = ['V0001', 'V0002', 'V0003', 'V0004', 'V0005', 'SP22X', 'SSP01', 'DMS01'];
  const spcSelectVal = knownSpcs.includes(spc) ? spc : 'CUSTOM';

  body.innerHTML = `
    <!-- Header Identitas Akun -->
    <div class="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200/60 dark:border-white/10">
      <div class="space-y-1.5 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-3 py-1 rounded-xl font-mono font-bold text-sm sm:text-base bg-blue-600/12 text-blue-600 dark:text-blue-400 border border-blue-500/25">
            ${escapeRefHtml(acc.code)}
          </span>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${babMeta.cls}">
            ${babMeta.label}
          </span>
          ${acc.tax && acc.tax !== '-' ? `
            <span class="px-2 py-0.5 rounded-lg text-[10px] font-mono border ${taxBadgeClass}">
              ${escapeRefHtml(acc.tax)}
            </span>
          ` : ''}
        </div>
        <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
          ${escapeRefHtml(acc.name)}
        </h3>
        <p class="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          ${acc.hierarchyPath}
        </p>
      </div>

      <div class="flex items-center gap-1.5 flex-shrink-0">
        <button
          id="refModalFavBtn"
          type="button"
          onclick="toggleFavoriteAccount('${safeCodeJs}', { name: '${safeNameJs}', groupCode: '${gCode}', activityCode: '${actCode}' })"
          class="${fav ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 transition-all active:scale-95' : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-panel text-slate-600 dark:text-slate-300 hover:text-amber-500 transition-all active:scale-95'}"
        >
          <i data-lucide="star" class="w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}"></i>
          <span class="hidden sm:inline">${fav ? 'Tersimpan' : 'Favorit'}</span>
        </button>
        <button
          type="button"
          onclick="closeAccountReferenceModal()"
          class="p-2 rounded-xl hover:bg-slate-500/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          title="Tutup (ESC)"
        >
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
    </div>

    <!-- Generator Standar Text BPH 9-Karakter -->
    <div class="p-4 rounded-2xl bg-gradient-to-br from-blue-600/8 via-indigo-600/6 to-transparent border border-blue-500/20 space-y-3">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div class="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400">
          <i data-lucide="file-badge-2" class="w-4 h-4"></i>
          <span>Standar Teks BPH Astra DSO (9 Karakter Awalan)</span>
        </div>
        <div id="refBphBadge">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 9-Char Valid
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
        <div class="sm:col-span-4">
          <label class="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">SUB PROFIT CENTER (5-CHAR)</label>
          <div class="flex gap-1.5">
            <select id="refSpcSelect" onchange="handleRefSpcPreset(this.value)" class="flex-1 glass-input text-xs font-mono font-bold px-2.5 py-2 rounded-xl focus:outline-none">
              <option value="V0001" ${spcSelectVal === 'V0001' ? 'selected' : ''}>V0001 · Ahmad Yani</option>
              <option value="V0002" ${spcSelectVal === 'V0002' ? 'selected' : ''}>V0002 · Soekarno Hatta</option>
              <option value="V0003" ${spcSelectVal === 'V0003' ? 'selected' : ''}>V0003 · Bandar Jaya</option>
              <option value="V0004" ${spcSelectVal === 'V0004' ? 'selected' : ''}>V0004 · Lampung Timur</option>
              <option value="V0005" ${spcSelectVal === 'V0005' ? 'selected' : ''}>V0005 · Lampung Utara</option>
              <option value="SP22X" ${spcSelectVal === 'SP22X' ? 'selected' : ''}>SP22X · DSP</option>
              <option value="SSP01" ${spcSelectVal === 'SSP01' ? 'selected' : ''}>SSP01 · SSP</option>
              <option value="DMS01" ${spcSelectVal === 'DMS01' ? 'selected' : ''}>DMS01 · DMS</option>
              <option value="CUSTOM" ${spcSelectVal === 'CUSTOM' ? 'selected' : ''}>Custom...</option>
            </select>
            <input
              id="refSpcInput"
              type="text"
              maxlength="5"
              value="${escapeRefHtml(spc)}"
              oninput="updateRefBphPreview()"
              class="${spcSelectVal === 'CUSTOM' ? '' : 'hidden'} w-20 glass-input text-xs font-mono font-bold uppercase text-center px-2 py-2 rounded-xl focus:outline-none"
              placeholder="V0001"
            >
          </div>
        </div>

        <div class="sm:col-span-2">
          <label class="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">AKTIVITAS</label>
          <input
            id="refActInput"
            type="text"
            maxlength="3"
            value="${escapeRefHtml(actCode)}"
            oninput="updateRefBphPreview()"
            class="w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-2 rounded-xl focus:outline-none text-blue-600 dark:text-blue-400"
          >
        </div>

        <div class="sm:col-span-6">
          <label class="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">URAIAN TRANSAKSI BPH</label>
          <input
            id="refDescInput"
            type="text"
            value="${escapeRefHtml(initialDesc)}"
            oninput="updateRefBphPreview()"
            class="w-full glass-input text-xs px-3 py-2 rounded-xl focus:outline-none"
          >
        </div>
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
        <input
          id="refBphPreview"
          type="text"
          readonly
          value="${escapeRefHtml(initialBph)}"
          class="flex-1 font-mono text-xs sm:text-sm font-bold py-2.5 px-3.5 rounded-xl bg-white/90 dark:bg-slate-950/70 border border-blue-500/30 text-blue-700 dark:text-blue-300 select-all focus:outline-none"
        >
        <button
          type="button"
          onclick="copyRefModalBph()"
          class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/25 transition-all active:scale-95 flex-shrink-0"
        >
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          <span>Salin Teks BPH</span>
        </button>
      </div>
    </div>

    <!-- Detail Penjelasan & Coverage (Kolom G & H) -->
    <div class="space-y-2.5 text-xs">
      ${acc.detail && acc.detail !== '-' ? `
        <div class="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10 space-y-1">
          <div class="flex items-center gap-1.5 font-bold text-[11px] text-slate-800 dark:text-slate-100">
            <i data-lucide="info" class="w-3.5 h-3.5 text-blue-500"></i>
            <span>Penjelasan & Cakupan Akun (Master SO 2021)</span>
          </div>
          <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${escapeRefHtml(acc.detail)}</p>
        </div>
      ` : !acc.fromLiveMaster ? `
        <div class="p-3 rounded-2xl bg-blue-500/5 border border-blue-500/15 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-blue-500 flex-shrink-0"></i>
          <span>Menampilkan referensi standar. Sinkronkan Master COA di halaman Book/Setting untuk detail lengkap Kolom G & H dari Spreadsheet.</span>
        </div>
      ` : ''}

      ${acc.example && acc.example !== '-' ? `
        <div class="px-3.5 py-2.5 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <span class="font-semibold text-slate-700 dark:text-slate-200 flex-shrink-0">Contoh Redaksi Master:</span>
          <span class="font-mono text-slate-600 dark:text-slate-300 break-words">"${escapeRefHtml(acc.example)}"</span>
        </div>
      ` : ''}

      ${contextTip ? `
        <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300 flex items-start justify-between gap-2.5 flex-wrap">
          <div class="flex items-start gap-2 flex-1 min-w-[200px]">
            <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5"></i>
            <p class="leading-relaxed">${escapeRefHtml(contextTip)}</p>
          </div>
          ${opts.alternateCode ? `
            <button
              type="button"
              onclick="openAccountReferenceModal('${opts.alternateCode}')"
              class="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 font-semibold text-[11px] transition-colors whitespace-nowrap"
            >
              ${escapeRefHtml(opts.alternateLabel || opts.alternateCode)} &rarr;
            </button>
          ` : ''}
        </div>
      ` : ''}
    </div>

    <!-- Footer Actions -->
    <div class="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between flex-wrap gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick="copyAccountCode('${safeCodeJs}')"
          class="px-3 py-2 rounded-xl glass-panel hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold flex items-center gap-1.5 transition-all"
        >
          <i data-lucide="hash" class="w-3.5 h-3.5"></i>
          <span>Salin Nomor Akun</span>
        </button>

        <button
          type="button"
          onclick="createNoteFromReference('${safeCodeJs}', '${safeNameJs}')"
          class="px-3 py-2 rounded-xl glass-panel hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-semibold flex items-center gap-1.5 transition-all"
        >
          <i data-lucide="notebook-pen" class="w-3.5 h-3.5"></i>
          <span>Catat di Notes</span>
        </button>
      </div>

      <button
        type="button"
        onclick="closeAccountReferenceModal(); jumpToCoaDictionary('${safeCodeJs}')"
        class="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 transition-all"
      >
        <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
        <span>Lihat di Book</span>
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function closeAccountReferenceModal() {
  const modal = document.getElementById('referenceDetailModal');
  if (modal) modal.classList.add('hidden');
}

function handleRefSpcPreset(val) {
  const inp = document.getElementById('refSpcInput');
  if (!inp) return;
  if (val === 'CUSTOM') {
    inp.classList.remove('hidden');
    inp.focus();
  } else {
    inp.classList.add('hidden');
    inp.value = val;
    if (typeof setGlobalSubProfitCenter === 'function') {
      setGlobalSubProfitCenter(val);
    }
    updateRefBphPreview();
  }
}

function updateRefBphPreview() {
  const spcEl = document.getElementById('refSpcInput');
  const actEl = document.getElementById('refActInput');
  const descEl = document.getElementById('refDescInput');
  const previewEl = document.getElementById('refBphPreview');
  const badgeEl = document.getElementById('refBphBadge');
  if (!spcEl || !actEl || !descEl || !previewEl) return;

  const spc = spcEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (spcEl.value !== spc) spcEl.value = spc;

  const act = actEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (actEl.value !== act) actEl.value = act;

  const desc = descEl.value.replace(/_/g, ' ').trimStart();
  previewEl.value = `${spc}-${act} ${desc}`.trimEnd();

  const valid = spc.length === 5 && act.length === 3 && desc.trim().length > 0;
  if (badgeEl) {
    badgeEl.innerHTML = valid
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 9-Char Valid</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Wajib 5+3 Char</span>`;
  }
}

function copyRefModalBph() {
  const previewEl = document.getElementById('refBphPreview');
  if (!previewEl) return;
  const text = previewEl.value.trim();
  if (!text) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Teks BPH "${text}" berhasil disalin!`, 'success');
    }).catch(() => {
      if (typeof fallbackCopy === 'function') fallbackCopy(text);
      showToast('Teks BPH disalin ke clipboard!', 'success');
    });
  } else {
    if (typeof fallbackCopy === 'function') fallbackCopy(text);
    showToast('Teks BPH disalin ke clipboard!', 'success');
  }
}

function createNoteFromReference(code, name) {
  const bph = document.getElementById('refBphPreview')?.value?.trim() || '';
  closeAccountReferenceModal();
  if (typeof openNoteModal === 'function') {
    openNoteModal(null, {
      title: `Referensi ${code} — ${name}`,
      content: bph ? `Format Teks BPH:\n${bph}\n\nCatatan:` : '',
      tag: 'BPH & COA',
      coaCode: code
    });
  }
}

// Expose globally
window.QUICK_REFERENCE_ITEMS = QUICK_REFERENCE_ITEMS;
window.findCoaAccountByCode = findCoaAccountByCode;
window.isFavoriteAccount = isFavoriteAccount;
window.toggleFavoriteAccount = toggleFavoriteAccount;
window.recordRecentAccount = recordRecentAccount;
window.openQuickReference = openQuickReference;
window.openAccountReferenceModal = openAccountReferenceModal;
window.closeAccountReferenceModal = closeAccountReferenceModal;
window.handleRefSpcPreset = handleRefSpcPreset;
window.updateRefBphPreview = updateRefBphPreview;
window.copyRefModalBph = copyRefModalBph;
window.createNoteFromReference = createNoteFromReference;
