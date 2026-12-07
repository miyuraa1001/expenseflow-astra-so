/**
 * js/data/coa-data.js
 * Smart Intent Keywords & Activity Code Resolver — Selaras dengan Master GL Reference (11-Digit SAP GL)
 *
 * CATATAN PENTING:
 * Seluruh data Master GL Reference (456+ pola) & Referensi Kode Aktivitas (88+ kode YYY)
 * ditarik 100% REALTIME dari Google Spreadsheet. File ini hanya berisi kamus sinonim
 * bahasa harian Indonesia agar pencarian natural language langsung akurat.
 */

const astraCoaDatabase = [];
const astraCoaFlatDatabase = [];

const intentKeywords = [
  // Utilitas: Listrik, Air, Gas (BAB 720)
  {
    trigger: ['listrik', 'pln', 'token listrik', 'tagihan listrik', 'daya listrik'],
    coa: '72001000000',
    activityCode: 'PLN',
    defaultDesc: 'BIAYA LISTRIK PLN OPERASIONAL CABANG',
    score: '99%'
  },
  {
    trigger: ['pdam', 'tagihan air', 'pam', 'air pam', 'air sumur'],
    coa: '72002000000',
    activityCode: 'PAM',
    defaultDesc: 'BIAYA REKENING AIR PDAM CABANG',
    score: '99%'
  },

  // Kafetaria, Galon Staf & Makan Lembur (BAB 701)
  {
    trigger: ['pembelian galon', 'air galon', 'aqua galon', 'galon', 'air minum staf', 'air mineral karyawan', 'makan lembur', 'nasi kotak lembur', 'konsumsi lembur', 'snack lembur', 'cafetaria'],
    coa: '70102000000',
    activityCode: 'CAF',
    defaultDesc: 'AIR MINERAL & KONSUMSI LEMBUR KARYAWAN',
    contextTip: 'Konsumsi & air galon karyawan internal masuk 70102000000 (CAF). Jika khusus tamu/customer lounge showroom, gunakan kode aktivitas SWD.',
    score: '99%'
  },
  {
    trigger: ['air galon customer', 'welcome drink', 'snack tamu', 'permen customer', 'aqua lounge', 'kopi customer', 'minuman tamu'],
    coa: '71112000000',
    activityCode: 'SWD',
    defaultDesc: 'WELCOME DRINK & AIR MINERAL CUSTOMER SHOWROOM',
    contextTip: 'Kode SWD khusus konsumsi tamu/customer showroom. Untuk konsumsi staf kantor gunakan 70102000000 (CAF).',
    score: '99%'
  },

  // Seragam & Cuci Wearpack (BAB 702)
  {
    trigger: ['cuci wearpack', 'laundry wearpack', 'cuci seragam', 'laundry seragam', 'wearpack', 'baju mekanik'],
    coa: '70200000000',
    activityCode: 'CUC',
    defaultDesc: 'CUCI WEARPACK MEKANIK BENGKEL',
    score: '99%'
  },

  // Perbaikan, Cleaning Service & Servis AC (BAB 712)
  {
    trigger: ['cleaning service', 'kebersihan', 'sapu', 'pel', 'sabun cuci', 'karbol', 'tisu toilet', 'cs'],
    coa: '71200000000',
    activityCode: 'CSE',
    defaultDesc: 'BY CLEANING SERVICE & KEBERSIHAN CABANG',
    contextTip: 'Gunakan kode CSE untuk jasa kebersihan/cleaning service cabang. Pastikan status pajak mengacu pada Master referensi & jenis vendor.',
    score: '99%'
  },
  {
    trigger: ['servis ac', 'cuci ac', 'freon ac', 'perbaikan ac', 'service ac', 'renovasi', 'perbaikan gedung'],
    coa: '71200000000',
    activityCode: 'RPR',
    defaultDesc: 'JASA SERVIS & CUCI AC SHOWROOM CABANG',
    contextTip: 'Gunakan kode MNB untuk pemeliharaan gedung rutin atau RPR untuk perbaikan/servis AC & fasilitas. Verifikasi status pajak pada Master referensi & jenis vendor.',
    score: '99%'
  },
  {
    trigger: ['maintenance gedung', 'perawatan gedung', 'lampu showroom', 'cat tembok', 'kabel listrik'],
    coa: '71200000000',
    activityCode: 'MNB',
    defaultDesc: 'MAINTENANCE GEDUNG & FASILITAS CABANG',
    score: '98%'
  },

  // BBM, Solar Genset & Tol/Parkir (BAB 713 / 704)
  {
    trigger: ['solar genset', 'bbm genset', 'genset', 'solar cadangan'],
    coa: '71300000000',
    activityCode: 'GNS',
    defaultDesc: 'PEMBELIAN SOLAR GENSET CABANG',
    score: '99%'
  },
  {
    trigger: ['bbm', 'bensin', 'pertamax', 'pertalite', 'bbm operasional', 'bbm sales', 'oli', 'bahan bakar'],
    coa: '71300000000',
    activityCode: 'FUL',
    defaultDesc: 'BBM KENDARAAN OPERASIONAL CABANG',
    contextTip: 'BBM kendaraan operasional dinas menggunakan 71300000000 (FUL). Untuk solar genset gunakan GNS; untuk PDI unit baru gunakan PDI.',
    score: '99%'
  },
  {
    trigger: ['tol', 'parkir', 'e-toll', 'parkir dinas', 'uang tol'],
    coa: '70400000000',
    activityCode: 'TOL',
    defaultDesc: 'TOL & PARKIR OPERASIONAL DINAS',
    score: '98%'
  },

  // ATK, Cetakan & Materai (BAB 722 & 728)
  {
    trigger: ['atk', 'kertas a4', 'pulpen', 'alat tulis', 'tinta printer', 'map ordner', 'stationary', 'kertas', 'spk'],
    coa: '72206000000',
    activityCode: 'ATK',
    defaultDesc: 'ALAT TULIS KANTOR & PERLENGKAPAN ADMIN',
    score: '99%'
  },
  {
    trigger: ['cetakan', 'cetak spk', 'form cetakan', 'kwitansi', 'amplop dinas'],
    coa: '72206000000',
    activityCode: 'CTK',
    defaultDesc: 'FORM CETAKAN & DOKUMEN OPERASIONAL',
    score: '98%'
  },
  {
    trigger: ['meterai', 'materai', 'e-meterai', 'bea meterai'],
    coa: '72803000000',
    activityCode: 'MAT',
    defaultDesc: 'BIAYA MATERAI DOKUMEN CABANG',
    score: '98%'
  },

  // Promosi, Iklan & Pameran (BAB 711)
  {
    trigger: ['iklan', 'ads', 'iklan fb', 'iklan ig', 'promosi', 'brosur', 'spanduk', 'banner'],
    coa: '71110010000',
    activityCode: 'ADV',
    defaultDesc: 'IKLAN & MATERI PROMOSI PENJUALAN',
    score: '98%'
  },
  {
    trigger: ['pameran', 'movex', 'booth mall', 'stand pameran', 'bazaar', 'event showroom'],
    coa: '71110010000',
    activityCode: 'EXH',
    defaultDesc: 'BIAYA PAMERAN & EVENT PROMOSI',
    score: '98%'
  },

  // Pengiriman Unit & Kurir (BAB 719 & 721)
  {
    trigger: ['towing', 'kirim unit', 'car carrier', 'ekspedisi unit', 'pengiriman unit', 'shipping'],
    coa: '71902000000',
    activityCode: 'SHP',
    defaultDesc: 'BIAYA KIRIM UNIT KENDARAAN',
    score: '99%'
  },
  {
    trigger: ['kurir', 'jne', 'tiki', 'pos', 'dispatcher', 'kirim dokumen', 'jnt'],
    coa: '72104000000',
    activityCode: 'DPC',
    defaultDesc: 'DISPATCHER & PENGIRIMAN DOKUMEN',
    score: '98%'
  },
  {
    trigger: ['wifi', 'internet', 'indihome', 'biznet', 'tv cable'],
    coa: '72105000000',
    activityCode: 'WFI',
    defaultDesc: 'INTERNET WIFI & JARINGAN CABANG',
    score: '98%'
  },
  {
    trigger: ['telepon', 'pulsa', 'telkom', 'voip'],
    coa: '72199000000',
    activityCode: 'TEL',
    defaultDesc: 'TAGIHAN TELEPON & KOMUNIKASI CABANG',
    score: '98%'
  },

  // Keamanan, Sewa, Meeting & PDI
  {
    trigger: ['security', 'satpam', 'keamanan', 'pos satpam'],
    coa: '73200000000',
    activityCode: 'SEC',
    defaultDesc: 'BIAYA KEAMANAN / SECURITY CABANG',
    score: '98%'
  },
  {
    trigger: ['lembur', 'uang lembur', 'overtime'],
    coa: '70004000000',
    activityCode: 'LEM',
    defaultDesc: 'UPAH / BIAYA LEMBUR OPERASIONAL',
    contextTip: 'Konsumsi makan lembur masuk 70102000000 (CAF), sedangkan kompensasi lembur tunai menggunakan kode LEM.',
    score: '98%'
  },
  {
    trigger: ['meeting', 'rapat', 'akomodasi meeting', 'conference'],
    coa: '70303000000',
    activityCode: 'MET',
    defaultDesc: 'MEETING & REFRESHMENT OPERASIONAL',
    score: '98%'
  },
  {
    trigger: ['pdi', 'test drive', 'cuci mobil baru', 'semir ban', 'poles mobil'],
    coa: '73400000000',
    activityCode: 'PDI',
    defaultDesc: 'BIAYA PDI & PERAWATAN UNIT BARU',
    score: '98%'
  },
  {
    trigger: ['sewa gedung', 'sewa ruko', 'sewa outlet', 'stockyard'],
    coa: '73001000000',
    activityCode: 'ROU',
    defaultDesc: 'SEWA OUTLET / GEDUNG CABANG',
    score: '98%'
  },
  {
    trigger: ['sewa fotocopy', 'mesin fotocopy', 'rental printer'],
    coa: '73004000000',
    activityCode: 'ROE',
    defaultDesc: 'SEWA MESIN FOTOKOPI / OFFICE EQ',
    score: '98%'
  }
];

/**
 * Cari arti resmi kode YYY 3 huruf langsung dari sheet "Referensi Kode Aktivitas"
 */
function getActivityCodeDescription(kodeYYY) {
  const k = String(kodeYYY || '').toUpperCase().trim();
  if (!k) return '';
  const list = Array.isArray(window.appState?.activityCodes) ? window.appState.activityCodes : [];
  const found = list.find(a => a.kodeYYY === k);
  return found ? found.keteranganAktivitas : '';
}

/**
 * Helper: dapatkan kode aktivitas default 3-huruf berdasarkan GL Account atau query
 */
function getDefaultActivityCode(code, name = '', query = '') {
  const c = String(code || '').replace(/[^0-9]/g, '').trim();
  const q = String(query || '').toLowerCase();

  // 1. Cek langsung dari live Master GL Reference jika akun cocok & punya kodeYYY
  const liveList = Array.isArray(window.appState?.masterGL) ? window.appState.masterGL : [];
  const liveMatch = liveList.find(r => r.glAccount === c && r.kodeYYY && r.kodeYYY.length === 3);
  if (liveMatch && !q) {
    return liveMatch.kodeYYY;
  }

  // 2. Cek dari intentKeywords
  for (const item of intentKeywords) {
    if (q && Array.isArray(item.trigger) && item.trigger.some(t => q.includes(t) || t.includes(q))) {
      return item.activityCode;
    }
  }

  // 3. Fallback berdasarkan prefix GL Account
  if (c.startsWith('72001')) return 'PLN';
  if (c.startsWith('72002')) return 'PAM';
  if (c.startsWith('70102')) return 'CAF';
  if (c.startsWith('70200')) return 'CUC';
  if (c.startsWith('70303')) return 'MET';
  if (c.startsWith('71110')) return 'ADV';
  if (c.startsWith('71112')) return 'SWD';
  if (c.startsWith('71200')) return 'RPR';
  if (c.startsWith('71300')) return 'FUL';
  if (c.startsWith('71902')) return 'SHP';
  if (c.startsWith('72104')) return 'DPC';
  if (c.startsWith('72105')) return 'WFI';
  if (c.startsWith('72199')) return 'TEL';
  if (c.startsWith('72206')) return 'ATK';
  if (c.startsWith('72803')) return 'MAT';
  if (c.startsWith('73001')) return 'ROU';
  if (c.startsWith('73004')) return 'ROE';
  if (c.startsWith('73200')) return 'SEC';
  if (c.startsWith('73400')) return 'PDI';

  return liveMatch?.kodeYYY || 'OPX';
}

window.astraCoaDatabase = astraCoaDatabase;
window.astraCoaFlatDatabase = astraCoaFlatDatabase;
window.intentKeywords = intentKeywords;
window.getActivityCodeDescription = getActivityCodeDescription;
window.getDefaultActivityCode = getDefaultActivityCode;
