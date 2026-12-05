/**
 * js/modules/reference.js
 * ExpenseFlow v4 — Modal Detail Referensi GL Account & Teks BPH, Favorit & Riwayat
 * Terhubung 100% ke Master GL Reference (12 kolom) + Referensi Kode Aktivitas (Kode YYY).
 */

const QUICK_REFERENCE_ITEMS = [
  {
    key: 'galon',
    label: 'Air Galon',
    subtitle: '70102000000 · CAF',
    icon: 'droplets',
    accent: 'sky',
    coa: '70102000000',
    activityCode: 'CAF',
    defaultDesc: 'AIR MINERAL GALON KARYAWAN CABANG',
    contextTip: 'Air galon ruang kerja staf masuk ke 70102000000 (CAF). Jika khusus tamu/customer lounge showroom, gunakan 71112000000 (SWD).',
    alternateCode: '71112000000',
    alternateLabel: 'Lihat 71112000000 (SWD)'
  },
  {
    key: 'listrik',
    label: 'Token PLN',
    subtitle: '72001000000 · PLN',
    icon: 'zap',
    accent: 'amber',
    coa: '72001000000',
    activityCode: 'PLN',
    defaultDesc: 'BIAYA LISTRIK PLN SHOWROOM CABANG'
  },
  {
    key: 'ac',
    label: 'Cuci AC',
    subtitle: '71200000000 · RPR',
    icon: 'wind',
    accent: 'cyan',
    coa: '71200000000',
    activityCode: 'RPR',
    defaultDesc: 'JASA SERVIS & CUCI AC SHOWROOM',
    contextTip: 'Jasa cuci/perbaikan AC termasuk Obyek PPh Pasal 23. Gunakan RPR untuk perbaikan/servis atau MNB untuk pemeliharaan gedung rutin.'
  },
  {
    key: 'bbm',
    label: 'BBM Sales',
    subtitle: '71300000000 · FUL',
    icon: 'fuel',
    accent: 'indigo',
    coa: '71300000000',
    activityCode: 'FUL',
    defaultDesc: 'BBM KENDARAAN OPERASIONAL SALES',
    contextTip: 'BBM kendaraan operasional dinas masuk 71300000000 (FUL). Untuk solar genset gunakan kode GNS; untuk PDI unit baru gunakan PDI.',
    alternateCode: '73400000000',
    alternateLabel: 'Lihat 73400000000 (PDI)'
  },
  {
    key: 'lembur',
    label: 'Lembur',
    subtitle: '70102000000 · CAF',
    icon: 'clock',
    accent: 'emerald',
    coa: '70102000000',
    activityCode: 'CAF',
    defaultDesc: 'MAKAN LEMBUR KARYAWAN CABANG',
    contextTip: 'Konsumsi makan lembur masuk 70102000000 (CAF). Untuk kompensasi upah lembur tunai gunakan kode LEM.'
  },
  {
    key: 'atk',
    label: 'ATK & SPK',
    subtitle: '72206000000 · ATK',
    icon: 'file-text',
    accent: 'blue',
    coa: '72206000000',
    activityCode: 'ATK',
    defaultDesc: 'ALAT TULIS KANTOR & FORM SPK CABANG'
  }
];

const QUICK_REF_ICON_OPTIONS = [
  { value: 'droplets', label: 'Air / Galon' },
  { value: 'zap', label: 'Listrik / PLN' },
  { value: 'wind', label: 'AC / Servis' },
  { value: 'fuel', label: 'BBM / Solar' },
  { value: 'clock', label: 'Lembur' },
  { value: 'file-text', label: 'ATK / Dokumen' },
  { value: 'wifi', label: 'Internet / Telkom' },
  { value: 'wrench', label: 'Maintenance' },
  { value: 'car', label: 'Kendaraan / Tol' },
  { value: 'sparkles', label: 'Cleaning / Umum' },
  { value: 'megaphone', label: 'Promosi / Iklan' },
  { value: 'coffee', label: 'Konsumsi / Tamu' },
  { value: 'bookmark', label: 'Referensi Khusus' }
];

const QUICK_REF_ACCENT_OPTIONS = [
  { value: 'sky', label: 'Sky Blue' },
  { value: 'amber', label: 'Amber' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'blue', label: 'Electric Blue' },
  { value: 'violet', label: 'Violet' },
  { value: 'rose', label: 'Rose' }
];

let quickRefEditorDraft = [];

function getQuickReferenceItems() {
  if (Array.isArray(window.appState.quickRefs) && window.appState.quickRefs.length > 0) {
    return window.appState.quickRefs;
  }
  const saved = (typeof StorageManager !== 'undefined' && StorageManager.loadQuickRefs)
    ? StorageManager.loadQuickRefs()
    : null;
  if (Array.isArray(saved) && saved.length > 0) {
    window.appState.quickRefs = saved;
    return saved;
  }
  return QUICK_REFERENCE_ITEMS.map(item => ({ ...item }));
}

function escapeRefHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Cari pola / akun dari live Master GL Reference berdasarkan ID_Pola (BPH-0001)
 * atau GL_Account (70102000000, mendukung input titik lama 701.02.00.000)
 */
function findCoaAccountByCode(codeOrId) {
  const target = String(codeOrId || '').trim();
  if (!target) return null;

  const list = (typeof getActiveCoaFlatList === 'function') ? getActiveCoaFlatList() : [];
  const targetUpper = target.toUpperCase();
  const digitsOnly = target.replace(/[^0-9]/g, '');

  // 1. Cari exact ID_Pola (cth: BPH-0002)
  let matched = list.find(r => String(r.idPola || '').toUpperCase() === targetUpper);

  // 2. Cari exact GL_Account (11 digit) atau prefix digit jika dari format titik lama
  if (!matched && digitsOnly.length >= 5) {
    matched = list.find(r => r.glAccount === digitsOnly)
      || list.find(r => r.glAccount.startsWith(digitsOnly) || digitsOnly.startsWith(r.glAccount));
  }

  if (matched) {
    const relatedPatterns = list.filter(r => r.glAccount === matched.glAccount).slice(0, 8);
    return {
      idPola: matched.idPola,
      code: matched.glAccount,
      name: matched.namaGLAccount || matched.aktivitasInti,
      aktivitasInti: matched.aktivitasInti || matched.namaGLAccount,
      groupCode: matched.glAccount.slice(0, 3) || '720',
      kategoriBab: matched.kategoriBab || `BAB ${matched.glAccount.slice(0, 3)}`,
      kodeYYY: matched.kodeYYY || '',
      statusKode: matched.statusKode || (matched.kodeYYY ? 'LENGKAP' : 'PERLU_KODE_YYY'),
      detail: matched.konteksPilihan || '',
      templateBPH: matched.templateBPH || '',
      example: matched.contohBPHRiil || '',
      tax: matched.catatanAuditPajak || 'Bukan Obyek PPh',
      skorPopularitas: matched.skorPopularitas || 0,
      relatedPatterns,
      fromLiveMaster: true
    };
  }

  // Fallback jika sheet masih loading
  const intent = (window.intentKeywords || []).find(k =>
    k.coa === digitsOnly || (digitsOnly && k.coa.startsWith(digitsOnly))
  );
  const glCode = digitsOnly || target;
  return {
    idPola: '',
    code: glCode,
    name: intent ? intent.defaultDesc : `GL Account ${glCode}`,
    aktivitasInti: intent ? intent.defaultDesc : glCode,
    groupCode: glCode.slice(0, 3) || '720',
    kategoriBab: `BAB ${glCode.slice(0, 3) || '720'}`,
    kodeYYY: intent?.activityCode || '',
    statusKode: intent?.activityCode ? 'LENGKAP' : 'PERLU_KODE_YYY',
    detail: '',
    templateBPH: '',
    example: intent ? intent.defaultDesc : '',
    tax: '-',
    skorPopularitas: 0,
    relatedPatterns: [],
    fromLiveMaster: false
  };
}

function isFavoriteAccount(code) {
  const target = String(code || '').trim();
  return (window.appState.favorites || []).some(f => f.code === target || f.idPola === target);
}

function toggleFavoriteAccount(code, meta = {}) {
  const target = String(code || '').trim();
  if (!target) return false;

  const current = Array.isArray(window.appState.favorites) ? [...window.appState.favorites] : [];
  const existsIdx = current.findIndex(f => f.code === target);

  let isNowFavorite = false;
  if (existsIdx !== -1) {
    current.splice(existsIdx, 1);
    isNowFavorite = false;
    showToast(`GL ${target} dihapus dari Favorit.`, 'info');
  } else {
    const resolved = findCoaAccountByCode(meta.idPola || target);
    const actCode = meta.activityCode || resolved?.kodeYYY || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(target) : 'OPX');
    current.unshift({
      code: resolved?.code || target,
      idPola: meta.idPola || resolved?.idPola || '',
      name: meta.name || resolved?.aktivitasInti || resolved?.name || target,
      groupCode: meta.groupCode || resolved?.groupCode || target.slice(0, 3),
      activityCode: actCode,
      savedAt: new Date().toISOString()
    });
    isNowFavorite = true;
    showToast(`GL ${resolved?.code || target} disimpan ke Favorit Workspace.`, 'success');
  }

  window.appState.favorites = current;
  StorageManager.saveFavorites(current);
  syncReferenceFavButton(target);
  if (typeof renderMyWorkspace === 'function') renderMyWorkspace();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
  return isNowFavorite;
}

function recordRecentAccount(accountObj) {
  if (!accountObj || !accountObj.code) return;
  const target = String(accountObj.code).trim();
  const current = (window.appState.recentAccounts || []).filter(r => r.code !== target);

  current.unshift({
    code: target,
    idPola: accountObj.idPola || '',
    name: accountObj.name || target,
    groupCode: accountObj.groupCode || target.slice(0, 3),
    activityCode: accountObj.activityCode || '',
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
  btn.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}"></i><span class="hidden sm:inline">${fav ? 'Tersimpan' : 'Favorit'}</span>`;
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function openQuickReference(key) {
  const items = getQuickReferenceItems();
  const item = items.find(q => q.key === key) || QUICK_REFERENCE_ITEMS.find(q => q.key === key);
  if (!item) return;
  openAccountReferenceModal(item.coa, {
    activityCode: item.activityCode,
    defaultDesc: item.defaultDesc,
    contextTip: item.contextTip,
    alternateCode: item.alternateCode,
    alternateLabel: item.alternateLabel
  });
}

function copyQuickRefAccount(code, btnEl, event) {
  if (event) event.stopPropagation();
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return;

  const showFeedback = () => {
    showToast(`Nomor akun ${cleanCode} berhasil disalin!`, 'success');
    if (btnEl) {
      btnEl.dataset.copied = '1';
      btnEl.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5 text-emerald-500"></i>';
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      setTimeout(() => {
        if (btnEl && btnEl.dataset.copied === '1') {
          btnEl.dataset.copied = '0';
          btnEl.innerHTML = '<i data-lucide="copy" class="w-3.5 h-3.5"></i>';
          if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
        }
      }, 1500);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cleanCode).then(showFeedback).catch(() => {
      if (typeof fallbackCopy === 'function') fallbackCopy(cleanCode);
      showFeedback();
    });
  } else {
    if (typeof fallbackCopy === 'function') fallbackCopy(cleanCode);
    showFeedback();
  }
}

function openQuickRefEditorModal() {
  const modal = document.getElementById('quickRefEditorModal');
  if (!modal) return;
  quickRefEditorDraft = getQuickReferenceItems().map(item => ({ ...item }));
  if (typeof populateContribDatalists === 'function') populateContribDatalists();
  renderQuickRefEditorList();
  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function closeQuickRefEditorModal() {
  const modal = document.getElementById('quickRefEditorModal');
  if (modal) modal.classList.add('hidden');
}

function updateQuickRefDraftField(idx, field, val) {
  if (!quickRefEditorDraft[idx]) return;
  if (field === 'coa') {
    const clean = String(val || '').replace(/[^0-9]/g, '').slice(0, 15);
    quickRefEditorDraft[idx].coa = clean;
    // Auto-fill activityCode & defaultDesc from Master GL Reference if matched
    if (clean.length >= 8) {
      const matched = findCoaAccountByCode(clean);
      if (matched && matched.fromLiveMaster) {
        if (matched.kodeYYY) quickRefEditorDraft[idx].activityCode = matched.kodeYYY;
        if (!quickRefEditorDraft[idx].defaultDesc) {
          quickRefEditorDraft[idx].defaultDesc = matched.aktivitasInti || matched.name;
        }
        renderQuickRefEditorList();
      }
    }
  } else if (field === 'activityCode') {
    quickRefEditorDraft[idx].activityCode = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  } else {
    quickRefEditorDraft[idx][field] = String(val || '');
  }
}

function addQuickRefSlot() {
  if (quickRefEditorDraft.length >= 8) {
    showToast('Maksimal 8 kartu Akses Cepat agar dashboard tetap ringkas.', 'info');
    return;
  }
  quickRefEditorDraft.push({
    key: `custom-${Date.now()}`,
    label: '',
    icon: 'bookmark',
    accent: 'blue',
    coa: '',
    activityCode: '',
    defaultDesc: ''
  });
  renderQuickRefEditorList();
}

function removeQuickRefSlot(idx) {
  if (quickRefEditorDraft.length <= 1) {
    showToast('Minimal harus ada 1 kartu Akses Cepat.', 'info');
    return;
  }
  quickRefEditorDraft.splice(idx, 1);
  renderQuickRefEditorList();
}

function moveQuickRefSlot(idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= quickRefEditorDraft.length) return;
  const temp = quickRefEditorDraft[idx];
  quickRefEditorDraft[idx] = quickRefEditorDraft[target];
  quickRefEditorDraft[target] = temp;
  renderQuickRefEditorList();
}

function renderQuickRefEditorList() {
  const listEl = document.getElementById('quickRefEditorList');
  if (!listEl) return;

  listEl.innerHTML = quickRefEditorDraft.map((item, idx) => `
    <div class="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Slot #${idx + 1}</span>
        <div class="flex items-center gap-1">
          <button type="button" onclick="moveQuickRefSlot(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="p-1 rounded-lg glass-panel text-slate-500 hover:text-blue-500 disabled:opacity-30" title="Pindah ke atas">
            <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" onclick="moveQuickRefSlot(${idx}, 1)" ${idx === quickRefEditorDraft.length - 1 ? 'disabled' : ''} class="p-1 rounded-lg glass-panel text-slate-500 hover:text-blue-500 disabled:opacity-30" title="Pindah ke bawah">
            <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" onclick="removeQuickRefSlot(${idx})" class="p-1 rounded-lg glass-panel text-slate-400 hover:text-rose-500" title="Hapus slot">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div class="sm:col-span-4">
          <label class="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">Label Kartu</label>
          <input type="text" value="${escapeRefHtml(item.label)}" oninput="updateQuickRefDraftField(${idx}, 'label', this.value)" placeholder="Cth: Air Galon" class="w-full glass-input text-xs px-2.5 py-1.5 rounded-lg focus:outline-none">
        </div>
        <div class="sm:col-span-4">
          <label class="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">GL Account (Master COA)</label>
          <input type="text" value="${escapeRefHtml(item.coa)}" list="contribGlDatalist" onchange="updateQuickRefDraftField(${idx}, 'coa', this.value)" oninput="updateQuickRefDraftField(${idx}, 'coa', this.value)" placeholder="70102000000" class="w-full glass-input font-mono text-xs px-2.5 py-1.5 rounded-lg focus:outline-none">
        </div>
        <div class="sm:col-span-2">
          <label class="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">Kode YYY</label>
          <input type="text" maxlength="3" value="${escapeRefHtml(item.activityCode)}" list="contribYyyDatalist" oninput="updateQuickRefDraftField(${idx}, 'activityCode', this.value)" placeholder="CAF" class="w-full glass-input font-mono uppercase text-center text-xs px-2 py-1.5 rounded-lg focus:outline-none">
        </div>
        <div class="sm:col-span-2">
          <label class="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">Ikon</label>
          <select onchange="updateQuickRefDraftField(${idx}, 'icon', this.value)" class="w-full glass-input text-xs px-1.5 py-1.5 rounded-lg focus:outline-none">
            ${QUICK_REF_ICON_OPTIONS.map(opt => `<option value="${opt.value}" ${item.icon === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div class="sm:col-span-9">
          <input type="text" value="${escapeRefHtml(item.defaultDesc || '')}" oninput="updateQuickRefDraftField(${idx}, 'defaultDesc', this.value)" placeholder="Uraian default teks BPH (opsional)" class="w-full glass-input text-[11px] px-2.5 py-1.5 rounded-lg focus:outline-none">
        </div>
        <div class="sm:col-span-3">
          <select onchange="updateQuickRefDraftField(${idx}, 'accent', this.value)" class="w-full glass-input text-[11px] px-2 py-1.5 rounded-lg focus:outline-none">
            ${QUICK_REF_ACCENT_OPTIONS.map(opt => `<option value="${opt.value}" ${item.accent === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>
  `).join('');

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

function saveQuickRefEditor(e) {
  if (e) e.preventDefault();
  const cleaned = quickRefEditorDraft
    .map((item, i) => ({
      ...item,
      key: item.key || `custom-${Date.now()}-${i}`,
      label: String(item.label || '').trim(),
      coa: String(item.coa || '').replace(/[^0-9]/g, '').trim(),
      activityCode: String(item.activityCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3),
      icon: item.icon || 'bookmark',
      accent: item.accent || 'blue',
      defaultDesc: String(item.defaultDesc || '').trim()
    }))
    .filter(item => item.label && item.coa);

  if (cleaned.length === 0) {
    showToast('Isi minimal 1 kartu dengan Label dan Nomor GL Account.', 'error');
    return;
  }

  window.appState.quickRefs = cleaned;
  StorageManager.saveQuickRefs(cleaned);
  closeQuickRefEditorModal();
  if (typeof renderQuickReferenceGrid === 'function') renderQuickReferenceGrid();
  showToast(`Akses Cepat diperbarui (${cleaned.length} kartu tersimpan lokal).`, 'success');
}

function resetQuickRefsToDefault() {
  window.appState.quickRefs = null;
  StorageManager.saveQuickRefs(null);
  quickRefEditorDraft = QUICK_REFERENCE_ITEMS.map(item => ({ ...item }));
  renderQuickRefEditorList();
  if (typeof renderQuickReferenceGrid === 'function') renderQuickReferenceGrid();
  showToast('Akses Cepat dikembalikan ke 6 standar default.', 'info');
}

/**
 * Buka Modal Detail Referensi GL Account & Generator Teks BPH 9-Karakter
 */
function openAccountReferenceModal(codeOrId, opts = {}) {
  const modal = document.getElementById('referenceDetailModal');
  const body = document.getElementById('referenceDetailBody');
  if (!modal || !body) return;

  const acc = findCoaAccountByCode(codeOrId);
  if (!acc) {
    showToast(`Data ${codeOrId} belum ditemukan di Master GL Reference.`, 'info');
    return;
  }

  const spc = (typeof getSavedSubProfitCenter === 'function') ? getSavedSubProfitCenter() : 'V0001';
  const actCode = opts.activityCode || acc.kodeYYY || (typeof getDefaultActivityCode === 'function' ? getDefaultActivityCode(acc.code, acc.name) : '');
  const actMeaning = actCode && typeof getActivityCodeDescription === 'function' ? getActivityCodeDescription(actCode) : '';
  const initialDesc = opts.defaultDesc || acc.aktivitasInti || acc.name;
  const contextTip = opts.contextTip || '';
  const initialBph = actCode ? `${spc}-${actCode} ${initialDesc}` : `${spc}- ${initialDesc}`;

  recordRecentAccount({
    code: acc.code,
    idPola: acc.idPola,
    name: acc.aktivitasInti || acc.name,
    groupCode: acc.groupCode,
    activityCode: actCode
  });

  const gCode = String(acc.groupCode || '720');
  const babCls = gCode.startsWith('70')
    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
    : gCode.startsWith('71')
      ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25'
      : 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25';

  const isTaxSubject = acc.tax && acc.tax.toLowerCase().includes('obyek pph') && !acc.tax.toLowerCase().includes('bukan');
  const taxBadgeCls = isTaxSubject
    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 font-bold'
    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium';

  const fav = isFavoriteAccount(acc.code);
  const safeCodeJs = escapeRefHtml(acc.code).replace(/'/g, "\\'");
  const safeIdJs = escapeRefHtml(acc.idPola).replace(/'/g, "\\'");
  const safeNameJs = escapeRefHtml(acc.aktivitasInti || acc.name).replace(/'/g, "\\'");

  const knownSpcs = ['V0001', 'V0002', 'V0003', 'V0004', 'V0005', 'SP22X', 'SSP01', 'DMS01'];
  const spcSelectVal = knownSpcs.includes(spc) ? spc : 'CUSTOM';

  const relatedHtml = (acc.relatedPatterns && acc.relatedPatterns.length > 1) ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Pola BPH Lain Pada GL ${escapeRefHtml(acc.code)}:</p>
      <div class="flex flex-wrap gap-1.5">
        ${acc.relatedPatterns.map(p => {
          const isCurrent = p.idPola === acc.idPola;
          return `
            <button
              type="button"
              onclick="openAccountReferenceModal('${escapeRefHtml(p.idPola)}')"
              class="px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all border ${isCurrent ? 'bg-blue-600 text-white border-blue-600 font-bold' : 'glass-panel text-slate-600 dark:text-slate-300 border-slate-200/60 dark:border-white/10 hover:border-blue-500/50'}"
            >
              ${p.kodeYYY ? `[${escapeRefHtml(p.kodeYYY)}] ` : ''}${escapeRefHtml(p.aktivitasInti).slice(0, 28)}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  body.innerHTML = `
    <!-- Header Identitas GL & Pola -->
    <div class="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200/60 dark:border-white/10">
      <div class="space-y-1.5 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-3 py-1 rounded-xl font-mono font-bold text-sm sm:text-base bg-blue-600/12 text-blue-600 dark:text-blue-400 border border-blue-500/25">
            ${escapeRefHtml(acc.code)}
          </span>
          ${acc.idPola ? `<span class="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-slate-500/10 text-slate-500 dark:text-slate-300 border border-slate-500/20">${escapeRefHtml(acc.idPola)}</span>` : ''}
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${babCls}">
            ${escapeRefHtml(acc.kategoriBab)}
          </span>
          ${acc.tax && acc.tax !== '-' ? `<span class="px-2 py-0.5 rounded-lg text-[10px] font-mono border ${taxBadgeCls}">${escapeRefHtml(acc.tax)}</span>` : ''}
        </div>
        <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
          ${escapeRefHtml(acc.aktivitasInti || acc.name)}
        </h3>
        <p class="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          GL: ${escapeRefHtml(acc.name)}${actMeaning ? ` &bull; Kode ${escapeRefHtml(actCode)}: ${escapeRefHtml(actMeaning)}` : ''}
        </p>
      </div>

      <div class="flex items-center gap-1.5 flex-shrink-0">
        <button
          id="refModalFavBtn"
          type="button"
          onclick="toggleFavoriteAccount('${safeCodeJs}', { idPola: '${safeIdJs}', name: '${safeNameJs}', groupCode: '${gCode}', activityCode: '${escapeRefHtml(actCode)}' })"
          class="${fav ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 transition-all active:scale-95' : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-panel text-slate-600 dark:text-slate-300 hover:text-amber-500 transition-all active:scale-95'}"
        >
          <i data-lucide="star" class="w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}"></i>
          <span class="hidden sm:inline">${fav ? 'Tersimpan' : 'Favorit'}</span>
        </button>
        <button type="button" onclick="closeAccountReferenceModal()" class="p-2 rounded-xl hover:bg-slate-500/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors" title="Tutup (ESC)">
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
          ${actCode.length === 3
            ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 9-Char Valid</span>`
            : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Perlu Kode YYY</span>`}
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
            <input id="refSpcInput" type="text" maxlength="5" value="${escapeRefHtml(spc)}" oninput="updateRefBphPreview()" class="${spcSelectVal === 'CUSTOM' ? '' : 'hidden'} w-20 glass-input text-xs font-mono font-bold uppercase text-center px-2 py-2 rounded-xl focus:outline-none" placeholder="V0001">
          </div>
        </div>

        <div class="sm:col-span-2">
          <label class="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">KODE YYY</label>
          <input id="refActInput" type="text" maxlength="3" value="${escapeRefHtml(actCode)}" list="contribYyyDatalist" oninput="updateRefBphPreview()" class="w-full glass-input text-xs font-mono font-bold uppercase text-center px-2 py-2 rounded-xl focus:outline-none text-blue-600 dark:text-blue-400" placeholder="CAF">
        </div>

        <div class="sm:col-span-6">
          <label class="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">URAIAN TRANSAKSI BPH</label>
          <input id="refDescInput" type="text" value="${escapeRefHtml(initialDesc)}" oninput="updateRefBphPreview()" class="w-full glass-input text-xs px-3 py-2 rounded-xl focus:outline-none">
        </div>
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
        <input id="refBphPreview" type="text" readonly value="${escapeRefHtml(initialBph)}" class="flex-1 font-mono text-xs sm:text-sm font-bold py-2.5 px-3.5 rounded-xl bg-white/90 dark:bg-slate-950/70 border border-blue-500/30 text-blue-700 dark:text-blue-300 select-all focus:outline-none">
        <button type="button" onclick="copyRefModalBph()" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/25 transition-all active:scale-95 flex-shrink-0">
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          <span>Salin Teks BPH</span>
        </button>
      </div>
    </div>

    <!-- Detail Konteks, Contoh Riil & Pola Terkait -->
    <div class="space-y-2.5 text-xs">
      ${acc.detail ? `
        <div class="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10 space-y-1">
          <div class="flex items-center justify-between gap-2 font-bold text-[11px] text-slate-800 dark:text-slate-100">
            <span class="inline-flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 text-blue-500"></i> Konteks Pilihan</span>
            ${acc.skorPopularitas ? `<span class="font-mono text-[10px] text-slate-400">Frekuensi SAP: ${acc.skorPopularitas}x</span>` : ''}
          </div>
          <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${escapeRefHtml(acc.detail)}</p>
        </div>
      ` : ''}

      ${acc.example ? `
        <div class="px-3.5 py-2.5 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <span class="font-semibold text-slate-700 dark:text-slate-200 flex-shrink-0">Contoh BPH Riil:</span>
          <span class="font-mono text-slate-600 dark:text-slate-300 break-words">"${escapeRefHtml(acc.example)}"</span>
        </div>
      ` : ''}

      ${relatedHtml}

      ${contextTip ? `
        <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300 flex items-start justify-between gap-2.5 flex-wrap">
          <div class="flex items-start gap-2 flex-1 min-w-[200px]">
            <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5"></i>
            <p class="leading-relaxed">${escapeRefHtml(contextTip)}</p>
          </div>
          ${opts.alternateCode ? `
            <button type="button" onclick="openAccountReferenceModal('${opts.alternateCode}')" class="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 font-semibold text-[11px] transition-colors whitespace-nowrap">
              ${escapeRefHtml(opts.alternateLabel || opts.alternateCode)} &rarr;
            </button>
          ` : ''}
        </div>
      ` : ''}
    </div>

    <!-- Footer Actions -->
    <div class="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between flex-wrap gap-2">
      <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <button type="button" onclick="copyAccountCode('${safeCodeJs}')" class="px-3 py-2 rounded-xl glass-panel hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold flex items-center gap-1.5 transition-all">
          <i data-lucide="hash" class="w-3.5 h-3.5"></i>
          <span>Salin GL</span>
        </button>

        ${acc.idPola ? `
          <button type="button" onclick="closeAccountReferenceModal(); openEditPatternModal('${safeIdJs}')" class="px-3 py-2 rounded-xl glass-panel hover:text-amber-500 text-xs font-semibold flex items-center gap-1.5 transition-all">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            <span>${acc.kodeYYY ? 'Edit Pola' : 'Lengkapi YYY'}</span>
          </button>
        ` : ''}

        <button type="button" onclick="createNoteFromReference('${safeCodeJs}', '${safeNameJs}')" class="px-3 py-2 rounded-xl glass-panel hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-semibold flex items-center gap-1.5 transition-all">
          <i data-lucide="notebook-pen" class="w-3.5 h-3.5"></i>
          <span>Catat di Notes</span>
        </button>
      </div>

      <button type="button" onclick="closeAccountReferenceModal(); jumpToCoaDictionary('${safeCodeJs}')" class="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 transition-all">
        <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
        <span>Lihat di Book</span>
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
  if (typeof populateContribDatalists === 'function') populateContribDatalists();
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons(modal, true);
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
    if (typeof setGlobalSubProfitCenter === 'function') setGlobalSubProfitCenter(val);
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

window.QUICK_REFERENCE_ITEMS = QUICK_REFERENCE_ITEMS;
window.getQuickReferenceItems = getQuickReferenceItems;
window.copyQuickRefAccount = copyQuickRefAccount;
window.openQuickRefEditorModal = openQuickRefEditorModal;
window.closeQuickRefEditorModal = closeQuickRefEditorModal;
window.updateQuickRefDraftField = updateQuickRefDraftField;
window.addQuickRefSlot = addQuickRefSlot;
window.removeQuickRefSlot = removeQuickRefSlot;
window.moveQuickRefSlot = moveQuickRefSlot;
window.saveQuickRefEditor = saveQuickRefEditor;
window.resetQuickRefsToDefault = resetQuickRefsToDefault;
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
