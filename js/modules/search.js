/**
 * js/modules/search.js
 * ExpenseFlow v4 — Smart Spotlight Search & Generator Standar Text BPH 9-Karakter
 * Membaca 100% langsung dari:
 * - Master GL Reference (456+ pola BPH & 11-digit SAP GL Account)
 * - Referensi Kode Aktivitas (88+ kode YYY resmi TAB Budget)
 * Mendukung kontribusi kolaboratif langsung (Tambah Pola / Lengkapi Kode YYY dengan Nama & NPK).
 */

const STORAGE_KEY_SPC = 'EF_SUB_PROFIT_CENTER';
let currentGlobalSpc = localStorage.getItem(STORAGE_KEY_SPC) || 'V0001';

function escSearchHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openSearchModal(initialQuery = '') {
  const modal = document.getElementById('searchModal');
  const input = document.getElementById('smartSearchInput');
  const spcSelect = document.getElementById('globalSpcSelect');
  const spcCustom = document.getElementById('globalSpcCustom');

  if (!modal) return;
  modal.classList.remove('hidden');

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

function closeSearchModal() {
  const modal = document.getElementById('searchModal');
  if (modal) modal.classList.add('hidden');
}

function getSavedSubProfitCenter() {
  return currentGlobalSpc || 'V0001';
}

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

  const settingSelect = document.getElementById('settingDefaultSpc');
  if (settingSelect && settingSelect.value !== currentGlobalSpc) {
    settingSelect.value = currentGlobalSpc;
  }

  document.querySelectorAll('.card-spc-input').forEach(inp => {
    inp.value = currentGlobalSpc;
    const cardId = inp.dataset.cardId;
    if (cardId) updateCardBphPreview(cardId);
  });
}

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

let _leafAccountsCache = null;
let _leafAccountsSrcRef = null;
let _leafAccountsActLen = -1;
let _smartSearchDebounceTimer = null;

/**
 * Ambil seluruh pola dari Master GL Reference dalam bentuk terstruktur (Memoized per snapshot)
 */
function getAllLeafAccounts() {
  const flatList = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const actLen = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes.length : 0;

  if (_leafAccountsCache && _leafAccountsSrcRef === flatList && _leafAccountsActLen === actLen) {
    return _leafAccountsCache;
  }

  _leafAccountsSrcRef = flatList;
  _leafAccountsActLen = actLen;
  _leafAccountsCache = flatList.map(item => {
    const groupCode = (item.glAccount || '').slice(0, 3) || '720';
    const color = groupCode.startsWith('70') ? 'emerald' : groupCode.startsWith('71') ? 'indigo' : 'blue';
    const yyyMeaning = (item.kodeYYY && typeof getActivityCodeDescription === 'function')
      ? getActivityCodeDescription(item.kodeYYY)
      : '';

    return {
      idPola: item.idPola || '',
      code: item.glAccount || '',
      name: item.namaGLAccount || item.aktivitasInti || '',
      aktivitasInti: item.aktivitasInti || item.namaGLAccount || '',
      groupCode,
      kategoriBab: item.kategoriBab || `BAB ${groupCode}`,
      kodeYYY: item.kodeYYY || '',
      yyyMeaning,
      statusKode: item.statusKode || (item.kodeYYY ? 'LENGKAP' : 'PERLU_KODE_YYY'),
      detail: item.konteksPilihan || '',
      templateBPH: item.templateBPH || '',
      example: item.contohBPHRiil || '',
      tax: item.catatanAuditPajak || 'Bukan Obyek PPh',
      skorPopularitas: item.skorPopularitas || 0,
      color
    };
  });
  return _leafAccountsCache;
}

/**
 * Debounced input wrapper agar ketikan cepat di Android tetap 60fps
 */
function handleSmartSearch(rawQuery) {
  const val = String(rawQuery || '');
  if (!val.trim()) {
    clearTimeout(_smartSearchDebounceTimer);
    runSmartSearchNow('');
    return;
  }
  clearTimeout(_smartSearchDebounceTimer);
  _smartSearchDebounceTimer = setTimeout(() => runSmartSearchNow(val), 90);
}

/**
 * Mesin Pencarian Cerdas Master GL Reference + Referensi Kode Aktivitas
 */
function runSmartSearchNow(rawQuery) {
  const container = document.getElementById('smartSearchResultsContainer');
  const statsEl = document.getElementById('searchResultStats');
  if (!container) return;

  const query = (rawQuery || '').trim().toLowerCase();
  const queryDigits = query.replace(/[^0-9]/g, '');
  const allPatterns = getAllLeafAccounts();
  const keywords = window.intentKeywords || [];

  // Tampilan Kosong (Pencarian Populer Cabang)
  if (!query) {
    if (statsEl) statsEl.textContent = `Tersedia ${allPatterns.length} pola BPH & ${(window.appState.activityCodes || []).length} kode YYY. Pilih topik atau ketik kata kunci:`;
    const popularTags = [
      { q: 'makan lembur', icon: 'utensils', label: 'Makan Lembur (CAF)' },
      { q: 'air mineral', icon: 'droplets', label: 'Air Mineral / Galon' },
      { q: 'cleaning service', icon: 'sparkles', label: 'Cleaning Service (CSE)' },
      { q: 'cuci wearpack', icon: 'shirt', label: 'Cuci Wearpack (CUC)' },
      { q: 'solar genset', icon: 'fuel', label: 'Solar Genset (GNS)' },
      { q: 'listrik pln', icon: 'zap', label: 'Listrik PLN (PLN)' },
      { q: 'kirim unit', icon: 'truck', label: 'Kirim Unit (SHP)' },
      { q: 'atk', icon: 'file-text', label: 'ATK Kantor (ATK)' },
      { q: 'pameran', icon: 'megaphone', label: 'Pameran / Movex (EXH)' },
      { q: 'iklan', icon: 'radio', label: 'Iklan & Promosi (ADV)' },
      { q: 'meeting', icon: 'users', label: 'Meeting & Akomodasi (MET)' },
      { q: 'servis ac', icon: 'wind', label: 'Servis & Perbaikan (RPR)' }
    ];

    container.innerHTML = `
      <div class="space-y-4 py-2 pb-8">
        <div class="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs shadow-sm">
          <div class="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <div class="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400">
              <i data-lucide="sparkles" class="w-4 h-4 flex-shrink-0"></i>
              <span class="text-xs uppercase tracking-wide">Kamus Master GL Reference & Generator Text BPH</span>
            </div>
            <button onclick="closeSearchModal(); openContributeModal('ADD_PATTERN');" class="px-2.5 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-600 dark:text-blue-300 font-semibold text-[11px] inline-flex items-center gap-1 transition-colors">
              <i data-lucide="plus" class="w-3 h-3"></i>
              <span>Tambah Pola Baru</span>
            </button>
          </div>
          <p class="text-slate-600 dark:text-slate-300 leading-relaxed">
            Ketik aktivitas operasional, nomor GL Account, atau kode 3-huruf YYY (contoh: <em>"makan lembur"</em>, <em>"solar genset"</em>, <em>"cuci wearpack"</em>, <em>"SHP"</em>, <em>"72206000000"</em>).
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
            ${popularTags.map(t => `
              <button onclick="selectQuickSearchTag('${t.q}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-panel hover:bg-blue-600 hover:text-white transition-all text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 shadow-sm group">
                <i data-lucide="${t.icon}" class="w-3.5 h-3.5 text-blue-500 group-hover:text-white transition-colors"></i>
                <span>${t.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  const queryTokens = query.split(/\s+/).filter(Boolean);

  // Cari kecocokan intent global terlebih dahulu untuk boost kode YYY / GL Account yang relevan
  const matchedIntents = keywords.filter(k =>
    Array.isArray(k.trigger) && k.trigger.some(t => query.includes(t) || t.includes(query))
  );

  // Scoring Engine terhadap seluruh baris Master GL Reference
  const scored = allPatterns.map(acc => {
    let score = 0;
    let matchReason = '';
    let contextTip = '';

    const aktLower = acc.aktivitasInti.toLowerCase();
    const namaLower = acc.name.toLowerCase();
    const yyyLower = acc.kodeYYY.toLowerCase();
    const yyyDescLower = acc.yyyMeaning.toLowerCase();
    const detailLower = acc.detail.toLowerCase();
    const exampleLower = acc.example.toLowerCase();
    const katLower = acc.kategoriBab.toLowerCase();

    // 1. Exact ID_Pola atau GL_Account atau Kode_YYY
    if (acc.idPola.toLowerCase() === query) {
      score += 140;
      matchReason = 'ID Pola Persis';
    }
    if (yyyLower && yyyLower === query) {
      score += 130;
      matchReason = `Kode Aktivitas ${acc.kodeYYY}`;
    }
    if (queryDigits.length >= 4 && acc.code.includes(queryDigits)) {
      score += 120;
      matchReason = 'Nomor GL Account SAP';
    }

    // 2. Kecocokan langsung pada Aktivitas_Inti
    if (aktLower === query) {
      score += 110;
      matchReason = matchReason || 'Aktivitas Inti Persis';
    } else if (aktLower.includes(query)) {
      score += 80;
      matchReason = matchReason || 'Aktivitas Inti Master GL';
    } else if (queryTokens.length > 1 && queryTokens.every(tok => tok.length >= 2 && (aktLower.includes(tok) || namaLower.includes(tok) || detailLower.includes(tok)))) {
      score += 70;
      matchReason = matchReason || 'Semua Kata Kunci Cocok';
    } else if (queryTokens.some(tok => tok.length > 2 && aktLower.includes(tok))) {
      score += 38;
      matchReason = matchReason || 'Kata Kunci Aktivitas';
    }

    // 3. Kecocokan Intent Bahasa Alami
    matchedIntents.forEach(intent => {
      const glMatch = intent.coa && acc.code === intent.coa;
      const yyyMatch = intent.activityCode && acc.kodeYYY === intent.activityCode;
      if (glMatch && yyyMatch) {
        score += 75;
        matchReason = matchReason || 'Smart Intent Matcher';
        if (intent.contextTip) contextTip = intent.contextTip;
      } else if (glMatch || yyyMatch) {
        score += 45;
        matchReason = matchReason || 'Smart Intent Matcher';
        if (intent.contextTip) contextTip = intent.contextTip;
      }
    });

    // 4. Nama GL, Arti Kode YYY, Konteks Pilihan, Contoh BPH Riil, Kategori BAB
    if (namaLower.includes(query)) {
      score += 50;
      matchReason = matchReason || 'Nama GL Account';
    }
    if (yyyDescLower && yyyDescLower.includes(query)) {
      score += 48;
      matchReason = matchReason || `Referensi Kode ${acc.kodeYYY}`;
    }
    if (detailLower.includes(query)) {
      score += 34;
      matchReason = matchReason || 'Konteks Pilihan';
    }
    if (exampleLower.includes(query)) {
      score += 30;
      matchReason = matchReason || 'Contoh BPH Riil';
    }
    if (katLower.includes(query)) {
      score += 22;
      matchReason = matchReason || 'Kategori BAB';
    }

    // Bonus popularitas riil SAP (ringan, agar pola terpopuler di atas saat skor sama)
    if (score > 0 && acc.skorPopularitas > 0) {
      score += Math.min(18, Math.log10(acc.skorPopularitas + 1) * 7);
    }

    return { ...acc, score, matchReason, contextTip };
  }).filter(item => item.score > 0);

  scored.sort((a, b) => b.score - a.score);
  const topResults = scored.slice(0, 35);

  if (statsEl) {
    statsEl.textContent = scored.length > topResults.length
      ? `Menampilkan ${topResults.length} teratas dari ${scored.length} pola relevan untuk "${rawQuery}":`
      : `Ditemukan ${scored.length} pola relevan untuk "${rawQuery}":`;
  }

  // Empty State dengan 1-Klik Tambah Pola Baru (Nama + NPK)
  if (topResults.length === 0) {
    const safeQ = escSearchHtml(rawQuery).replace(/'/g, "\\'");
    container.innerHTML = `
      <div class="p-8 text-center glass-panel rounded-3xl space-y-3.5 border border-slate-200/60 dark:border-white/10">
        <div class="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
          <i data-lucide="search-x" class="w-6 h-6"></i>
        </div>
        <h4 class="font-bold text-sm text-slate-800 dark:text-slate-100">Pola BPH / Akun Belum Tersedia</h4>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
          Tidak ditemukan pola untuk <em>"${escSearchHtml(rawQuery)}"</em> di Master GL Reference. Anda dapat langsung menambahkannya dengan menyertakan Nama & NPK.
        </p>
        <div class="pt-2 flex justify-center gap-2 flex-wrap">
          <button onclick="closeSearchModal(); openContributeModal('ADD_PATTERN', { aktivitasInti: '${safeQ}' });" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md transition-all inline-flex items-center gap-1.5">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>Tambah Pola BPH Baru</span>
          </button>
          <button onclick="closeSearchModal(); switchView('coa');" class="px-4 py-2 rounded-xl glass-panel hover:text-blue-500 font-semibold text-xs transition-all inline-flex items-center gap-1.5">
            <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
            <span>Jelajahi Book</span>
          </button>
        </div>
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  const activeSpc = getSavedSubProfitCenter();

  container.innerHTML = topResults.map((item, idx) => {
    const cardId = `c_${idx}`;
    const activityCode = item.kodeYYY || '';
    const hasValidYyy = activityCode.length === 3;
    const initialDesc = item.aktivitasInti || item.name;
    const initialBphText = hasValidYyy
      ? `${activeSpc}-${activityCode} ${initialDesc}`
      : `${activeSpc}- ${initialDesc}`;

    const isTaxSubject = item.tax && item.tax.toLowerCase().includes('obyek pph') && !item.tax.toLowerCase().includes('bukan');
    const taxBadgeCls = isTaxSubject
      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-bold'
      : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium';

    const glPillCls = item.color === 'indigo'
      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30'
      : item.color === 'emerald'
        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
        : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30';

    const safeCode = escSearchHtml(item.code).replace(/'/g, "\\'");
    const safeId = escSearchHtml(item.idPola).replace(/'/g, "\\'");
    const safeName = escSearchHtml(item.aktivitasInti || item.name).replace(/'/g, "\\'");
    const isFav = typeof isFavoriteAccount === 'function' && isFavoriteAccount(item.code);

    return `
      <div class="p-4 sm:p-5 rounded-3xl glass-panel space-y-3.5 border border-slate-200/60 dark:border-white/10 hover:border-blue-500/40 transition-all shadow-md">
        <!-- LAYER 1: IDENTITAS GL & POLA -->
        <div class="flex items-start justify-between flex-wrap gap-2 pb-2 border-b border-slate-200/50 dark:border-white/5">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-xl font-mono font-bold text-sm sm:text-base ${glPillCls}">${escSearchHtml(item.code)}</span>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded-md font-bold bg-slate-500/10 text-slate-500 dark:text-slate-300 border border-slate-500/20">${escSearchHtml(item.idPola)}</span>
              ${hasValidYyy
                ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">YYY: ${escSearchHtml(activityCode)}</span>`
                : `<button type="button" onclick="closeSearchModal(); openEditPatternModal('${safeId}')" class="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25">+ Perlu Kode YYY</button>`}
            </div>
            <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug pt-0.5">${escSearchHtml(item.aktivitasInti)}</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              ${escSearchHtml(item.kategoriBab)} &rsaquo; <span class="font-semibold text-slate-700 dark:text-slate-200">${escSearchHtml(item.name)}</span>
              ${item.yyyMeaning ? ` &bull; ${escSearchHtml(item.yyyMeaning)}` : ''}
            </p>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap self-start">
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-lg ${taxBadgeCls}">${escSearchHtml(item.tax)}</span>
            ${item.skorPopularitas > 0 ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold">${item.skorPopularitas}x SAP</span>` : ''}
          </div>
        </div>

        <!-- LAYER 2: GENERATOR STANDAR TEXT BPH (XXXXX-YYY KETERANGAN) -->
        <div class="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-blue-500/5 via-indigo-500/5 to-transparent border border-blue-500/20 space-y-2.5">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[11px] font-mono">
              <i data-lucide="file-badge-2" class="w-3.5 h-3.5"></i>
              <span>GENERATOR TEXT BPH (9-CHAR WAJIB):</span>
            </div>
            <div id="badge_${cardId}">
              ${hasValidYyy
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 9-Char BPH Valid</span>`
                : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Isi Kode YYY 3 Huruf</span>`}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <div class="sm:col-span-3">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">SUB PROFIT CENTER:</label>
              <input id="spc_${cardId}" type="text" maxlength="5" value="${escSearchHtml(activeSpc)}" data-card-id="${cardId}" oninput="updateCardBphPreview('${cardId}')" class="card-spc-input w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-1.5 rounded-xl focus:outline-none">
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">KODE YYY:</label>
              <input id="act_${cardId}" type="text" maxlength="3" value="${escSearchHtml(activityCode)}" list="contribYyyDatalist" oninput="updateCardBphPreview('${cardId}')" class="w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-1.5 rounded-xl focus:outline-none text-blue-600 dark:text-blue-400" placeholder="YYY">
            </div>
            <div class="sm:col-span-7">
              <label class="block text-[9px] font-mono text-slate-400 uppercase font-bold mb-0.5">KETERANGAN TRANSAKSI:</label>
              <input id="desc_${cardId}" type="text" value="${escSearchHtml(initialDesc)}" oninput="updateCardBphPreview('${cardId}')" class="w-full glass-input text-xs px-2.5 py-1.5 rounded-xl focus:outline-none">
            </div>
          </div>

          <div class="flex items-center gap-2 pt-1">
            <input id="preview_${cardId}" type="text" readonly value="${escSearchHtml(initialBphText)}" class="flex-1 font-mono text-xs font-bold py-2 px-3 rounded-xl bg-white/80 dark:bg-black/40 border border-blue-500/30 text-blue-700 dark:text-blue-300 select-all focus:outline-none">
            <button onclick="copyBphText('${cardId}', '${safeCode}', '${safeId}', '${safeName}')" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-blue-500/25 transition-all flex-shrink-0 active:scale-95">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>Salin BPH</span>
            </button>
          </div>
        </div>

        <!-- LAYER 3: KONTEKS PILIHAN & CONTOH RIIL -->
        <div class="space-y-2 text-xs text-slate-700 dark:text-slate-300">
          ${item.detail ? `
            <div class="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 space-y-1">
              <div class="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[11px]">
                <i data-lucide="info" class="w-3.5 h-3.5"></i>
                <span>Konteks Pilihan & Cakupan:</span>
              </div>
              <p class="leading-relaxed text-[11px] sm:text-xs">${escSearchHtml(item.detail)}</p>
            </div>
          ` : ''}

          ${item.example ? `
            <div class="px-3 py-2 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <span class="font-bold text-slate-700 dark:text-slate-200 font-sans shrink-0">Contoh Riil SAP:</span>
              <span class="truncate">"${escSearchHtml(item.example)}"</span>
            </div>
          ` : ''}

          ${item.contextTip ? `
            <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <i data-lucide="alert-triangle" class="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5"></i>
              <p class="leading-relaxed">${escSearchHtml(item.contextTip)}</p>
            </div>
          ` : ''}
        </div>

        <!-- LAYER 4: ACTION BUTTONS -->
        <div class="pt-2 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div class="text-[10px] text-slate-400 font-mono">
            <span class="text-blue-500 font-semibold">${escSearchHtml(item.matchReason || 'Master GL Reference')}</span>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button onclick="toggleSearchCardFavorite('${safeCode}', '${safeName}', '${item.groupCode}', '${escSearchHtml(activityCode)}', '${safeId}', this)" class="px-2.5 py-1.5 rounded-xl glass-panel hover:text-amber-500 font-semibold flex items-center gap-1 transition-all text-xs ${isFav ? 'text-amber-500 border-amber-500/30 bg-amber-500/10' : ''}">
              <i data-lucide="star" class="w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}"></i>
              <span>Favorit</span>
            </button>

            <button onclick="copyAccountCode('${safeCode}')" class="px-2.5 py-1.5 rounded-xl glass-panel hover:text-blue-500 font-semibold flex items-center gap-1 transition-all text-xs">
              <i data-lucide="hash" class="w-3.5 h-3.5"></i>
              <span>Salin GL</span>
            </button>

            <button onclick="closeSearchModal(); openEditPatternModal('${safeId}')" class="px-2.5 py-1.5 rounded-xl glass-panel hover:text-amber-500 font-semibold flex items-center gap-1 transition-all text-xs">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              <span>${hasValidYyy ? 'Edit' : 'Isi YYY'}</span>
            </button>

            <button onclick="selectAccountForTransaction('${safeCode}', '${cardId}', '${safeId}')" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 shadow-sm transition-all text-xs active:scale-95">
              <i data-lucide="notebook-pen" class="w-3.5 h-3.5"></i>
              <span>Notes</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (typeof populateContribDatalists === 'function') populateContribDatalists();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function updateCardBphPreview(cardId) {
  const spcInp = document.getElementById(`spc_${cardId}`);
  const actInp = document.getElementById(`act_${cardId}`);
  const descInp = document.getElementById(`desc_${cardId}`);
  const previewInp = document.getElementById(`preview_${cardId}`);
  const badgeEl = document.getElementById(`badge_${cardId}`);
  if (!spcInp || !actInp || !descInp || !previewInp) return;

  const spc = spcInp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (spcInp.value !== spc) spcInp.value = spc;

  const act = actInp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (actInp.value !== act) actInp.value = act;

  const desc = descInp.value.replace(/_/g, ' ').trimStart();
  previewInp.value = `${spc}-${act} ${desc}`.trimEnd();

  const isValid = spc.length === 5 && act.length === 3 && desc.trim().length > 0;
  if (badgeEl) {
    badgeEl.innerHTML = isValid
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 9-Char BPH Valid</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Wajib 5+3 Char</span>`;
  }
}

function copyBphText(cardId, glCode = '', idPola = '', name = '') {
  const previewInp = document.getElementById(`preview_${cardId}`);
  if (!previewInp) return;
  const text = previewInp.value.trim();
  if (!text) return;

  if (glCode && typeof recordRecentAccount === 'function') {
    recordRecentAccount({ code: glCode, idPola, name: name || glCode, groupCode: glCode.slice(0, 3) });
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Text BPH "${text}" berhasil disalin!`, 'success');
    }).catch(() => {
      fallbackCopy(text);
      showToast('Text BPH disalin ke clipboard!', 'success');
    });
  } else {
    fallbackCopy(text);
    showToast('Text BPH disalin ke clipboard!', 'success');
  }
}

function copyAccountCode(code) {
  if (typeof recordRecentAccount === 'function' && typeof findCoaAccountByCode === 'function') {
    const resolved = findCoaAccountByCode(code);
    if (resolved) recordRecentAccount({ code: resolved.code, idPola: resolved.idPola, name: resolved.aktivitasInti || resolved.name, groupCode: resolved.groupCode });
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      showToast(`GL Account ${code} disalin ke clipboard!`, 'success');
    }).catch(() => fallbackCopy(code));
  } else {
    fallbackCopy(code);
  }
}

function selectQuickSearchTag(tag) {
  const input = document.getElementById('smartSearchInput');
  if (input) {
    input.value = tag;
    input.focus();
  }
  handleSmartSearch(tag);
}

function jumpToCoaDictionary(code) {
  closeSearchModal();
  switchView('coa');
  const coaFilter = document.getElementById('coaFilterInput');
  if (coaFilter) {
    coaFilter.value = code;
    if (typeof handleCoaSearchInput === 'function') handleCoaSearchInput(code);
  }
  showToast(`Membuka Book untuk GL ${code}`, 'info');
}

function toggleSearchCardFavorite(code, name, groupCode, activityCode, idPola, btnEl) {
  if (typeof toggleFavoriteAccount !== 'function') return;
  const nowFav = toggleFavoriteAccount(code, { idPola, name, groupCode, activityCode });
  if (btnEl) {
    btnEl.className = nowFav
      ? 'px-2.5 py-1.5 rounded-xl glass-panel hover:text-amber-500 font-semibold flex items-center gap-1 transition-all text-xs text-amber-500 border-amber-500/30 bg-amber-500/10'
      : 'px-2.5 py-1.5 rounded-xl glass-panel hover:text-amber-500 font-semibold flex items-center gap-1 transition-all text-xs';
    btnEl.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${nowFav ? 'fill-amber-400 text-amber-400' : ''}"></i><span>Favorit</span>`;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
  }
}

function selectAccountForTransaction(code, cardId, idPola = '') {
  const previewInp = document.getElementById(`preview_${cardId}`);
  const bphText = previewInp ? previewInp.value.trim() : '';
  const resolved = (typeof findCoaAccountByCode === 'function') ? findCoaAccountByCode(idPola || code) : null;

  if (typeof recordRecentAccount === 'function') {
    recordRecentAccount({
      code,
      idPola,
      name: resolved?.aktivitasInti || resolved?.name || code,
      groupCode: resolved?.groupCode || code.slice(0, 3)
    });
  }

  closeSearchModal();
  if (typeof openNoteModal === 'function') {
    openNoteModal(null, {
      title: `Referensi ${code}${resolved?.aktivitasInti ? ' — ' + resolved.aktivitasInti : ''}`,
      content: bphText ? `Format Teks BPH:\n${bphText}\n\nCatatan pekerjaan:` : '',
      tag: 'BPH & COA',
      coaCode: code
    });
  }
}

function fallbackCopy(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.top = '-9999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try { document.execCommand('copy'); } catch (err) {}
  document.body.removeChild(textArea);
}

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
window.toggleSearchCardFavorite = toggleSearchCardFavorite;
window.getAllLeafAccounts = getAllLeafAccounts;
