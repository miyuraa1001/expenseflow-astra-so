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
    contextTip: 'Gunakan RPR untuk perbaikan/servis AC atau MNB untuk pemeliharaan gedung rutin. Verifikasi status pajak sesuai Master referensi & jenis vendor.'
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
      taxFlag: matched.taxFlag || matched.statusPajak || '',
      statusPajak: matched.taxFlag || matched.statusPajak || '',
      catatanAuditPajak: matched.catatanAuditPajak || '',
      jenisPajak: matched.jenisPajak || '',
      tarifPersentase: matched.tarifPersentase || '',
      rumusCaraHitung: matched.rumusCaraHitung || '',
      dasarHukum: matched.dasarHukum || '',
      ketentuanCaraPotong: matched.ketentuanCaraPotong || '',
      tax: matched.taxFlag || matched.statusPajak || matched.catatanAuditPajak || '',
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
    statusPajak: '',
    catatanAuditPajak: '',
    tax: '',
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
 * Buka Stage 2 Compliant BPH Generator & Referensi Akun COA
 * Seluruh titik masuk (Quick Reference, Book, Dashboard, Search) disatukan ke BPH Generator resmi
 * tanpa pemetaan cabang asumsi dan tanpa native select pada mobile.
 */
function openAccountReferenceModal(codeOrId, opts = {}) {
  if (typeof openBphGenerator === 'function') {
    openBphGenerator(codeOrId, opts);
    return;
  }
  const acc = findCoaAccountByCode(codeOrId);
  if (!acc) {
    showToast(`Data ${codeOrId} belum ditemukan di Master GL Reference.`, 'info');
  }
}

function closeAccountReferenceModal() {
  if (typeof closeBphGenerator === 'function') closeBphGenerator();
  const modal = document.getElementById('referenceDetailModal');
  if (modal) modal.classList.add('hidden');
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
