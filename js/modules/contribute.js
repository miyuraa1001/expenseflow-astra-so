/**
 * js/modules/contribute.js
 * ExpenseFlow v4 — Kontribusi Kolaboratif Terverifikasi (Wajib Nama & NPK + Audit Log)
 * Mendukung:
 * 1. Tambah Pola BPH / GL Account Baru       (ADD_BPH_PATTERN)
 * 2. Lengkapi Kode YYY / Edit Pola BPH       (UPDATE_BPH_PATTERN)
 * 3. Tambah Kode Aktivitas (YYY) 3-Karakter  (ADD_KODE_AKTIVITAS)
 */

const contribState = {
  mode: 'ADD_PATTERN', // 'ADD_PATTERN' | 'EDIT_PATTERN' | 'ADD_ACTIVITY'
  targetIdPola: '',
  submitting: false
};

function populateContribDatalists() {
  const glList = Array.isArray(window.appState.masterGL) ? window.appState.masterGL : [];
  const actList = Array.isArray(window.appState.activityCodes) ? window.appState.activityCodes : [];

  const glDl = document.getElementById('contribGlDatalist');
  if (glDl) {
    const uniqueGl = new Map();
    glList.forEach(item => {
      if (item.glAccount && !uniqueGl.has(item.glAccount)) {
        uniqueGl.set(item.glAccount, item.namaGLAccount || '');
      }
    });
    glDl.innerHTML = Array.from(uniqueGl.entries())
      .map(([gl, nama]) => `<option value="${gl}">${gl} — ${nama}</option>`)
      .join('');
  }

  const sortedActs = [...actList]
    .filter(a => a && a.kodeYYY)
    .sort((a, b) => String(a.kodeYYY).localeCompare(String(b.kodeYYY)));

  const yyyDl = document.getElementById('contribYyyDatalist');
  if (yyyDl) {
    yyyDl.innerHTML = sortedActs
      .map(a => `<option value="${a.kodeYYY}">${a.kodeYYY} — ${a.keteranganAktivitas}</option>`)
      .join('');
  }

  const yyySelect = document.getElementById('cKodeYYY');
  if (yyySelect && yyySelect.tagName === 'SELECT') {
    const prevVal = yyySelect.value || '';
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    yyySelect.innerHTML = `<option value="">— Tanpa Kode YYY</option>` + sortedActs
      .map(a => `<option value="${esc(a.kodeYYY)}">${esc(a.kodeYYY)} — ${esc(a.keteranganAktivitas)}</option>`)
      .join('');
    if (prevVal) yyySelect.value = prevVal;
    if (typeof syncCustomSelectDisplay === 'function') syncCustomSelectDisplay(yyySelect);
  }
}

/**
 * Saat pengguna memilih GL Account yang sudah ada di Master GL, otomatis isi Nama GL & Kategori BAB
 */
function handleContribGlAutofill(glVal) {
  const cleaned = String(glVal || '').replace(/\s+/g, '').trim();
  if (!cleaned) return;
  const match = (window.appState.masterGL || []).find(r => r.glAccount === cleaned);
  if (!match) return;

  const namaEl = document.getElementById('cNamaGL');
  const katEl = document.getElementById('cKategoriBab');
  const statusPajakEl = document.getElementById('cStatusPajak');
  const taxEl = document.getElementById('cCatatanPajak');

  if (namaEl && !namaEl.value.trim()) namaEl.value = match.namaGLAccount || '';
  if (katEl && !katEl.value.trim()) katEl.value = match.kategoriBab || '';
  if (statusPajakEl && (match.taxFlag || match.statusPajak)) statusPajakEl.value = (match.taxFlag || match.statusPajak).toUpperCase();
  if (taxEl && !taxEl.value.trim() && match.catatanAuditPajak) taxEl.value = match.catatanAuditPajak;
}

/**
 * Ganti tab mode di dalam modal Kontribusi (Tambah Pola BPH vs Tambah Kode YYY)
 */
function setContributeMode(mode) {
  contribState.mode = mode;

  const tabPat = document.getElementById('contribTabPattern');
  const tabAct = document.getElementById('contribTabActivity');
  const secPat = document.getElementById('contribSectionPattern');
  const secAct = document.getElementById('contribSectionActivity');
  const heading = document.getElementById('contribModalTitle');
  const sub = document.getElementById('contribModalSubtitle');
  const submitText = document.getElementById('contribSubmitLabel');
  const tabBar = document.getElementById('contribModeTabBar');

  const isEdit = mode === 'EDIT_PATTERN';
  const isAct = mode === 'ADD_ACTIVITY';

  if (tabBar) tabBar.classList.toggle('hidden', isEdit);
  if (secPat) secPat.classList.toggle('hidden', isAct);
  if (secAct) secAct.classList.toggle('hidden', !isAct);

  if (tabPat && tabAct) {
    if (!isAct) {
      tabPat.className = 'flex-1 py-2 px-3 rounded-lg text-xs font-semibold bg-blue-600 text-white shadow-sm transition-all';
      tabAct.className = 'flex-1 py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all';
    } else {
      tabAct.className = 'flex-1 py-2 px-3 rounded-lg text-xs font-semibold bg-blue-600 text-white shadow-sm transition-all';
      tabPat.className = 'flex-1 py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all';
    }
  }

  if (isEdit) {
    if (heading) heading.textContent = `Perbarui Pola ${contribState.targetIdPola}`;
    if (sub) sub.textContent = 'Lengkapi Kode YYY atau perbarui detail pola BPH (tercatat otomatis di Riwayat)';
    if (submitText) submitText.textContent = 'Simpan Perubahan ke Sheet';
  } else if (isAct) {
    if (heading) heading.textContent = 'Tambah Kode Aktivitas (YYY)';
    if (sub) sub.textContent = 'Tambahkan kode 3-huruf baru ke tab Referensi Kode Aktivitas';
    if (submitText) submitText.textContent = 'Simpan Kode YYY Baru';
  } else {
    if (heading) heading.textContent = 'Tambah Pola BPH / Akun GL';
    if (sub) sub.textContent = 'Kontribusi langsung ke Master GL Reference (wajib Nama & NPK untuk jejak audit)';
    if (submitText) submitText.textContent = 'Simpan Pola Baru ke Sheet';
  }

  updateContribBphPreview();
}

/**
 * Buka Modal Kontribusi Kolaboratif
 */
function openContributeModal(mode = 'ADD_PATTERN', prefill = {}) {
  if (typeof isUserAdmin === 'function' && !isUserAdmin()) {
    showToast('Akses terbatas: hanya Admin yang dapat mengubah atau menambah Master BPH / Kode YYY.', 'info');
    return;
  }
  const modal = document.getElementById('contributeModal');
  const form = document.getElementById('contributeForm');
  if (!modal || !form) return;

  form.reset();
  populateContribDatalists();

  contribState.targetIdPola = prefill.idPola || '';

  // Isi otomatis identitas kontributor terakhir dari localStorage (tanpa login, tetap bisa diubah)
  const savedId = StorageManager.loadContributor();
  const confirmedSpc = (typeof getSavedSubProfitCenter === 'function') ? getSavedSubProfitCenter() : '';

  const namaEl = document.getElementById('cContributorNama');
  const npkEl = document.getElementById('cContributorNpk');
  const spcEl = document.getElementById('cContributorSpc');
  if (namaEl) namaEl.value = savedId.nama || '';
  if (npkEl) npkEl.value = savedId.npk || '';
  if (spcEl) spcEl.value = savedId.cabangSpc || confirmedSpc || '';

  // Isi prefill untuk pola BPH atau edit
  const glEl = document.getElementById('cGlAccount');
  const namaGlEl = document.getElementById('cNamaGL');
  const katEl = document.getElementById('cKategoriBab');
  const yyyEl = document.getElementById('cKodeYYY');
  const aktEl = document.getElementById('cAktivitasInti');
  const konEl = document.getElementById('cKonteksPilihan');
  const statusPajakEl = document.getElementById('cStatusPajak');
  const taxEl = document.getElementById('cCatatanPajak');
  const actCodeEl = document.getElementById('cNewActCode');
  const actDescEl = document.getElementById('cNewActDesc');

  if (mode === 'EDIT_PATTERN' && prefill.idPola) {
    const existing = (window.appState.masterGL || []).find(r => r.idPola === prefill.idPola) || prefill;
    if (glEl) glEl.value = existing.glAccount || '';
    if (namaGlEl) namaGlEl.value = existing.namaGLAccount || '';
    if (katEl) katEl.value = existing.kategoriBab || '';
    if (yyyEl) yyyEl.value = existing.kodeYYY || '';
    if (aktEl) aktEl.value = existing.aktivitasInti || '';
    if (konEl) konEl.value = existing.konteksPilihan || '';
    if (statusPajakEl) {
      statusPajakEl.value = String(existing.taxFlag || existing.statusPajak || '').trim().toUpperCase();
    }
    if (taxEl) taxEl.value = existing.catatanAuditPajak || '';
  } else if (mode === 'ADD_ACTIVITY') {
    if (actCodeEl) actCodeEl.value = (prefill.kodeYYY || '').toUpperCase().slice(0, 3);
    if (actDescEl) actDescEl.value = prefill.keteranganAktivitas || '';
  } else {
    if (glEl && prefill.glAccount) glEl.value = prefill.glAccount;
    if (namaGlEl && prefill.namaGLAccount) namaGlEl.value = prefill.namaGLAccount;
    if (katEl && prefill.kategoriBab) katEl.value = prefill.kategoriBab;
    if (yyyEl && prefill.kodeYYY) yyyEl.value = prefill.kodeYYY;
    if (aktEl && prefill.aktivitasInti) aktEl.value = prefill.aktivitasInti.toUpperCase();
  }

  setContributeMode(mode);
  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();

  // Fokus cerdas: jika edit untuk lengkapi Kode YYY, langsung fokus ke input Kode YYY
  setTimeout(() => {
    if (mode === 'EDIT_PATTERN' && yyyEl && !yyyEl.value) {
      yyyEl.focus();
    } else if (mode === 'ADD_ACTIVITY' && actCodeEl) {
      actCodeEl.focus();
    } else if (glEl) {
      glEl.focus();
    }
  }, 60);
}

function closeContributeModal() {
  const modal = document.getElementById('contributeModal');
  if (modal) modal.classList.add('hidden');
  contribState.targetIdPola = '';
}

/**
 * Shortcut langsung untuk melengkapi / mengedit baris pola BPH tertentu
 */
function openEditPatternModal(idPola) {
  openContributeModal('EDIT_PATTERN', { idPola });
}

/**
 * Live preview format 9-karakter BPH di dalam form kontribusi
 */
function updateContribBphPreview() {
  const previewEl = document.getElementById('contribBphLivePreview');
  if (!previewEl) return;

  const spc = (document.getElementById('cContributorSpc')?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'V000X';
  const yyyEl = document.getElementById('cKodeYYY');
  const yyy = (yyyEl?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (yyyEl && yyyEl.value !== yyy) yyyEl.value = yyy;

  const akt = (document.getElementById('cAktivitasInti')?.value || '').trim().toUpperCase() || 'URAIAN AKTIVITAS';

  if (yyy.length === 3) {
    previewEl.textContent = `${spc}-${yyy} ${akt} [keterangan/lokasi] [bulan/tahun]`;
    previewEl.className = 'font-mono text-xs font-bold text-blue-700 dark:text-blue-300 break-all';
  } else {
    previewEl.textContent = `${spc}-??? ${akt} (Isi Kode YYY 3 huruf untuk status LENGKAP)`;
    previewEl.className = 'font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 break-all';
  }
}

/**
 * Submit kontribusi kolaboratif ke Google Apps Script (kode.gs)
 */
async function handleContributeSubmit(e) {
  e.preventDefault();
  if (typeof isUserAdmin === 'function' && !isUserAdmin()) {
    showToast('Akses ditolak: hanya Admin yang dapat menyimpan perubahan Master BPH / Kode YYY.', 'error');
    closeContributeModal();
    return;
  }
  if (contribState.submitting) return;

  const nama = (document.getElementById('cContributorNama')?.value || '').trim();
  const npk = (document.getElementById('cContributorNpk')?.value || '').trim().toUpperCase();
  const cabangSpc = (document.getElementById('cContributorSpc')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const alasanCatatan = (document.getElementById('cAlasanCatatan')?.value || '').trim();

  if (nama.length < 3) {
    showToast('Nama Lengkap wajib diisi (minimal 3 karakter).', 'error');
    document.getElementById('cContributorNama')?.focus();
    return;
  }
  if (npk.length < 3 || /\s/.test(npk)) {
    showToast('NPK wajib diisi (minimal 3 karakter tanpa spasi).', 'error');
    document.getElementById('cContributorNpk')?.focus();
    return;
  }

  // Simpan identitas Nama & NPK secara lokal agar nyaman dipakai ulang tanpa login
  StorageManager.saveContributor({ nama, npk, cabangSpc });

  let action = '';
  let payload = {
    nama,
    npk,
    cabangSpc,
    alasanCatatan
  };

  if (contribState.mode === 'ADD_ACTIVITY') {
    const kodeYYY = (document.getElementById('cNewActCode')?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
    const keteranganAktivitas = (document.getElementById('cNewActDesc')?.value || '').trim();

    if (kodeYYY.length !== 3) {
      showToast('Kode Aktivitas (YYY) wajib tepat 3 karakter huruf/angka.', 'error');
      document.getElementById('cNewActCode')?.focus();
      return;
    }
    if (!keteranganAktivitas) {
      showToast('Keterangan Aktivitas wajib diisi.', 'error');
      document.getElementById('cNewActDesc')?.focus();
      return;
    }

    const dup = (window.appState.activityCodes || []).find(a => a.kodeYYY === kodeYYY);
    if (dup) {
      showToast(`Kode ${kodeYYY} sudah ada (${dup.keteranganAktivitas}).`, 'error');
      return;
    }

    action = 'ADD_KODE_AKTIVITAS';
    payload.kodeYYY = kodeYYY;
    payload.keteranganAktivitas = keteranganAktivitas;
  } else {
    const glAccount = (document.getElementById('cGlAccount')?.value || '').replace(/\s+/g, '').trim();
    const namaGLAccount = (document.getElementById('cNamaGL')?.value || '').trim();
    const kategoriBab = (document.getElementById('cKategoriBab')?.value || '').trim();
    const kodeYYY = (document.getElementById('cKodeYYY')?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
    const aktivitasInti = (document.getElementById('cAktivitasInti')?.value || '').trim().toUpperCase();
    const konteksPilihan = (document.getElementById('cKonteksPilihan')?.value || '').trim();
    const taxFlag = (document.getElementById('cStatusPajak')?.value || '').trim().toUpperCase();
    const catatanAuditPajak = (document.getElementById('cCatatanPajak')?.value || '').trim();

    if (!glAccount || !namaGLAccount || !aktivitasInti) {
      showToast('GL Account, Nama GL Account, dan Aktivitas Inti wajib diisi.', 'error');
      return;
    }
    if (document.getElementById('cKodeYYY')?.value.trim() && kodeYYY.length !== 3) {
      showToast('Kode YYY harus tepat 3 karakter (atau kosongkan jika belum tahu).', 'error');
      return;
    }

    action = contribState.mode === 'EDIT_PATTERN' ? 'UPDATE_BPH_PATTERN' : 'ADD_BPH_PATTERN';
    if (contribState.mode === 'EDIT_PATTERN') {
      payload.idPola = contribState.targetIdPola;
    }
    payload.glAccount = glAccount;
    payload.namaGLAccount = namaGLAccount;
    payload.kategoriBab = kategoriBab;
    payload.kodeYYY = kodeYYY;
    payload.aktivitasInti = aktivitasInti;
    payload.konteksPilihan = konteksPilihan;
    payload.taxFlag = taxFlag;
    payload.statusPajak = taxFlag;
    payload.catatanAuditPajak = catatanAuditPajak;
  }

  const submitBtn = document.getElementById('contribSubmitBtn');
  const submitLabel = document.getElementById('contribSubmitLabel');
  const prevText = submitLabel ? submitLabel.textContent : 'Simpan';

  contribState.submitting = true;
  if (submitBtn) submitBtn.disabled = true;
  if (submitLabel) submitLabel.textContent = 'Menyimpan ke Spreadsheet...';

  try {
    const res = await submitContributionToBackend(action, payload);
    if (res && res.status === 'success') {
      closeContributeModal();
      const logId = res.audit?.logId ? ` (${res.audit.logId})` : '';
      showToast(`${res.message || 'Perubahan berhasil disimpan!'}${logId}`, 'success');
    } else if (res && res.needsConfig) {
      showToast(res.message, 'info');
      closeContributeModal();
      if (typeof switchView === 'function') switchView('account');
      const panel = document.getElementById('gasConfigCollapsible');
      if (panel) panel.classList.remove('hidden');
    } else {
      showToast(res?.message || 'Gagal menyimpan perubahan ke Spreadsheet.', 'error');
    }
  } finally {
    contribState.submitting = false;
    if (submitBtn) submitBtn.disabled = false;
    if (submitLabel) submitLabel.textContent = prevText;
  }
}

// Expose globally
window.openContributeModal = openContributeModal;
window.closeContributeModal = closeContributeModal;
window.openEditPatternModal = openEditPatternModal;
window.setContributeMode = setContributeMode;
window.handleContribGlAutofill = handleContribGlAutofill;
window.updateContribBphPreview = updateContribBphPreview;
window.handleContributeSubmit = handleContributeSubmit;
