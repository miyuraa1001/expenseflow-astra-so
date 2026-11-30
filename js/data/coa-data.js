/**
 * js/data/coa-data.js
 * Master Database COA Astra SO 2021 & Intent Keywords Dictionary
 * 
 * CATATAN PENTING:
 * Seluruh data Master COA ditarik 100% secara DINAMIS dan REALTIME langsung dari Google Spreadsheet
 * (Database: 1wLDVXInlhwaaFr9Hs7uIN2VuPlwIkKED2G9ejFn7Tik, Tab: "COA OPEX 2021 Presisi Full").
 * Tidak ada data akun yang ditulis secara manual/statis di file ini.
 * Penambahan atau penghapusan baris di Google Spreadsheet akan langsung tersinkronisasi otomatis.
 */

// Array master awal dikosongkan (100% bergantung pada penarikan database live)
const astraCoaDatabase = [];
const astraCoaFlatDatabase = [];

// Smart Intent Keywords Triggers untuk pencarian cepat istilah transaksi operasional cabang sehari-hari
// Dilengkapi pemetaan Kode Klasifikasi Aktivitas 3-Huruf Astra DSO & Rekomendasi Format Text BPH Standar
const intentKeywords = [
  // Listrik & Utilitas (BAB 720)
  {
    trigger: ['listrik', 'pln', 'token listrik', 'tagihan listrik', 'daya listrik', 'daya listrik showroom'],
    coa: '720.01.00.000',
    name: '720.01.00.000 - Electricity',
    activityCode: 'PLN',
    defaultDesc: 'Pembayaran tagihan listrik PLN operasional showroom & kantor cabang',
    score: '99%'
  },
  {
    trigger: ['pdam', 'tagihan air', 'pam', 'air sumur', 'air tanah', 'air pam'],
    coa: '720.02.00.000',
    name: '720.02.00.000 - Water',
    activityCode: 'PAM',
    defaultDesc: 'Pembayaran rekening air PDAM / PAM kantor & bengkel cabang',
    score: '99%'
  },
  {
    trigger: ['gas', 'lpg', 'gas elpiji', 'tabung gas'],
    coa: '720.03.00.000',
    name: '720.03.00.000 - Gas',
    activityCode: 'GAS',
    defaultDesc: 'Pembelian isi ulang gas LPG untuk pantry operasional cabang',
    score: '98%'
  },

  // Air Minum Tamu & Snack Customer Lounge (BAB 711 & 730)
  {
    trigger: ['air galon tamu', 'air galon customer', 'snack tamu', 'permen customer', 'aqua lounge', 'welcome drink', 'teh tamu showroom', 'kopi customer'],
    coa: '711.12.00.000',
    name: '711.12.00.000 - Relations Support & Customer Service',
    activityCode: 'SWD',
    defaultDesc: 'Pengadaan welcome drink & air mineral galon customer lounge showroom',
    contextTip: '💡 Konteks Akun: Jika air galon atau konsumsi ini untuk staf/karyawan internal kantor, gunakan akun 701.02.00.000 (Cafetaria) dengan kode aktivitas CAF. Akun 711.12.00.000 (SWD) khusus konsumsi tamu & customer showroom.',
    score: '99%'
  },
  {
    trigger: ['pembelian galon', 'air galon', 'aqua galon', 'galon', 'galon kantor', 'galon karyawan', 'air minum staf', 'nasi kotak lembur', 'uang makan lembur', 'konsumsi lembur', 'snack lembur', 'makan piket', 'snack lembur cabang', 'konsumsi lembur akhir bulan'],
    coa: '701.02.00.000',
    name: '701.02.00.000 - Cafetaria (Makan Lembur/Piket)',
    activityCode: 'CAF',
    defaultDesc: 'Pembelian air mineral galon & konsumsi lembur karyawan kantor',
    contextTip: '💡 Konteks Akun: Akun Cafetaria (CAF) khusus untuk konsumsi staf/karyawan (galon ruang kerja staf, makan piket, konsumsi lembur). Jika untuk tamu/pelanggan showroom, gunakan akun 711.12.00.000 (SWD).',
    score: '99%'
  },
  {
    trigger: ['sewa dispenser', 'dispenser'],
    coa: '730.04.00.000',
    name: '730.04.00.000 - Office Equipment (Sewa Alat Kantor)',
    activityCode: 'OFE',
    defaultDesc: 'Biaya sewa dispenser air minum operasional kantor',
    score: '96%'
  },

  // ATK & Cetakan Kantor (BAB 722 & 728)
  {
    trigger: ['atk', 'kertas a4', 'pulpen', 'alat tulis', 'spk', 'map ordner', 'tinta printer', 'fotocopy', 'stationary', 'kertas', 'buku tulis', 'amplop', 'buku kuitansi', 'binder klip', 'stapler'],
    coa: '722.06.00.000',
    name: '722.06.00.000 - Office supplies',
    activityCode: 'ATK',
    defaultDesc: 'Pembelian alat tulis kantor & perlengkapan administrasi cabang',
    score: '99%'
  },
  {
    trigger: ['cetak spk', 'cetakan formulir', 'cetak brosur', 'cetak kop surat', 'cetakan kwitansi', 'cetak amplop dinas'],
    coa: '722.01.00.000',
    name: '722.01.00.000 - Printing & Stationery',
    activityCode: 'CTK',
    defaultDesc: 'Biaya pencetakan formulir SPK & berkas operasional cabang',
    score: '98%'
  },
  {
    trigger: ['meterai', 'materai', 'bea meterai', 'e-meterai', 'kertas segel'],
    coa: '728.03.00.000',
    name: '728.03.00.000 - Documentary Tax',
    activityCode: 'MAT',
    defaultDesc: 'Pembelian meterai tempel / bea e-meterai dokumen kontrak dinas',
    score: '98%'
  },

  // BBM & Solar Genset (BAB 713)
  {
    trigger: ['bbm', 'bensin', 'oli', 'bbm operasional', 'pertamax', 'pertalite', 'bahan bakar', 'solar operasional', 'pelumas'],
    coa: '713.00.00.000',
    name: '713.00.00.000 - Fuel & Lubricant',
    activityCode: 'FUL',
    defaultDesc: 'Pembelian BBM operasional armada kendaraan dinas cabang',
    contextTip: '💡 Konteks Akun: Jika BBM untuk armada unit test drive calon pembeli atau mobil baru PDI, alokasikan ke akun 734.00.00.000 (PDI). Jika untuk genset kantor, gunakan kode aktivitas GNS.',
    score: '99%'
  },
  {
    trigger: ['solar genset', 'bbm genset', 'genset kantor', 'solar cadangan genset', 'bahan bakar genset', 'solar'],
    coa: '713.00.00.000',
    name: '713.00.00.000 - Fuel & Lubricant (Solar Genset)',
    activityCode: 'GNS',
    defaultDesc: 'Pembelian solar bahan bakar genset darurat kantor cabang',
    score: '99%'
  },
  {
    trigger: ['tol', 'parkir', 'e-toll', 'kartu tol', 'parkir dinas', 'karcis tol', 'uang tol'],
    coa: '713.00.00.000',
    name: '713.00.00.000 - Fuel & Lubricant (Tol & Parkir)',
    activityCode: 'TOL',
    defaultDesc: 'Pengisian saldo e-toll & retribusi parkir operasional dinas',
    score: '98%'
  },

  // BBM Test Drive / PDI / Cuci Mobil Showroom (BAB 734)
  {
    trigger: ['bbm test drive', 'test drive', 'cuci mobil baru', 'semir ban', 'pdi', 'bbm showroom', 'pylox', 'kanebo', 'poles mobil', 'cuci mobil showroom'],
    coa: '734.00.00.000',
    name: '734.00.00.000 - Pre Delivery Inspection',
    activityCode: 'PDI',
    defaultDesc: 'Pengadaan BBM test drive & perlengkapan perawatan unit delivery PDI',
    score: '99%'
  },

  // Seragam & Cuci Wearpack (BAB 702)
  {
    trigger: ['cuci wearpack', 'laundry wearpack', 'cuci baju mekanik', 'laundry seragam', 'cuci seragam', 'laundry wearpack bengkel'],
    coa: '702.00.00.000',
    name: '702.00.00.000 - Uniform',
    activityCode: 'CUC',
    defaultDesc: 'Ongkos cuci & laundry wearpack mekanik bengkel service',
    score: '99%'
  },
  {
    trigger: ['seragam', 'wearpack', 'baju kerja', 'jahit seragam', 'baju mekanik', 'sepatu safety', 'helm kerja'],
    coa: '702.00.00.000',
    name: '702.00.00.000 - Uniform',
    activityCode: 'CUC',
    defaultDesc: 'Pengadaan seragam dinas & pakaian kerja staf operasional',
    score: '98%'
  },

  // Servis & Pemeliharaan Aset (AC / Gedung / Lift) (BAB 712)
  {
    trigger: ['servis ac', 'cuci ac', 'freon ac', 'perbaikan ac', 'jasa ac', 'perawatan ac', 'service ac', 'service genset', 'servis lift', 'perbaikan lift'],
    coa: '712.00.01.000',
    name: '712.00.01.000 - Service / Jasa (Pemeliharaan Aset)',
    activityCode: 'RPR',
    defaultDesc: 'Jasa servis berkala, cuci AC, & perbaikan instalasi kantor',
    contextTip: '💡 Konteks Pajak: Akun 712.00.01.000 (RPR) merupakan *Obyek PPh Pasal 23 atas jasa perawatan/perbaikan. Jika hanya membeli sparepart/material fisik tanpa ongkos kerja, gunakan akun 712.00.00.000 (MNB).',
    score: '99%'
  },
  {
    trigger: ['sparepart ac', 'filter genset', 'lampu showroom', 'cat tembok', 'material perbaikan gedung', 'kabel listrik', 'konektor', 'pipa air', 'saklar lampu'],
    coa: '712.00.00.000',
    name: '712.00.00.000 - Material & Bahan / Consumable Goods',
    activityCode: 'MNB',
    defaultDesc: 'Pembelian sparepart & material pemeliharaan gedung kantor cabang',
    score: '98%'
  },
  {
    trigger: ['cleaning service', 'kebersihan', 'sapu', 'pel', 'sabun cuci', 'cairan pembersih', 'karbol', 'plastik sampah', 'tisu toilet', 'wipol'],
    coa: '722.05.00.000',
    name: '722.05.00.000 - Cleaning Service Supplies',
    activityCode: 'CSE',
    defaultDesc: 'Pembelian perlengkapan kebersihan kantor & jasa cleaning service',
    score: '98%'
  },

  // Komunikasi & Internet Cabang (BAB 721)
  {
    trigger: ['internet', 'wifi', 'biznet', 'indihome', 'telkom', 'vpn', 'leased line', 'vsat', 'ip vpn', 'data cabang'],
    coa: '721.05.00.000',
    name: '721.05.00.000 - Internet & Data Communication',
    activityCode: 'WFI',
    defaultDesc: 'Pembayaran tagihan langganan internet bandwidth & jaringan cabang',
    score: '99%'
  },
  {
    trigger: ['telepon', 'pulsa', 'voip', 'tagihan telepon', 'pulsa sales', 'facsimile', 'fax', 'paket data dinas'],
    coa: '721.99.00.000',
    name: '721.99.00.000 - Telecommunication',
    activityCode: 'TEL',
    defaultDesc: 'Pembayaran tagihan telepon kabel PSTN & pulsa dinas operasional',
    score: '98%'
  },

  // Pengiriman & Ekspedisi (BAB 719 & 721)
  {
    trigger: ['towing', 'car carrier', 'ongkir mobil', 'kirim unit', 'stnk kirim', 'bbm kirim unit', 'ekspedisi unit', 'pengiriman unit'],
    coa: '719.02.00.000',
    name: '719.02.00.000 - Shipping',
    activityCode: 'SHP',
    defaultDesc: 'Biaya pengiriman unit kendaraan via towing / car carrier armada',
    score: '98%'
  },
  {
    trigger: ['kurir dokumen', 'jne', 'tiki', 'pos kilat', 'kirim berkas', 'dispatcher', 'ekspedisi spk', 'pos', 'jnt', 'sicepat'],
    coa: '721.04.00.000',
    name: '721.04.00.000 - Dispatcher',
    activityCode: 'DSP',
    defaultDesc: 'Biaya kurir ekspedisi pengiriman berkas kontrak & surat dinas cabang',
    score: '97%'
  },

  // Promosi & Pameran Mall (BAB 711 & 740)
  {
    trigger: ['pameran', 'booth mall', 'sewa stand pameran', 'bazaar', 'spg pameran', 'eo pameran', 'event showroom', 'sewa booth'],
    coa: '711.10.01.000',
    name: '711.10.01.000 - Advertising & Promotion - Service',
    activityCode: 'EXH',
    defaultDesc: 'Biaya sewa space booth pameran mall & event promosi penjualan',
    contextTip: '💡 Konteks Pajak: Sewa lokasi/space pameran mall merupakan *Obyek PPh Final Pasal 4(2) atau PPh 23 atas jasa EO pameran.',
    score: '98%'
  },
  {
    trigger: ['brosur', 'leaflet', 'spanduk', 'banner showroom', 'flyer', 'katalog', 'billboard', 'dekorasi showroom', 'banner', 'spanduk promo'],
    coa: '711.10.00.000',
    name: '711.10.00.000 - Advertising & Promotion',
    activityCode: 'ADV',
    defaultDesc: 'Pengadaan materi promosi brosur, leaflet & spanduk showroom',
    score: '98%'
  },
  {
    trigger: ['cashback', 'campaign marketing', 'promo cashback', 'subsidi sales'],
    coa: '740.08.03.000',
    name: '740.08.03.000 - Campaign Cashback',
    activityCode: 'CSH',
    defaultDesc: 'Realisasi program promo subsidi cashback penjualan kendaraan',
    score: '97%'
  },

  // Kompensasi Karyawan & Lembur (BAB 700 & 701)
  {
    trigger: ['lembur', 'overtime', 'uang lembur', 'upah lembur', 'lembur akhir bulan'],
    coa: '700.04.00.000',
    name: '700.04.00.000 - Overtime (Lembur)',
    activityCode: 'OVT',
    defaultDesc: 'Pembayaran kompensasi upah lembur karyawan operasional cabang',
    contextTip: '💡 Konteks Akun: Akun 700.04.00.000 (OVT) khusus untuk kompensasi upah lembur tunai (Obyek PPh 21). Jika pengeluaran berupa konsumsi/nasi kotak saat lembur, gunakan akun 701.02.00.000 (CAF).',
    score: '99%'
  },
  {
    trigger: ['gaji', 'salary', 'gaji pokok', 'upah staf', 'salaries'],
    coa: '700.01.00.000',
    name: '700.01.00.000 - Salaries',
    activityCode: 'SAL',
    defaultDesc: 'Pembayaran gaji pokok & upah bulanan karyawan cabang',
    score: '99%'
  },
  {
    trigger: ['tunjangan makan', 'meal allowance', 'uang makan'],
    coa: '700.02.05.000',
    name: '700.02.05.000 - Meal Allowance',
    activityCode: 'SAL',
    defaultDesc: 'Pembayaran tunjangan makan staf karyawan bulanan',
    score: '98%'
  },
  {
    trigger: ['tunjangan transport', 'transport allowance', 'ongkos transport'],
    coa: '700.02.03.000',
    name: '700.02.03.000 - Transportation Allowance',
    activityCode: 'SAL',
    defaultDesc: 'Pembayaran tunjangan transportasi staf dinas operasional',
    score: '97%'
  },
  {
    trigger: ['thr', 'hari raya', 'tunjangan hari raya'],
    coa: '700.06.00.000',
    name: '700.06.00.000 - T.H.R.',
    activityCode: 'THR',
    defaultDesc: 'Pembayaran tunjangan hari raya (THR) keagamaan staf cabang',
    score: '99%'
  },
  {
    trigger: ['bonus', 'insentif tahunan'],
    coa: '700.05.00.000',
    name: '700.05.00.000 - Bonus',
    activityCode: 'BON',
    defaultDesc: 'Pembayaran bonus tahunan & insentif kinerja karyawan',
    score: '98%'
  },

  // Sewa & Gedung Cabang (BAB 730)
  {
    trigger: ['sewa gedung', 'sewa ruko', 'sewa kantor', 'perpanjangan sewa gedung'],
    coa: '730.01.00.000',
    name: '730.01.00.000 - Building (Sewa Gedung/Ruko)',
    activityCode: 'BLD',
    defaultDesc: 'Pembayaran biaya sewa gedung kantor / ruko pos cabang',
    contextTip: '💡 Konteks Pajak: Sewa tanah & bangunan adalah *Obyek PPh Final Pasal 4(2) sebesar 10%. Wajib lampirkan bukti potong PPh.',
    score: '98%'
  },
  {
    trigger: ['sewa fotocopy', 'rental fotocopy', 'sewa printer', 'mesin fotocopy'],
    coa: '730.04.00.000',
    name: '730.04.00.000 - Office Equipment (Sewa Alat Kantor)',
    activityCode: 'OFE',
    defaultDesc: 'Biaya sewa rental mesin fotocopy & peralatan kantor cabang',
    score: '98%'
  },

  // Keamanan & Ketertiban Cabang (BAB 732)
  {
    trigger: ['security', 'satpam', 'keamanan', 'iuran keamanan', 'seragam satpam', 'pos satpam'],
    coa: '732.00.00.000',
    name: '732.00.00.000 - Security',
    activityCode: 'SEC',
    defaultDesc: 'Biaya jasa petugas keamanan pos satpam & retribusi keamanan cabang',
    score: '98%'
  },

  // Kesejahteraan & Medis (BAB 701)
  {
    trigger: ['p3k', 'obat', 'klinik', 'vitamin', 'vaksin', 'kotak p3k'],
    coa: '701.03.01.000',
    name: '701.03.01.000 - First Aid Medical (P3K)',
    activityCode: 'MED',
    defaultDesc: 'Pengadaan obat-obatan kotak P3K & suplemen kesehatan staf kantor',
    score: '98%'
  },
  {
    trigger: ['kacamata', 'reimburse kacamata', 'lensa kacamata'],
    coa: '701.05.00.000',
    name: '701.05.00.000 - Glasses/Spectacles',
    activityCode: 'GLS',
    defaultDesc: 'Klaim bantuan penggantian lensa & kacamata kerja karyawan',
    score: '98%'
  }
];

// Helper: dapatkan activityCode default berdasarkan akun atau query
function getDefaultActivityCode(code, name = '', query = '') {
  const c = String(code || '').trim();
  const q = String(query || '').toLowerCase();
  const n = String(name || '').toLowerCase();

  // 1. Cek dari intent match
  for (const item of intentKeywords) {
    if (item.coa === c && item.activityCode) {
      if (q && Array.isArray(item.trigger)) {
        if (item.trigger.some(t => q.includes(t) || t.includes(q))) {
          return item.activityCode;
        }
      }
    }
  }

  // 2. Cek keyword khusus di query
  if (q.includes('galon') || q.includes('snack') || q.includes('makan') || q.includes('pantry')) {
    return q.includes('tamu') || q.includes('customer') || q.includes('lounge') ? 'SWD' : 'CAF';
  }
  if (q.includes('genset') || q.includes('solar genset')) return 'GNS';
  if (q.includes('tol') || q.includes('parkir')) return 'TOL';
  if (q.includes('bbm') || q.includes('bensin') || q.includes('pertamax')) {
    return q.includes('test drive') || q.includes('pdi') ? 'PDI' : 'FUL';
  }
  if (q.includes('cuci ac') || q.includes('servis') || q.includes('perbaikan')) return 'RPR';
  if (q.includes('cuci wearpack') || q.includes('laundry') || q.includes('seragam')) return 'CUC';
  if (q.includes('cleaning') || q.includes('kebersihan')) return 'CSE';
  if (q.includes('atk') || q.includes('kertas') || q.includes('pulpen')) return 'ATK';
  if (q.includes('cetak') || q.includes('spk')) return 'CTK';
  if (q.includes('wifi') || q.includes('internet')) return 'WFI';
  if (q.includes('telp') || q.includes('telepon') || q.includes('pulsa')) return 'TEL';
  if (q.includes('towing') || q.includes('kirim unit')) return 'SHP';
  if (q.includes('kurir') || q.includes('pos') || q.includes('jne')) return 'DSP';
  if (q.includes('pameran') || q.includes('mall') || q.includes('booth')) return 'EXH';
  if (q.includes('iklan') || q.includes('brosur') || q.includes('banner')) return 'ADV';
  if (q.includes('satpam') || q.includes('security')) return 'SEC';
  if (q.includes('sewa gedung') || q.includes('ruko')) return 'BLD';
  if (q.includes('fotocopy') || q.includes('rental')) return 'OFE';

  // 3. Fallback berdasarkan prefix akun COA
  if (c.startsWith('720.01')) return 'PLN';
  if (c.startsWith('720.02')) return 'PAM';
  if (c.startsWith('720.03')) return 'GAS';
  if (c.startsWith('701.02')) return 'CAF';
  if (c.startsWith('711.12')) return 'SWD';
  if (c.startsWith('702')) return 'CUC';
  if (c.startsWith('712.00.01')) return 'RPR';
  if (c.startsWith('712.00.00')) return 'MNB';
  if (c.startsWith('713')) return 'FUL';
  if (c.startsWith('719')) return 'SHP';
  if (c.startsWith('721.04')) return 'DSP';
  if (c.startsWith('721.05')) return 'WFI';
  if (c.startsWith('721')) return 'TEL';
  if (c.startsWith('722.06')) return 'ATK';
  if (c.startsWith('722.05')) return 'CSE';
  if (c.startsWith('722.01')) return 'CTK';
  if (c.startsWith('728')) return 'MAT';
  if (c.startsWith('730.01')) return 'BLD';
  if (c.startsWith('730.04')) return 'OFE';
  if (c.startsWith('732')) return 'SEC';
  if (c.startsWith('734')) return 'PDI';
  if (c.startsWith('740')) return 'CSH';
  if (c.startsWith('700.04')) return 'OVT';
  if (c.startsWith('700.01')) return 'SAL';
  if (c.startsWith('700.06')) return 'THR';
  if (c.startsWith('700.05')) return 'BON';
  if (c.startsWith('701.03')) return 'MED';
  if (c.startsWith('701.05')) return 'GLS';

  return 'OPX';
}

// Attach to window namespace for compatibility
window.astraCoaDatabase = astraCoaDatabase;
window.astraCoaFlatDatabase = astraCoaFlatDatabase;
window.intentKeywords = intentKeywords;
window.getDefaultActivityCode = getDefaultActivityCode;
