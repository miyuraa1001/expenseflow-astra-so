/**
 * js/modules/search.js
 * Smart Spotlight Search Modal & Generator Standar Text BPH Astra DSO (SO 2021)
 * 
 * Standar Text BPH Astra Daihatsu Sales Operation:
 * Format: [XXXXX]-[YYY] [Keterangan Transaksi]
 * - XXXXX (5 Karakter): Kode Sub Profit Center Cabang (cth: V0001, V0002, SP22X)
 * - YYY (3 Karakter): Kode Klasifikasi Aktivitas Operasional (cth: CAF, SWD, RPR, FUL, GNS, CUC, ATK)
 * - Tanda hubung '-' TANPA spasi sebelum dan sesudahnya (Wajib ketat 9 karakter awalan 'XXXXX-YYY ')
 * - Keterangan: Deskripsi transaksi baku siap pakai
 */

const STORAGE_KEY_SPC = 'EF_SUB_PROFIT_CENTER';
let currentGlobalSpc = localStorage.getItem(STORAGE_KEY_SPC) || 'V0001';

/**
 * Buka modal spotlight search dan pasang autofocus
 */
function openSearchModal(initialQuery = '') {
  const modal = document.getElementById('searchModal');
  const input = document.getElementById('smartSearchInput');
  const spcSelect = document.getElementById('globalSpcSelect');
  const spcCustom = document.getElementById('globalSpcCustom');

  if (!modal) return;
  modal.classList.remove('hidden');

  // Sinkronkan dropdown SPC global dengan nilai tersimpan
  const savedSpc = getSavedSubProfitCenter();
  if (spcSelect) {
    const knownValues = ['V0001', 'V0002', 'V0003', 'V0004', 'V0005', 'SP22X', 'SSP01', 'DMS01'];
    if (knownValues.includes(savedSpc)) {
      spcSelect.value = savedSpc;
      if (spcCustom) spcCustom.classList.add('hidden');
    } else {
      spcSelect.value = 'CUSTOM';
      if (spcCustom) {
        spcCustom.classList.remove('hidden');
        spcCustom.value = savedSpc;
      }
    }
  }

  if (input) {
    input.value = initialQuery;
    setTimeout(() => {
      input.focus();
      if (initialQuery) input.select();
    }, 60);
  }

  handleSmartSearch(initialQuery);
}

/**
 * Tutup modal spotlight search
 */
function closeSearchModal() {
  const modal = document.getElementById('searchModal');
  if (modal) modal.classList.add('hidden');
}

/**
 * Ambil Sub Profit Center aktif
 */
function getSavedSubProfitCenter() {
  return currentGlobalSpc || 'V0001';
}

/**
 * Handler pergantian Sub Profit Center global
 */
function setGlobalSubProfitCenter(value) {
  const customInput = document.getElementById('globalSpcCustom');
  if (value === 'CUSTOM') {
    if (customInput) {
      customInput.classList.remove('hidden');
      customInput.value = currentGlobalSpc || 'V0001';
      customInput.focus();
    }
    return;
  }

  if (customInput) customInput.classList.add('hidden');
  currentGlobalSpc = (value || 'V0001').toUpperCase().trim().slice(0, 5);
  localStorage.setItem(STORAGE_KEY_SPC, currentGlobalSpc);

  // Perbarui seluruh input Sub Profit Center di card yang sedang tampil
  document.querySelectorAll('.card-spc-input').forEach(inp => {
    inp.value = currentGlobalSpc;
    const cardId = inp.dataset.cardId;
    if (cardId) updateCardBphPreview(cardId);
  });
}

/**
 * Handler input custom Sub Profit Center (5 karakter)
 */
function setCustomGlobalSpc(val) {
  const cleaned = (val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const customInput = document.getElementById('globalSpcCustom');
  if (customInput && customInput.value !== cleaned) customInput.value = cleaned;

  if (cleaned.length === 5) {
    currentGlobalSpc = cleaned;
    localStorage.setItem(STORAGE_KEY_SPC, currentGlobalSpc);
    document.querySelectorAll('.card-spc-input').forEach(inp => {
      inp.value = currentGlobalSpc;
      const cardId = inp.dataset.cardId;
      if (cardId) updateCardBphPreview(cardId);
    });
  }
}

/**
 * Ekstraksi seluruh akun leaf dari hierarki atau flat list Google Spreadsheet
 * Membaca lengkap seluruh 10 kolom master database COA OPEX 2021 Presisi Full:
 * Kolom 0-5: Kode & Nama Hierarki (Bab, Sub-Bab, Sub-Sub-Bab)
 * Kolom 6 (G): Detail Penjelasan & Coverage
 * Kolom 7 (H): Contoh Redaksi Transaksi BPH
 * Kolom 8 (I): Status Pajak
 * Kolom 9 (J): Catatan Posting / Sistem
 */
function getAllLeafAccounts() {
  const allAccounts = [];
  const flatList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];

  if (flatList.length > 0) {
    flatList.forEach((item, idx) => {
      let code = '';
      let name = '';
      let hasSubSub = false;

      // Prioritas 1: Kode Sub-Sub-Bab (jika ada dan bukan '-')
      if (item.kodeSubSubBab && item.kodeSubSubBab !== '-' && item.kodeSubSubBab.includes('.')) {
        code = item.kodeSubSubBab;
        name = (item.namaSubSubBab && item.namaSubSubBab !== '-') ? item.namaSubSubBab : (item.namaSubBab || item.namaAkun);
        hasSubSub = true;
      }
      // Prioritas 2: Kode Sub-Bab (jika bukan baris penutup sub-bab murni)
      else if (item.kodeSubBab && item.kodeSubBab !== '-' && item.kodeSubBab.includes('.')) {
        code = item.kodeSubBab;
        name = (item.namaSubBab && item.namaSubBab !== '-') ? item.namaSubBab : item.namaAkun;
      }
      // Prioritas 3: Kode COA flat
      else if (item.kodeCOA && item.kodeCOA.includes('.')) {
        code = item.kodeCOA;
        name = item.namaAkun;
      }

      if (!code || !name) return;

      const groupCode = item.kodeBab || code.slice(0, 3) || '720';
      const groupName = item.kategoriBab || 'OPEX';
      const subgroupName = (item.namaSubBab && item.namaSubBab !== '-') ? item.namaSubBab : groupName;
      const subSubName = (hasSubSub && item.namaSubSubBab && item.namaSubSubBab !== '-') ? item.namaSubSubBab : '';

      // Rakit Breadcrumb Hierarki Lengkap: [BAB] › [Sub-Bab] (› [Sub-Sub-Bab])
      const hierarchyPath = subSubName && subSubName !== subgroupName
        ? `${groupName} &rsaquo; ${subgroupName} &rsaquo; <span class="font-bold text-slate-700 dark:text-slate-200">${subSubName}</span>`
        : `${groupName} &rsaquo; <span class="font-bold text-slate-700 dark:text-slate-200">${subgroupName}</span>`;

      const color = groupCode.startsWith('70') ? 'emerald' : groupCode.startsWith('71') ? 'indigo' : 'blue';

      allAccounts.push({
        id: `coa_${idx}_${code.replace(/[^a-zA-Z0-9]/g, '_')}`,
        code: code,
        name: name,
        groupCode: groupCode,
        groupName: groupName,
        subgroupCode: item.kodeSubBab || groupCode,
        subgroupName: subgroupName,
        subSubName: subSubName,
        hierarchyPath: hierarchyPath,
        color: color,
        cc: item.catatanPosting || 'Opex',
        tax: item.statusPajak || 'Bukan Obyek PPh',
        detail: item.detailPenjelasan || '',
        example: item.contohRedaksi || ''
      });
    });

    return allAccounts;
  }

  // Fallback hierarki tree lokal jika flat list spreadsheet sedang memuat
  const tree = window.appState.masterCoaTree || window.astraCoaDatabase || [];
  let fallbackIdx = 0;
  tree.forEach(group => {
    (group.subgroups || []).forEach(sg => {
      (sg.accounts || []).forEach(acc => {
        fallbackIdx++;
        allAccounts.push({
          id: `fallback_${fallbackIdx}_${acc.code.replace(/[^a-zA-Z0-9]/g, '_')}`,
          code: acc.code,
          name: acc.name,
          groupCode: group.groupCode,
          groupName: group.groupName,
          subgroupCode: sg.code,
          subgroupName: sg.name,
          subSubName: '',
          hierarchyPath: `${group.groupName} &rsaquo; <span class="font-bold">${sg.name}</span>`,
          color: group.color || 'blue',
          cc: acc.cc || 'Opex',
          tax: acc.tax || 'Bukan Obyek PPh',
          detail: acc.detail || '',
          example: acc.example || ''
        });
      });
    });
  });

  return allAccounts;
}

/**
 * Filter dan cari akun menggunakan Smart Intent Matcher & Fulltext Search
 */
function handleSmartSearch(rawQuery) {
  const container = document.getElementById('smartSearchResultsContainer');
  const statsEl = document.getElementById('searchResultStats');
  if (!container) return;

  const query = (rawQuery || '').trim().toLowerCase();
  const allAccounts = getAllLeafAccounts();
  const keywords = window.intentKeywords || [];

  // Tampilan Kosong (Empty State dengan Pencarian Populer Cabang yang Rapi & Berjarak)
  if (!query) {
    if (statsEl) statsEl.textContent = 'Ketik pengeluaran atau pilih topik cepat cabang di bawah:';
    container.innerHTML = `
      <div class="space-y-4 py-2 pb-8">
        <div class="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs shadow-sm">
          <div class="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400 mb-1.5">
            <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"/></svg>
            <span class="text-xs uppercase tracking-wide">Pencarian Cerdas & Generator Text BPH Astra DSO</span>
          </div>
          <p class="text-slate-600 dark:text-slate-300 leading-relaxed">
            Ketik transaksi harian bahasa Indonesia (seperti <em>"pembelian galon"</em>, <em>"cuci wearpack"</em>, <em>"servis ac"</em>, <em>"solar genset"</em>, <em>"bbm test drive"</em>). Sistem otomatis mencocokkan ke database COA 2021 Presisi Full dan merakit **Text BPH Standar (9 karakter awalan)** siap copy-paste ke SAP.
          </p>
        </div>

        <div>
          <div class="flex items-center justify-between mb-2.5">
            <h4 class="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
              Pencarian Populer Cabang:
            </h4>
            <span class="text-[10px] text-slate-400 font-mono">1-Klik Langsung Cari</span>
          </div>
          <div class="flex flex-wrap gap-2 text-xs">
            <button onclick="selectQuickSearchTag('pembelian galon')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              💧 Pembelian Galon Kantor
            </button>
            <button onclick="selectQuickSearchTag('air galon customer')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              ☕ Air Galon & Snack Tamu
            </button>
            <button onclick="selectQuickSearchTag('cuci wearpack')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🛠️ Cuci Wearpack Mekanik
            </button>
            <button onclick="selectQuickSearchTag('servis ac')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              ❄️ Servis & Cuci AC
            </button>
            <button onclick="selectQuickSearchTag('solar genset')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              ⛽ Solar Cadangan Genset
            </button>
            <button onclick="selectQuickSearchTag('token listrik pln')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              ⚡ Listrik PLN Showroom
            </button>
            <button onclick="selectQuickSearchTag('bbm test drive')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🚗 BBM Test Drive / PDI
            </button>
            <button onclick="selectQuickSearchTag('atk')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              📝 Kertas & ATK Kantor
            </button>
            <button onclick="selectQuickSearchTag('makan lembur')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🍱 Nasi Kotak Lembur
            </button>
            <button onclick="selectQuickSearchTag('uang lembur')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              ⏰ Uang Lembur Tunai
            </button>
            <button onclick="selectQuickSearchTag('wifi')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🌐 Wifi Internet Cabang
            </button>
            <button onclick="selectQuickSearchTag('towing')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🚚 Towing Kirim Mobil
            </button>
            <button onclick="selectQuickSearchTag('pameran mall')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🎪 Pameran Mall
            </button>
            <button onclick="selectQuickSearchTag('security')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🛡️ Satpam & Keamanan
            </button>
            <button onclick="selectQuickSearchTag('sewa gedung')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🏢 Sewa Gedung / Ruko
            </button>
            <button onclick="selectQuickSearchTag('sewa fotocopy')" class="px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm">
              🖨️ Sewa Mesin Fotocopy
            </button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const queryTokens = query.split(/\s+/).filter(Boolean);

  // 1. Scoring & Matching Engine
  const scoredResults = allAccounts.map(acc => {
    let score = 0;
    let matchReason = '';
    let matchedActivityCode = '';
    let matchedDefaultDesc = '';
    let matchedContextTip = '';

    // A. Smart Intent Matching (Prioritas istilah bahasa Indonesia)
    keywords.forEach(item => {
      if (item.coa === acc.code && Array.isArray(item.trigger)) {
        let bestScore = 0;
        item.trigger.forEach(rawT => {
          const t = rawT.toLowerCase().trim();
          if (t === query) {
            bestScore = Math.max(bestScore, 100);
          } else if (t.includes(' ') && query.includes(t)) {
            bestScore = Math.max(bestScore, 90);
          } else if (query.includes(' ') && t.includes(query)) {
            bestScore = Math.max(bestScore, 85);
          } else if (queryTokens.includes(t)) {
            bestScore = Math.max(bestScore, 75);
          } else if (queryTokens.some(tok => tok.length > 2 && t.includes(tok))) {
            bestScore = Math.max(bestScore, 60);
          }
        });

        if (bestScore > 0) {
          score += bestScore;
          matchReason = 'Kecocokan Bahasa Alami Smart Matcher';
          matchedActivityCode = item.activityCode || '';
          matchedDefaultDesc = item.defaultDesc || '';
          matchedContextTip = item.contextTip || '';
        }
      }
    });

    // B. Pencocokan Nama Akun COA
    const nameLower = acc.name.toLowerCase();
    if (nameLower === query) {
      score += 70;
      matchReason = matchReason || 'Nama Akun COA Persis';
    } else if (nameLower.includes(query)) {
      score += 50;
      matchReason = matchReason || 'Nama Akun COA';
    } else if (queryTokens.some(tok => tok.length > 2 && nameLower.includes(tok))) {
      score += 25;
      matchReason = matchReason || 'Kata Kunci Nama Akun';
    }

    // C. Pencocokan Kode COA (e.g. 701.02 atau 712)
    if (acc.code.includes(query)) {
      score += 65;
      matchReason = matchReason || 'Nomor Akun COA';
    }

    // D. Pencocokan Kolom G (Detail Penjelasan & Coverage)
    const detailLower = acc.detail ? acc.detail.toLowerCase() : '';
    if (detailLower.includes(query)) {
      score += 35;
      matchReason = matchReason || 'Detail Ruang Lingkup Akun (Kolom G)';
    } else if (queryTokens.some(tok => tok.length > 3 && detailLower.includes(tok))) {
      score += 20;
      matchReason = matchReason || 'Detail Ruang Lingkup Akun';
    }

    // E. Pencocokan Kolom H (Contoh Redaksi Transaksi BPH)
    const exampleLower = acc.example ? acc.example.toLowerCase() : '';
    if (exampleLower.includes(query)) {
      score += 30;
      matchReason = matchReason || 'Contoh Redaksi Transaksi (Kolom H)';
    }

    // F. Pencocokan Sub-Bab / Bab
    if (acc.subgroupName && acc.subgroupName.toLowerCase().includes(query)) {
      score += 15;
    }

    return {
      ...acc,
      score,
      matchReason,
      matchedActivityCode,
      matchedDefaultDesc,
      matchedContextTip
    };
  }).filter(item => item.score > 0);

  // Urutkan dari skor tertinggi
  scoredResults.sort((a, b) => b.score - a.score);

  if (statsEl) {
    statsEl.textContent = `Ditemukan ${scoredResults.length} akun relevan untuk "${rawQuery}":`;
  }

  // Tampilan saat tidak ada hasil
  if (scoredResults.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center glass-panel rounded-3xl space-y-3.5 border border-slate-200/60 dark:border-white/10">
        <div class="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto text-xl font-bold">
          🔍
        </div>
        <h4 class="font-bold text-sm text-slate-800 dark:text-slate-100">Akun Tidak Ditemukan</h4>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
          Tidak ditemukan akun COA yang cocok untuk <em>"${rawQuery}"</em>. Pastikan kata kunci umum cabang atau ajukan penambahan akun leaf baru ke Controller.
        </p>
        <div class="pt-2 flex justify-center gap-2">
          <button onclick="closeSearchModal(); openProposalDrawer();" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md transition-all">
            + Ajukan Akun Baru ke Controller
          </button>
        </div>
      </div>
    `;
    return;
  }

  const activeSpc = getSavedSubProfitCenter();

  // Render Result Cards dengan Struktur 4-Layer Wajib
  container.innerHTML = scoredResults.map((item, idx) => {
    const cardId = `c_${idx}`;

    // Tentukan Activity Code 3-huruf
    const activityCode = item.matchedActivityCode || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(item.code, item.name, rawQuery) : 'OPX');

    // Tentukan Default Keterangan Transaksi
    let initialDesc = item.matchedDefaultDesc;
    if (!initialDesc) {
      if (item.example) {
        // Bersihkan contoh redaksi dari prefix lama jika ada
        initialDesc = item.example.replace(/^[A-Z0-9]{5}-[A-Z0-9]{3}\s+/i, '').replace(/^V\d+[-_]/i, '').trim();
      } else {
        initialDesc = item.name;
      }
    }

    // Deteksi Contextual Tip jika belum terisi dari intent
    let contextTip = item.matchedContextTip;
    if (!contextTip) {
      const q = rawQuery.toLowerCase();
      if (q.includes('galon')) {
        if (item.code === '701.02.00.000') {
          contextTip = '💡 Konteks Akun: Akun Cafetaria (CAF) khusus untuk konsumsi staf/karyawan (galon ruang kerja staf, makan piket, konsumsi lembur). Jika untuk tamu/pelanggan showroom, gunakan akun 711.12.00.000 (SWD).';
        } else if (item.code === '711.12.00.000') {
          contextTip = '💡 Konteks Akun: Akun Relations Support (SWD) khusus konsumsi/snack tamu customer showroom. Jika untuk konsumsi staf internal kantor, gunakan akun 701.02.00.000 (CAF).';
        }
      } else if (q.includes('bbm') || q.includes('solar')) {
        if (item.code.startsWith('713')) {
          contextTip = '💡 Konteks Akun: Jika BBM untuk armada unit test drive calon pembeli atau mobil baru PDI, alokasikan ke akun 734.00.00.000 (PDI). Jika untuk genset kantor, gunakan kode aktivitas GNS.';
        } else if (item.code.startsWith('734')) {
          contextTip = '💡 Konteks Akun: Akun PDI khusus untuk bahan bakar unit test drive showroom & perawatan delivery unit baru.';
        }
      } else if (q.includes('ac') || q.includes('servis')) {
        if (item.code === '712.00.01.000') {
          contextTip = '💡 Konteks Pajak: Akun 712.00.01.000 (RPR) merupakan *Obyek PPh 23 atas jasa pemeliharaan/perbaikan. Jika hanya membeli sparepart/material fisik tanpa ongkos kerja, gunakan akun 712.00.00.000 (MNB).';
        } else if (item.code === '712.00.00.000') {
          contextTip = '💡 Konteks Pajak: Akun 712.00.00.000 (MNB) untuk pengadaan material/sparepart fisik tanpa jasa kerja.';
        }
      } else if (q.includes('lembur')) {
        if (item.code.startsWith('700.04')) {
          contextTip = '💡 Konteks Akun: Akun 700.04.00.000 (OVT) khusus untuk kompensasi upah lembur tunai (Obyek PPh 21). Jika pengeluaran berupa konsumsi/nasi kotak saat lembur, gunakan akun 701.02.00.000 (CAF).';
        }
      }
    }

    // Deteksi Badge Pajak (Merah/Rose jika Obyek PPh, Neutral jika Bukan Obyek)
    const isTaxSubject = item.tax && (item.tax.toLowerCase().includes('obyek pph') && !item.tax.toLowerCase().includes('bukan obyek'));
    const taxBadgeClass = isTaxSubject
      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-bold'
      : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium';

    // Inisialisasi kalimat Text BPH terakit awal
    const initialBphText = `${activeSpc}-${activityCode} ${initialDesc}`;

    return `
      <div class="p-4 sm:p-5 rounded-3xl glass-panel space-y-3.5 border border-slate-200/60 dark:border-white/10 hover:border-blue-500/40 transition-all shadow-md">
        
        <!-- LAYER 1: HEADER IDENTITAS AKUN & BADGE STATUS -->
        <div class="flex items-start justify-between flex-wrap gap-2 pb-2 border-b border-slate-200/50 dark:border-white/5">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-xl font-mono font-bold text-sm sm:text-base ${item.color === 'indigo' ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30' : item.color === 'emerald' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'}">
                ${item.code}
              </span>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/20 uppercase">
                ${item.groupCode.startsWith('70') ? 'EMPLOYEE (700)' : item.groupCode.startsWith('71') ? 'SELLING (710)' : 'ADMIN (720)'}
              </span>
            </div>
            <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug pt-0.5">
              ${item.name}
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              ${item.hierarchyPath}
            </p>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap self-start">
            <!-- Badge Status Pajak (Kolom I) -->
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-lg ${taxBadgeClass}" title="Status Perpajakan (Kolom I Spreadsheet)">
              ${item.tax}
            </span>
            <!-- Badge Catatan Sistem (Kolom J) -->
            ${item.cc && item.cc !== '-' ? `
              <span class="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold" title="Catatan Sistem / Posting (Kolom J Spreadsheet)">
                ${item.cc}
              </span>
            ` : ''}
          </div>
        </div>

        <!-- LAYER 2: GENERATOR STANDAR TEXT BPH (XXXXX-YYY KETERANGAN) -->
        <div class="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-blue-500/5 via-indigo-500/5 to-transparent border border-blue-500/20 space-y-2.5">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[11px] font-mono">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"/></svg>
              <span>GENERATOR TEXT BPH ASTRA DSO (9-CHAR WAJIB):</span>
            </div>
            <div id="badge_${cardId}">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>✓ 9-Char BPH Valid
              </span>
            </div>
          </div>

          <!-- Input Komponen Format BPH (Sub Profit Center - Activity Code Deskripsi) -->
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <!-- Sub Profit Center (5 Char) -->
            <div class="sm:col-span-3">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">SUB PROFIT CENTER (5-CHAR):</label>
              <input 
                id="spc_${cardId}"
                type="text" 
                maxlength="5" 
                value="${activeSpc}" 
                data-card-id="${cardId}"
                oninput="updateCardBphPreview('${cardId}')"
                class="card-spc-input w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-1.5 rounded-xl focus:outline-none"
                placeholder="V0001"
              >
            </div>

            <!-- Kode Aktivitas (3 Char) -->
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">AKTIVITAS (3-CHAR):</label>
              <input 
                id="act_${cardId}"
                type="text" 
                maxlength="3" 
                value="${activityCode}" 
                oninput="updateCardBphPreview('${cardId}')"
                class="w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-1.5 rounded-xl focus:outline-none text-blue-600 dark:text-blue-400"
                placeholder="CAF"
              >
            </div>

            <!-- Deskripsi Transaksi -->
            <div class="sm:col-span-7">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">KETERANGAN TRANSAKSI:</label>
              <input 
                id="desc_${cardId}"
                type="text" 
                value="${initialDesc}" 
                oninput="updateCardBphPreview('${cardId}')"
                class="w-full glass-input text-xs px-2.5 py-1.5 rounded-xl focus:outline-none"
                placeholder="Deskripsi transaksi..."
              >
            </div>
          </div>

          <!-- Highlight Box Preview Siap Salin & Tombol 1-Click Copy -->
          <div class="flex items-center gap-2 pt-1">
            <div class="relative flex-1">
              <input 
                id="preview_${cardId}" 
                type="text" 
                readonly 
                value="${initialBphText}" 
                class="w-full font-mono text-xs font-bold py-2 px-3 rounded-xl bg-white/80 dark:bg-black/40 border border-blue-500/30 text-blue-700 dark:text-blue-300 select-all focus:outline-none"
              >
              <span class="absolute right-2 top-1.5 text-[9px] font-mono text-slate-400 hidden sm:inline">9-Char Guardrail</span>
            </div>
            
            <button 
              onclick="copyBphText('${cardId}')" 
              class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-blue-500/25 transition-all flex-shrink-0 active:scale-95"
              title="Salin Kalimat BPH ke Clipboard"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"/></svg>
              <span>Salin BPH</span>
            </button>
          </div>
        </div>

        <!-- LAYER 3: DETAIL PENJELASAN & COVERAGE (KOLOM G & H SPREADSHEET) -->
        <div class="space-y-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
          ${item.detail ? `
            <div class="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 space-y-1">
              <div class="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[11px]">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"/></svg>
                <span>Detail Penjelasan & Coverage Akun (Kolom G):</span>
              </div>
              <p class="leading-relaxed text-[11px] sm:text-xs">${item.detail}</p>
            </div>
          ` : ''}

          ${item.example ? `
            <div class="px-3 py-2 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <span class="font-bold text-slate-700 dark:text-slate-200 font-sans shrink-0">Contoh Redaksi Voucher:</span>
              <span class="truncate">"${item.example}"</span>
            </div>
          ` : ''}

          <!-- Contextual Warning Tip (Jika ada potensi ambigu/pajak) -->
          ${contextTip ? `
            <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <span class="shrink-0 mt-0.5">⚠️</span>
              <p class="leading-relaxed">${contextTip}</p>
            </div>
          ` : ''}
        </div>

        <!-- LAYER 4: ACTION BUTTONS (Salin Kode, Buka di Kamus, Pakai Catat Beban) -->
        <div class="pt-2 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div class="text-[10px] text-slate-400 font-mono">
            ${item.matchReason ? `<span class="text-blue-500 font-semibold">⚡ ${item.matchReason}</span>` : 'Leaf Akun Standar SAP 2021'}
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <button onclick="copyAccountCode('${item.code}')" class="px-2.5 py-1.5 rounded-xl glass-panel hover:text-blue-500 font-semibold flex items-center gap-1 transition-all text-xs" title="Salin Nomor Akun COA">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"/></svg>
              <span>Salin Kode</span>
            </button>

            <button onclick="jumpToCoaDictionary('${item.code}')" class="px-2.5 py-1.5 rounded-xl glass-panel hover:text-blue-500 font-semibold flex items-center gap-1 transition-all text-xs" title="Lihat di Book Master COA">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"/></svg>
              <span>Buka di Book</span>
            </button>

            <button onclick="selectAccountForTransaction('${item.code}', '${cardId}')" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 shadow-sm transition-all text-xs active:scale-95">
              <span>Pakai Catat Beban &rarr;</span>
            </button>
          </div>
        </div>

      </div>
    `;
  }).join('');
}

/**
 * Update realtime pratinjau Text BPH pada card tertentu dengan Guardrail Anti-Mistake
 */
function updateCardBphPreview(cardId) {
  const spcInp = document.getElementById(`spc_${cardId}`);
  const actInp = document.getElementById(`act_${cardId}`);
  const descInp = document.getElementById(`desc_${cardId}`);
  const previewInp = document.getElementById(`preview_${cardId}`);
  const badgeEl = document.getElementById(`badge_${cardId}`);

  if (!spcInp || !actInp || !descInp || !previewInp) return;

  // Guardrail 1: SPC wajib alphanumeric 5 karakter kapital tanpa spasi/simbol
  let spc = spcInp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (spcInp.value !== spc) spcInp.value = spc;

  // Guardrail 2: Activity Code wajib alphanumeric 3 karakter kapital tanpa spasi/simbol
  let act = actInp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (actInp.value !== act) actInp.value = act;

  // Guardrail 3: Deskripsi tidak boleh diawali spasi, ubah underscore menjadi spasi
  let desc = descInp.value.replace(/_/g, ' ').trimStart();

  // Guardrail 4: Rakit dengan format ketat 'XXXXX-YYY Description' (tanpa spasi di sekitar '-')
  const assembledText = `${spc}-${act} ${desc}`.trimEnd();
  previewInp.value = assembledText;

  // Validasi format ketat 9 karakter awalan
  const isValid = spc.length === 5 && act.length === 3 && desc.trim().length > 0;
  if (badgeEl) {
    if (isValid) {
      badgeEl.innerHTML = `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>✓ 9-Char BPH Valid
        </span>
      `;
    } else {
      badgeEl.innerHTML = `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>⚠ Wajib 9-Char Prefix
        </span>
      `;
    }
  }
}

/**
 * 1-Click Salin Text BPH ke Clipboard
 */
function copyBphText(cardId) {
  const previewInp = document.getElementById(`preview_${cardId}`);
  if (!previewInp) return;

  const text = previewInp.value.trim();
  if (!text) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Text BPH "${text}" berhasil disalin!`, 'success');
    }).catch(() => {
      fallbackCopy(text);
      showToast(`Text BPH disalin ke clipboard!`, 'success');
    });
  } else {
    fallbackCopy(text);
    showToast(`Text BPH disalin ke clipboard!`, 'success');
  }
}

/**
 * Salin nomor akun COA
 */
function copyAccountCode(code) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      showToast(`Kode akun ${code} disalin ke clipboard!`, 'success');
    }).catch(() => {
      fallbackCopy(code);
    });
  } else {
    fallbackCopy(code);
  }
}

/**
 * Pilih tag pencarian cepat
 */
function selectQuickSearchTag(tag) {
  const input = document.getElementById('smartSearchInput');
  if (input) {
    input.value = tag;
    input.focus();
  }
  handleSmartSearch(tag);
}

/**
 * Lompat ke Book COA dan filter sesuai kode akun
 */
function jumpToCoaDictionary(code) {
  closeSearchModal();
  switchView('coa');
  const coaFilter = document.getElementById('coaFilterInput');
  if (coaFilter) {
    coaFilter.value = code;
    if (typeof filterCoaTree === 'function') filterCoaTree(code);
    if (typeof handleCoaSearchInput === 'function') handleCoaSearchInput(code);
  }
  showToast(`Membuka Book COA untuk akun ${code}`, 'info');
}

/**
 * Pakai akun dan Text BPH yang telah dirakit langsung ke modal catat transaksi
 */
function selectAccountForTransaction(code, cardId) {
  const previewInp = document.getElementById(`preview_${cardId}`);
  const bphText = previewInp ? previewInp.value.trim() : '';

  closeSearchModal();
  if (typeof openTransactionModal === 'function') {
    openTransactionModal();
  }

  // Set nomor akun COA di form transaksi
  const select = document.getElementById('fAkunCoa');
  if (select) {
    select.value = code;
    if (!select.value) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = code;
      opt.selected = true;
      select.appendChild(opt);
    }
  }

  // Otomatis isi Keterangan transaksi dengan Text BPH standar terakit
  const ketInput = document.getElementById('fKeterangan');
  if (ketInput && bphText) {
    ketInput.value = bphText;
  }

  const nominalInput = document.getElementById('fNominal');
  if (nominalInput) nominalInput.focus();

  showToast(`Akun ${code} & Text BPH siap dicatat!`, 'success');
}

// Fallback clipboard copy utility
function fallbackCopy(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.top = '-9999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    document.execCommand('copy');
  } catch (err) {
    console.error('Fallback copy error:', err);
  }
  document.body.removeChild(textArea);
}

// Expose functions to global window namespace
window.openSearchModal = openSearchModal;
window.closeSearchModal = closeSearchModal;
window.handleSmartSearch = handleSmartSearch;
window.selectQuickSearchTag = selectQuickSearchTag;
window.copyAccountCode = copyAccountCode;
window.jumpToCoaDictionary = jumpToCoaDictionary;
window.selectAccountForTransaction = selectAccountForTransaction;
window.setGlobalSubProfitCenter = setGlobalSubProfitCenter;
window.setCustomGlobalSpc = setCustomGlobalSpc;
window.getSavedSubProfitCenter = getSavedSubProfitCenter;
window.updateCardBphPreview = updateCardBphPreview;
window.copyBphText = copyBphText;
