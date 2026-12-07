/**
 * js/modules/notes.js
 * ExpenseFlow — Personal Work Diary, Notes & Reminders Workspace
 * Menyimpan catatan harian, pengingat pekerjaan, dan referensi kode COA secara lokal (LocalStorage).
 * Tidak pernah menggunakan data dummy; seluruh catatan murni berasal dari input pengguna.
 */

const notesUiState = {
  filter: 'ALL', // 'ALL' | 'BPH' | 'ACTIVE' | 'PINNED' | 'DONE'
  keyword: '',
  editingId: null
};

const NOTE_TAG_STYLES = {
  'BPH & COA': 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  'Pengingat': 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  'Closing': 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  'Pajak': 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
  'Umum': 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20'
};

function escapeNoteHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNoteDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(d);
  } catch (e) {
    return dateStr;
  }
}

function isReminderOverdue(reminderDate, done) {
  if (!reminderDate || done) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(reminderDate + 'T00:00:00');
  return !isNaN(target.getTime()) && target < today;
}

function isReminderToday(reminderDate, done) {
  if (!reminderDate || done) return false;
  const todayStr = new Date().toISOString().split('T')[0];
  return reminderDate === todayStr;
}

/**
 * Buka modal buat / edit catatan pribadi
 */
function openNoteModal(noteId = null, prefill = {}) {
  const modal = document.getElementById('noteModal');
  const form = document.getElementById('noteForm');
  const heading = document.getElementById('noteModalHeading');
  const submitLabel = document.getElementById('noteSubmitLabel');

  if (!modal || !form) return;

  form.reset();
  notesUiState.editingId = noteId;

  const titleInput = document.getElementById('nTitle');
  const bphTextInput = document.getElementById('nBphText');
  const contentInput = document.getElementById('nContent');
  const tagSelect = document.getElementById('nTag');
  const reminderInput = document.getElementById('nReminderDate');
  const coaInput = document.getElementById('nCoaCode');
  const pinCheckbox = document.getElementById('nPinned');

  if (noteId) {
    const existing = (window.appState.notes || []).find(n => n.id === noteId);
    if (existing) {
      if (heading) heading.textContent = 'Edit Catatan Pekerjaan';
      if (submitLabel) submitLabel.textContent = 'Simpan Perubahan';
      if (titleInput) titleInput.value = existing.title || '';
      if (bphTextInput) bphTextInput.value = existing.bphText || '';
      if (contentInput) contentInput.value = existing.content || '';
      if (tagSelect) tagSelect.value = existing.tag || 'Umum';
      if (reminderInput) reminderInput.value = existing.reminderDate || '';
      if (coaInput) coaInput.value = existing.coaCode || '';
      if (pinCheckbox) pinCheckbox.checked = Boolean(existing.pinned);
    }
  } else {
    if (heading) heading.textContent = prefill.bphText ? 'Simpan Template BPH Pribadi' : 'Catatan & Pengingat Baru';
    if (submitLabel) submitLabel.textContent = 'Simpan Catatan';
    if (prefill.title && titleInput) titleInput.value = prefill.title;
    if (prefill.bphText && bphTextInput) bphTextInput.value = prefill.bphText;
    if (prefill.content && contentInput) contentInput.value = prefill.content;
    if (prefill.tag && tagSelect) tagSelect.value = prefill.tag;
    if (prefill.reminderDate && reminderInput) reminderInput.value = prefill.reminderDate;
    if (prefill.coaCode && coaInput) coaInput.value = prefill.coaCode;
    if (prefill.pinned && pinCheckbox) pinCheckbox.checked = true;
  }

  modal.classList.remove('hidden');
  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
  const focusTarget = (prefill.bphText && bphTextInput) ? bphTextInput : titleInput;
  if (focusTarget) setTimeout(() => focusTarget.focus(), 50);
}

function closeNoteModal() {
  const modal = document.getElementById('noteModal');
  if (modal) modal.classList.add('hidden');
  notesUiState.editingId = null;
}

/**
 * Simpan catatan baru atau perubahan catatan
 */
function handleSaveNote(e) {
  e.preventDefault();

  const title = (document.getElementById('nTitle')?.value || '').trim();
  const bphText = (document.getElementById('nBphText')?.value || '').trim();
  const content = (document.getElementById('nContent')?.value || '').trim();
  const tag = document.getElementById('nTag')?.value || 'Umum';
  const reminderDate = (document.getElementById('nReminderDate')?.value || '').trim();
  const coaCode = (document.getElementById('nCoaCode')?.value || '').trim();
  const pinned = Boolean(document.getElementById('nPinned')?.checked);

  if (!title) {
    showToast('Judul catatan wajib diisi.', 'error');
    return;
  }

  const nowIso = new Date().toISOString();
  const notes = Array.isArray(window.appState.notes) ? [...window.appState.notes] : [];

  if (notesUiState.editingId) {
    const idx = notes.findIndex(n => n.id === notesUiState.editingId);
    if (idx !== -1) {
      notes[idx] = {
        ...notes[idx],
        title,
        bphText,
        content,
        tag,
        reminderDate,
        coaCode,
        pinned,
        updatedAt: nowIso
      };
      showToast('Catatan berhasil diperbarui.', 'success');
    }
  } else {
    notes.unshift({
      id: `NOTE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      bphText,
      content,
      tag,
      reminderDate,
      coaCode,
      pinned,
      done: false,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    showToast(bphText ? 'Template BPH pribadi tersimpan di Notes!' : 'Catatan tersimpan di ruang kerja pribadi.', 'success');
  }

  window.appState.notes = notes;
  StorageManager.saveNotes(notes);
  if (typeof scheduleCloudNotesSync === 'function') scheduleCloudNotesSync(notes);
  closeNoteModal();
  renderNotesView();
  if (typeof renderDashboard === 'function') renderDashboard();
}

function toggleNoteDone(noteId) {
  const notes = (window.appState.notes || []).map(n =>
    n.id === noteId ? { ...n, done: !n.done, updatedAt: new Date().toISOString() } : n
  );
  window.appState.notes = notes;
  StorageManager.saveNotes(notes);
  if (typeof scheduleCloudNotesSync === 'function') scheduleCloudNotesSync(notes);
  renderNotesView();
  if (typeof renderDashboard === 'function') renderDashboard();
}

function toggleNotePin(noteId) {
  const notes = (window.appState.notes || []).map(n =>
    n.id === noteId ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n
  );
  window.appState.notes = notes;
  StorageManager.saveNotes(notes);
  if (typeof scheduleCloudNotesSync === 'function') scheduleCloudNotesSync(notes);
  renderNotesView();
  if (typeof renderDashboard === 'function') renderDashboard();
}

function deleteNote(noteId) {
  const notes = (window.appState.notes || []).filter(n => n.id !== noteId);
  window.appState.notes = notes;
  StorageManager.saveNotes(notes);
  if (typeof scheduleCloudNotesSync === 'function') scheduleCloudNotesSync(notes);
  renderNotesView();
  if (typeof renderDashboard === 'function') renderDashboard();
  showToast('Catatan dihapus.', 'info');
}

function copyNoteBphText(noteId, btnEl) {
  const note = (window.appState.notes || []).find(n => n.id === noteId);
  const text = String(note?.bphText || '').trim();
  if (!text) return;

  const onCopied = () => {
    showToast(`Teks BPH "${text}" berhasil disalin!`, 'success');
    if (btnEl) {
      const origHtml = btnEl.innerHTML;
      const origClass = btnEl.className;
      btnEl.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-[11px] transition-all flex-shrink-0 shadow-sm';
      btnEl.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5"></i><span>Tersalin</span>`;
      if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      setTimeout(() => {
        btnEl.className = origClass;
        btnEl.innerHTML = origHtml;
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons(btnEl, true);
      }, 1400);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onCopied).catch(() => {
      if (typeof fallbackCopy === 'function') fallbackCopy(text);
      onCopied();
    });
  } else {
    if (typeof fallbackCopy === 'function') fallbackCopy(text);
    onCopied();
  }
}

function setNotesFilter(filterKey) {
  notesUiState.filter = filterKey;
  ['ALL', 'BPH', 'ACTIVE', 'PINNED', 'DONE'].forEach(key => {
    const btn = document.getElementById(`notesFilter-${key}`);
    if (!btn) return;
    if (key === filterKey) {
      btn.className = 'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-600 text-white shadow-sm transition-all whitespace-nowrap';
    } else {
      btn.className = 'px-3 py-1.5 rounded-xl text-[11px] font-semibold glass-panel text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-all whitespace-nowrap';
    }
  });
  renderNotesView();
}

function handleNotesSearch(val) {
  notesUiState.keyword = (val || '').trim().toLowerCase();
  renderNotesView();
}

/**
 * Update badge counter pada sidebar & bottom nav untuk pengingat aktif
 */
function updateNotesBadges() {
  const notes = window.appState.notes || [];
  const mobDot = document.getElementById('mobileNotesBadgeDot');

  if (mobDot) {
    const hasDueOrPinned = notes.some(n => !n.done && (isReminderToday(n.reminderDate, n.done) || isReminderOverdue(n.reminderDate, n.done)));
    mobDot.classList.toggle('hidden', !hasDueOrPinned);
  }
}

/**
 * Render halaman Notes & Pengingat Pekerjaan Pribadi
 */
function renderNotesView() {
  updateNotesBadges();

  const container = document.getElementById('notesListContainer');
  const statsEl = document.getElementById('notesSummaryStats');
  if (!container) return;

  const notes = Array.isArray(window.appState.notes) ? window.appState.notes : [];
  const bphCount = notes.filter(n => Boolean((n.bphText || '').trim())).length;
  const activeCount = notes.filter(n => !n.done).length;
  const doneCount = notes.filter(n => n.done).length;

  if (statsEl) {
    statsEl.textContent = `${notes.length} Total · ${bphCount} Template BPH · ${activeCount} Aktif · ${doneCount} Selesai`;
  }

  // Filter & sort (pinned first, undone before done, newest updated first)
  const filtered = notes
    .filter(n => {
      if (notesUiState.filter === 'BPH' && !String(n.bphText || '').trim()) return false;
      if (notesUiState.filter === 'ACTIVE' && n.done) return false;
      if (notesUiState.filter === 'PINNED' && !n.pinned) return false;
      if (notesUiState.filter === 'DONE' && !n.done) return false;

      if (notesUiState.keyword) {
        const hay = `${n.title} ${n.bphText || ''} ${n.content} ${n.tag} ${n.coaCode}`.toLowerCase();
        if (!hay.includes(notesUiState.keyword)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.done !== b.done) return a.done ? 1 : -1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });

  if (filtered.length === 0) {
    const isFiltering = notesUiState.filter !== 'ALL' || Boolean(notesUiState.keyword);
    container.innerHTML = `
      <div class="p-6 sm:p-8 rounded-2xl glass-panel text-center space-y-2.5 border border-slate-200/60 dark:border-white/10">
        <div class="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
          <i data-lucide="notebook-pen" class="w-5 h-5"></i>
        </div>
        <h4 class="font-bold text-sm text-slate-900 dark:text-white">
          ${isFiltering ? 'Tidak ada catatan yang sesuai' : 'Belum Ada Catatan Pekerjaan'}
        </h4>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
          ${isFiltering
            ? 'Ubah filter atau kata kunci pencarian untuk melihat catatan lainnya.'
            : 'Simpan template teks BPH pribadi (cabang &amp; bulan milik Anda), pengingat closing, atau memo akun COA di sini agar siap 1-klik salin.'}
        </p>
        ${!isFiltering ? `
          <div class="pt-1">
            <button onclick="openNoteModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-all active:scale-95">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Buat Catatan Pertama</span>
            </button>
          </div>
        ` : ''}
      </div>
    `;
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
      ${filtered.map(note => {
        const tagClass = NOTE_TAG_STYLES[note.tag] || NOTE_TAG_STYLES['Umum'];
        const overdue = isReminderOverdue(note.reminderDate, note.done);
        const dueToday = isReminderToday(note.reminderDate, note.done);

        let reminderBadge = '';
        if (note.reminderDate) {
          const rStyle = overdue
            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25'
            : dueToday
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25'
              : 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/15';
          const rPrefix = overdue ? 'Terlewat · ' : dueToday ? 'Hari Ini · ' : '';
          reminderBadge = `
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold border ${rStyle}">
              <i data-lucide="calendar-clock" class="w-3 h-3"></i>
              <span>${rPrefix}${formatNoteDate(note.reminderDate)}</span>
            </span>
          `;
        }

        const safeCoaAttr = escapeNoteHtml(note.coaCode).replace(/'/g, "\\'");

        return `
          <article class="p-3.5 rounded-2xl glass-panel saas-card flex flex-col justify-between gap-2.5 ${note.done ? 'opacity-65' : ''}">
            <div class="space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onclick="toggleNoteDone('${note.id}')"
                    class="mt-0.5 w-5 h-5 rounded-lg border flex items-center justify-center flex-shrink-0 transition-all ${note.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-white/20 hover:border-blue-500 text-transparent'}"
                    title="${note.done ? 'Tandai belum selesai' : 'Tandai selesai'}"
                  >
                    <i data-lucide="check" class="w-3 h-3"></i>
                  </button>
                  <div class="min-w-0">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white leading-snug ${note.done ? 'line-through text-slate-400 dark:text-slate-500' : ''}">
                      ${escapeNoteHtml(note.title)}
                    </h4>
                    <div class="flex items-center gap-1.5 flex-wrap mt-1">
                      <span class="px-2 py-0.5 rounded-lg text-[10px] font-semibold border ${tagClass}">
                        ${escapeNoteHtml(note.tag || 'Umum')}
                      </span>
                      ${reminderBadge}
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onclick="toggleNotePin('${note.id}')"
                    class="p-1.5 rounded-lg transition-colors ${note.pinned ? 'text-amber-500 bg-amber-500/10' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5'}"
                    title="${note.pinned ? 'Lepas sematan' : 'Sematkan catatan'}"
                  >
                    <i data-lucide="pin" class="w-3.5 h-3.5"></i>
                  </button>
                  <button
                    type="button"
                    onclick="openNoteModal('${note.id}')"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                    title="Edit catatan"
                  >
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                  <button
                    type="button"
                    onclick="deleteNote('${note.id}')"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    title="Hapus catatan"
                  >
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>

              ${note.bphText ? `
                <div class="pl-7">
                  <div class="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between gap-2.5">
                    <div class="min-w-0 flex-1">
                      <span class="block text-[9px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-0.5">Teks BPH Siap Salin</span>
                      <p class="font-mono text-xs font-semibold text-slate-900 dark:text-white break-words select-all leading-snug">${escapeNoteHtml(note.bphText)}</p>
                    </div>
                    <button
                      type="button"
                      onclick="copyNoteBphText('${note.id}', this)"
                      class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px] transition-all flex-shrink-0 shadow-sm active:scale-95"
                      title="Salin teks BPH ini ke clipboard"
                    >
                      <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                      <span>Salin BPH</span>
                    </button>
                  </div>
                </div>
              ` : ''}

              ${note.content ? `
                <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line pl-7">
                  ${escapeNoteHtml(note.content)}
                </p>
              ` : ''}
            </div>

            <div class="pt-2.5 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
              <span class="font-mono text-[10px] text-slate-400">
                Diperbarui ${formatNoteDate(note.updatedAt || note.createdAt)}
              </span>

              ${note.coaCode ? `
                <button
                  type="button"
                  onclick="openAccountReferenceModal('${safeCoaAttr}')"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-mono font-bold text-[10px] border border-blue-500/20 transition-colors"
                  title="Buka detail akun COA & teks BPH"
                >
                  <i data-lucide="book-open" class="w-3 h-3"></i>
                  <span>${escapeNoteHtml(note.coaCode)}</span>
                </button>
              ` : ''}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
}

// Expose globally
window.openNoteModal = openNoteModal;
window.closeNoteModal = closeNoteModal;
window.handleSaveNote = handleSaveNote;
window.toggleNoteDone = toggleNoteDone;
window.toggleNotePin = toggleNotePin;
window.deleteNote = deleteNote;
window.copyNoteBphText = copyNoteBphText;
window.setNotesFilter = setNotesFilter;
window.handleNotesSearch = handleNotesSearch;
window.renderNotesView = renderNotesView;
window.updateNotesBadges = updateNotesBadges;
