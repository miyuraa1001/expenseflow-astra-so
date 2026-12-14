# LAPORAN PRAKTIK KERJA LAPANGAN (PKL)

---

## HALAMAN JUDUL

**PERANCANGAN DAN IMPLEMENTASI APLIKASI PROGRESSIVE WEB APP (PWA) "EXPENSEFLOW" SEBAGAI INTERNAL KNOWLEDGE WORKSPACE REFERENSI COA OPEX, STANDAR TEKS BPH, DAN PANDUAN PAJAK UU HPP**

**Studi Kasus: PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung**

---

Disusun untuk memenuhi salah satu syarat kelulusan mata kuliah / program Praktik Kerja Lapangan (PKL)

**Disusun Oleh:**
- Nama : `[Isi Nama Lengkap Anda]`
- NIM / NIS : `[Isi NIM / NIS Anda]`
- Program Studi / Jurusan : `[Isi Program Studi / Jurusan]`
- Institusi / Sekolah : `[Isi Nama Kampus / SMK]`

**Lokasi Praktik Kerja Lapangan:**
PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung

**Tahun `[Isi Tahun]`**

---

## LEMBAR PENGESAHAN

Laporan Praktik Kerja Lapangan (PKL) dengan judul **"Perancangan dan Implementasi Aplikasi Progressive Web App (PWA) 'ExpenseFlow' sebagai Internal Knowledge Workspace Referensi COA OPEX, Standar Teks BPH, dan Panduan Pajak UU HPP pada PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung"** telah diperiksa dan disahkan pada:

Hari / Tanggal : `[Isi Hari, Tanggal Bulan Tahun]`

| Pembimbing Lapangan (Instansi) | Dosen / Guru Pembimbing |
| :---: | :---: |
| <br><br><br> | <br><br><br> |
| **`[Nama Pembimbing Lapangan]`**<br>Jabatan: `[Jabatan / ADH / PIC]` | **`[Nama Dosen / Guru Pembimbing]`**<br>NIP/NIDN: `[NIP / NIDN]` |

Mengetahui,
Kepala Cabang / Ketua Program Studi

<br><br>

**`[Nama Pejabat Berwenang]`**

---

## KATA PENGANTAR

Puji syukur ke hadirat Tuhan Yang Maha Esa atas rahmat dan karunia-Nya sehingga penulis dapat menyelesaikan pelaksanaan Praktik Kerja Lapangan (PKL) serta menyusun laporan akhir dengan judul **"Perancangan dan Implementasi Aplikasi Progressive Web App (PWA) 'ExpenseFlow' sebagai Internal Knowledge Workspace Referensi COA OPEX, Standar Teks BPH, dan Panduan Pajak UU HPP pada PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung"**.

Laporan ini disusun berdasarkan kegiatan observasi, analisis kebutuhan operasional administrasi keuangan, perancangan sistem, implementasi aplikasi, serta pengujian perangkat lunak yang dilakukan penulis selama masa PKL. Aplikasi **ExpenseFlow** dikembangkan untuk membantu karyawan operasional dan tim administrasi cabang dalam mencari nomor akun *GL Account* secara cepat, menyusun format teks **Bukti Pengeluaran Harian (BPH)** sesuai standar resmi **TAB – Budget (ADH Meeting 2024)**, memahami perlakuan pemotongan **Pajak Penghasilan (PPh) sesuai UU HPP**, serta menyimpan template teks BPH pribadi yang tersinkron antar perangkat.

Penulis menyampaikan terima kasih yang sebesar-besarnya kepada:
1. Pimpinan dan seluruh jajaran manajemen **PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung** yang telah memberikan kesempatan melaksanakan PKL.
2. Pembimbing Lapangan beserta seluruh tim Finance & Administration atas bimbingan, masukan teknis terkait standar COA OPEX SO 2021, format BPH, dan panduan perpajakan.
3. Dosen/Guru Pembimbing serta civitas akademika atas arahan dalam penyusunan laporan ini.
4. Keluarga dan rekan-rekan yang senantiasa memberikan dukungan moral dan teknis.

Penulis menyadari bahwa laporan ini masih memiliki ruang untuk penyempurnaan. Oleh karena itu, kritik dan saran yang membangun sangat diharapkan. Semoga laporan dan aplikasi ini dapat memberikan manfaat nyata bagi operasional perusahaan dan referensi akademik di masa mendatang.

Bandar Lampung, `[Tanggal Bulan Tahun]`

Penulis

---

## DAFTAR ISI

- **HALAMAN JUDUL**
- **LEMBAR PENGESAHAN**
- **KATA PENGANTAR**
- **DAFTAR ISI**
- **BAB I PENDAHULUAN**
  - 1.1 Latar Belakang
  - 1.2 Rumusan Masalah
  - 1.3 Batasan Masalah
  - 1.4 Tujuan Kegiatan PKL
  - 1.5 Manfaat Kegiatan PKL
  - 1.6 Sistematika Penulisan
- **BAB II GAMBARAN UMUM PERUSAHAAN DAN LANDASAN TEORI**
  - 2.1 Profil Singkat Instansi (Astra Daihatsu Lampung)
  - 2.2 Konteks Operasional COA OPEX SO 2021 dan Standar Teks BPH
  - 2.3 Panduan Perpajakan UU HPP (PPh Pasal 21, 23, dan 4 Ayat 2 Final)
  - 2.4 Landasan Teori Teknologi (PWA, Serverless Proxy, Google Apps Script, RBAC, HMAC-SHA256)
- **BAB III ANALISIS DAN PERANCANGAN SISTEM**
  - 3.1 Analisis Sistem Berjalan
  - 3.2 Analisis Sistem Usulan
  - 3.3 Perancangan Arsitektur dan Alur Kerja (Flowchart & Sequence Diagram)
  - 3.4 Perancangan Basis Data (7 Sheet Google Sheets)
  - 3.5 Perancangan Hak Akses (RBAC) dan Keamanan
  - 3.6 Perancangan Antarmuka Pengguna (UI/UX)
- **BAB IV IMPLEMENTASI DAN PENGUJIAN SISTEM**
  - 4.1 Lingkungan Pengembangan
  - 4.2 Implementasi Backend (`kode.gs`, `api/auth.js`, `api/proxy.js`)
  - 4.3 Implementasi Frontend Modular & Fitur Utama
  - 4.4 Pengujian Sistem (*Black-Box Testing*, RBAC, & Multi-Device Sync)
  - 4.5 Evaluasi Hasil Implementasi
- **BAB V PENUTUP**
  - 5.1 Kesimpulan
  - 5.2 Saran Pengembangan Lanjutan
- **DAFTAR PUSTAKA**
- **LAMPIRAN**

---

## BAB I — PENDAHULUAN

### 1.1 Latar Belakang
Dalam operasional harian cabang otomotif seperti **PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung**, pencatatan biaya operasional (*Operating Expenses* / OPEX) merupakan aktivitas rutin yang sangat krusial. Setiap transaksi pengeluaran operasional yang diinput ke sistem SAP melalui **Bukti Pengeluaran Harian (BPH)** wajib menggunakan nomor akun **General Ledger (GL Account)** 11 digit yang tepat sesuai standar **COA OPEX SO 2021**, mengikuti format penulisan teks BPH 9 karakter awalan (`XXXXX-YYY Deskripsi Aktivitas`) sesuai ketetapan **TAB – Budget (ADH Meeting 2024)**, serta memperhatikan potensi pemotongan pajak penghasilan berdasarkan **Undang-Undang Harmonisasi Peraturan Perpajakan (UU HPP)**.

Berdasarkan hasil observasi selama Praktik Kerja Lapangan (PKL), pengelolaan referensi akun COA dan standar teks BPH sebelumnya masih bergantung pada dokumen spreadsheet/Excel statis. Kondisi tersebut menimbulkan beberapa kendala operasional:
1. **Waktu pencarian lambat**: Karyawan harus membuka file Excel berukuran besar dan mencari secara manual di antara 373 pola biaya yang tersebar di 37 GL Account dan 21 BAB.
2. **Tingginya risiko kesalahan penulisan format BPH**: Terjadi kesalahan penggunaan huruf `O` alih-alih angka nol (`0`), kode aktivitas (`YYY`) yang tidak sesuai kamus resmi, atau penulisan deskripsi yang tidak seragam.
3. **Keraguan identifikasi pajak PPh**: Tidak tersedianya alat bantu cepat untuk melihat kategori pajak (*Potensi PPh 23*, *PPh 21*, *PPh 4(2) Final*, atau *Non-Objek PPh*) sekaligus menghitung estimasi potongan PPh secara instan.
4. **Pengulangan pekerjaan rutin**: Staf cabang harus mengetik ulang teks BPH rutin setiap bulan karena belum ada penyimpanan catatan dan template BPH pribadi yang tersinkron antara perangkat laptop dan ponsel.
5. **Risiko keamanan & tata kelola data**: File referensi yang tersebar berisiko mengalami perbedaan versi (*version mismatch*) dan perubahan tidak terkontrol apabila tidak ada pemisahan peran antara **Administrator** dan **Pengguna Operasional**.

Untuk menjawab permasalahan tersebut, penulis merancang dan membangun aplikasi **ExpenseFlow — Internal Knowledge Workspace**, sebuah **Progressive Web App (PWA)** lintas perangkat (Windows, Android, iOS) yang terintegrasi secara *real-time* dengan **Google Sheets** melalui arsitektur keamanan berlapis (**Vercel Serverless Proxy + Google Apps Script**).

### 1.2 Rumusan Masalah
1. Bagaimana merancang aplikasi pencarian referensi COA OPEX, kode aktivitas `YYY`, dan panduan pajak UU HPP yang cepat, akurat, dan mudah diakses dari desktop maupun ponsel?
2. Bagaimana membangun generator teks BPH yang memvalidasi struktur standar 9 karakter (`XXXXX-YYY Deskripsi`), mencegah kesalahan angka nol (`0`) vs huruf `O`, serta menyediakan referensi contoh BPH riil?
3. Bagaimana menerapkan autentikasi berbasis **NPK Karyawan** dengan kontrol hak akses **Role-Based Access Control (RBAC)** agar hanya Administrator yang dapat mengubah data Master sementara pengguna biasa tetap dapat menyimpan catatan dan template BPH pribadi yang tersinkron antar perangkat?

### 1.3 Batasan Masalah
1. Aplikasi difokuskan sebagai *Internal Knowledge Workspace* referensi COA OPEX SO 2021 (BAB 700, 710, 720), generator teks BPH, simulasi estimasi PPh UU HPP, dan catatan pribadi per NPK — bukan sebagai pengganti sistem ERP/SAP untuk *posting* jurnal keuangan.
2. Database utama menggunakan Google Sheets yang diakses melalui Google Apps Script (`kode.gs`) dan dilindungi oleh Vercel Serverless Functions (`/api/auth` dan `/api/proxy`).
3. Validasi akses menggunakan data NPK aktif pada sheet `Master_Karyawan` tanpa mengekspos daftar karyawan ke sisi klien (*browser*).

### 1.4 Tujuan Kegiatan PKL
1. Menganalisis alur pencarian COA, penyusunan teks BPH, dan pemeriksaan pajak operasional di Astra Daihatsu Lampung.
2. Merancang dan mengimplementasikan aplikasi PWA **ExpenseFlow** yang responsif, mendukung mode *offline-first* (cache lokal), serta memiliki tampilan seragam di desktop dan mobile.
3. Menerapkan mekanisme autentikasi NPK persisten 30 hari, RBAC Admin vs User, serta sinkronisasi cloud catatan pribadi per NPK (`User_Notes`).
4. Melakukan pengujian fungsional (*Black-Box Testing*) untuk memastikan seluruh fitur berjalan sesuai kebutuhan operasional.

### 1.5 Manfaat Kegiatan PKL
- **Bagi Perusahaan**: Mempercepat proses penyusunan BPH di SAP, meminimalkan kesalahan akun GL dan format teks BPH, meningkatkan kepatuhan identifikasi pajak PPh UU HPP, serta menjaga keutuhan Master Data melalui kontrol Admin dan jejak audit.
- **Bagi Karyawan Operasional**: Mempermudah akses kamus COA dari laptop maupun HP, serta menyediakan tempat penyimpanan template BPH pribadi siap 1-klik salin yang tersinkron antar perangkat.
- **Bagi Penulis**: Memberikan pengalaman langsung dalam rekayasa perangkat lunak *full-stack serverless*, penerapan keamanan web modern (HMAC-SHA256, RBAC, Proxy), dan penyelesaian masalah bisnis nyata di lingkungan perusahaan otomotif.

### 1.6 Sistematika Penulisan
Laporan ini terdiri dari lima bab: **Bab I Pendahuluan**, **Bab II Gambaran Umum Perusahaan dan Landasan Teori**, **Bab III Analisis dan Perancangan Sistem**, **Bab IV Implementasi dan Pengujian Sistem**, dan **Bab V Penutup**, dilengkapi Daftar Pustaka dan Lampiran.

---

## BAB II — GAMBARAN UMUM PERUSAHAAN DAN LANDASAN TEORI

### 2.1 Profil Singkat Instansi
**PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung** merupakan cabang operasional penjualan, layanan purna jual (*service*), dan suku cadang (*spare parts*) resmi kendaraan Daihatsu di wilayah Lampung di bawah naungan PT Astra International Tbk. Dalam mendukung kegiatan penjualan dan purna jual di berbagai outlet/unit kerja (*V Outlet*, *V Outlet non BA*, *DSP*, *SSP*, *DMS*), divisi Finance & Administration (ADH) mengelola administrasi pengeluaran operasional cabang secara tertib sesuai standar korporasi Astra.

### 2.2 Konteks Operasional COA OPEX SO 2021 dan Standar Teks BPH
1. **Chart of Accounts (COA) OPEX SO 2021**:
   - Kelompok akun biaya operasional (*Operating Expenses*) yang diklasifikasikan ke dalam 3 kelompok besar (**21 BAB**, **37 GL Account 11 digit**, **373 pola biaya**):
     - **BAB 700 — Employee Expense**: biaya gaji, lembur, kafetaria, pelatihan, dan kesejahteraan karyawan.
     - **BAB 710 — Selling Expense**: biaya promosi, pameran, *customer lounge*, BBM operasional, pengiriman suku cadang, dan pemeliharaan aset penjualan.
     - **BAB 720 — General & Administration**: biaya listrik, air, internet, ATK, kebersihan, sewa, dan operasional umum kantor.
2. **Standar Penulisan Teks BPH (TAB – Budget / ADH Meeting 2024)**:
   - Format wajib: **`XXXXX-YYY Deskripsi Aktivitas`**
   - **`XXXXX`** (5 karakter): Kode **Sub Profit Center (SPC)** resmi, seperti `V000X` (V Outlet), `V001X` (V Outlet non BA), `SP22X` (DSP), `SSP01` (SSP), dan `DMS01` (DMS). Wajib menggunakan angka nol (`0`), bukan huruf `O`.
   - **`-`** (1 karakter): Tanda hubung pemisah.
   - **`YYY`** (3 karakter): **Kode Aktivitas Resmi** dari kamus 88 kode (misal `CAF` untuk Cafeteria, `CUC` untuk Cuci/Laundry, `MET` untuk Meeting, `SHP` untuk Shipping, `PLN` untuk Listrik, `RPR` untuk Repair).
   - **`Deskripsi Aktivitas`**: Uraian singkat, jelas, dan informatif (mencakup kegiatan, cabang/lokasi, serta periode bulan/tahun).

### 2.3 Panduan Perpajakan UU HPP
Sesuai Undang-Undang Nomor 7 Tahun 2021 tentang Harmonisasi Peraturan Perpajakan (UU HPP), setiap pola biaya di ExpenseFlow dipetakan ke kategori `Tax_Flag` berikut:
- **`POTENSI_PPH_23`**: Jasa teknik, manajemen, kebersihan, servis/perawatan, sewa aset selain tanah/bangunan — tarif umum **2% × DPP (Bruto)** bagi penyedia jasa ber-NPWP.
- **`POTENSI_PPH_21`**: Pembayaran imbalan jasa/honorarium kepada orang pribadi (bukan badan usaha) — perhitungan berbasis tarif Pasal 17 UU HPP (`5% × 50% Bruto` = efektif `2,5%` pada lapisan pertama).
- **`POTENSI_PPH_4_2`**: Sewa tanah dan/atau bangunan serta jasa konstruksi — tarif **PPh Final 10% × Bruto** (untuk sewa tanah/bangunan).
- **`NON_OBJEK_PPH`**: Pembelian barang murni tanpa unsur jasa, iuran resmi pemerintah, utilitas tertentu, atau biaya kesejahteraan internal yang tidak termasuk objek pemotongan PPh.

### 2.4 Landasan Teori Teknologi
1. **Progressive Web App (PWA)**: Teknologi web modern yang menggabungkan fleksibilitas aplikasi web dengan pengalaman layaknya aplikasi *native* (dapat di-install di Home Screen Android/Windows, berjalan dalam mode *standalone*, serta memiliki *Service Worker* untuk caching dan akses cepat).
2. **Serverless Architecture (Vercel Functions)**: Model komputasi *cloud* di mana fungsi backend (`api/auth.js` dan `api/proxy.js`) dieksekusi sesuai permintaan (*on-demand*) untuk menyembunyikan kredensial sensitif dan menegakkan autentikasi tanpa pengelolaan server fisik.
3. **Google Apps Script (GAS)**: Platform *scripting* berbasis JavaScript V8 milik Google Workspace yang memungkinkan Google Sheets berfungsi sebagai REST API (`doGet` & `doPost`) dengan penguncian konkurensi (`LockService`).
4. **HMAC-SHA256 & Role-Based Access Control (RBAC)**: Mekanisme tanda tangan kriptografis untuk menjamin integritas token sesi (`HttpOnly Cookie` & `Bearer Token`) serta pembatasan hak aksi berdasarkan peran (`admin` vs `member`) pada seluruh lapisan sistem.

---

## BAB III — ANALISIS DAN PERANCANGAN SISTEM

### 3.1 Analisis Sistem Berjalan vs Sistem Usulan

| Aspek | Sistem Berjalan (Sebelum ExpenseFlow) | Sistem Usulan (ExpenseFlow PWA) |
| :--- | :--- | :--- |
| **Media Referensi** | File Excel statis dikirim manual | Aplikasi PWA terpusat sinkron real-time dengan Google Sheets |
| **Pencarian COA** | Scroll & `Ctrl+F` manual di spreadsheet | Smart Search instan (`Ctrl+K`) multi-atribut dengan *relevance scoring* |
| **Penyusunan BPH** | Ketik manual di SAP, rawan salah format & typo `0` vs `O` | BPH Generator 9-karakter otomatis + validasi nol/O + tombol `Pakai Contoh` |
| **Cek Pajak PPh** | Bertanya manual ke tim Tax/ADH | Panduan Pajak UU HPP terintegrasi + Simulasi hitung PPh instan di panel detail |
| **Template BPH Rutin** | Mengetik ulang tiap bulan / simpan di Notepad lokal | Menu **Notes & Template BPH Pribadi** 1-klik salin, terisolasi per NPK & sinkron cloud |
| **Kontrol Master Data** | Rawan diedit sembarang pihak & beda versi | RBAC berlapis (hanya Admin boleh ubah Master) + Audit Log `Log_Kontribusi_BPH` |

### 3.2 Perancangan Arsitektur & Alur Autentikasi

```mermaid
sequenceDiagram
    actor User as Karyawan (Browser / PWA)
    participant Auth as Vercel /api/auth.js
    participant Proxy as Vercel /api/proxy.js
    participant GAS as Apps Script (kode.gs)
    participant Sheet as Google Sheets

    User->>Auth: POST /api/auth { action: LOGIN_NPK, npk }
    Auth->>GAS: POST AUTH_NPK_LOGIN (+ GAS_SECRET_TOKEN)
    GAS->>Sheet: Cek NPK & STATUS=AKTIF di Master_Karyawan
    Sheet-->>GAS: Valid (role: admin/member, scopeId)
    GAS-->>Auth: authenticated: true + gasSessionToken
    Auth-->>User: Set-Cookie (HttpOnly HMAC 30 hari) + sessionToken Bearer

    User->>Proxy: GET /api/proxy?action=GET_ALL (Cookie + Bearer)
    Proxy->>Proxy: Verifikasi HMAC Sesi
    Proxy->>GAS: GET GET_ALL (+ GAS_SECRET_TOKEN)
    GAS->>Sheet: Baca Master GL, Kode YYY, Tax Rules, SPC, Log
    Sheet-->>User: Snapshot Database Real-Time

    User->>Proxy: POST /api/proxy { action: SAVE_USER_NOTES, notes }
    Proxy->>Proxy: Inject scopeId dari Sesi Terverifikasi (Anti-Spoof)
    Proxy->>GAS: POST SAVE_USER_NOTES
    GAS->>Sheet: Update hanya baris milik scopeId pada User_Notes
    Sheet-->>User: Catatan tersinkron ke Cloud
```

### 3.3 Perancangan Basis Data (7 Sheet Google Sheets)
Basis data dirancang pada satu dokumen Google Sheets yang terbagi menjadi 7 sheet fungsional:
1. **`Master GL Reference`** (18 kolom `A–R`): Menyimpan 373 pola biaya lengkap dengan kolom pajak UU HPP (`Tax_Flag`, `Jenis_Pajak`, `Tarif_Persentase`, `Rumus_Cara_Hitung`, `Langkah_Pemotongan`, `Dasar_Hukum`).
2. **`Referensi Kode Aktivitas`**: Menyimpan 88+ kode `YYY` resmi beserta deskripsi dan contoh pemakaian.
3. **`Tax_Rules_UU_HPP`**: Tabel master aturan perpajakan untuk tab *Pajak UU HPP* dan kalkulator simulasi PPh.
4. **`Log_Kontribusi_BPH`**: Mencatat seluruh aksi perubahan data master (*timestamp*, jenis aksi, target, ringkasan, nama & NPK admin).
5. **`Master_Karyawan`**: Tabel validasi akses internal (`NPK`, `STATUS`, `AKSES`).
6. **`Master_SPC`**: Tabel dinamis tambahan jenis Sub Profit Center resmi yang dikelola oleh Admin (dibuat otomatis oleh script).
7. **`User_Notes`**: Tabel penyimpanan catatan & template BPH pribadi per karyawan yang dipisahkan menggunakan kolom `Scope_ID` (dibuat otomatis oleh script).

### 3.4 Perancangan Keamanan & RBAC
1. **Proteksi Kredensial**: File `kode.gs` dan dataset perusahaan dimasukkan ke `.gitignore`. Kredensial produksi (`GAS_WEBAPP_URL`, `GAS_SECRET_TOKEN`, `AUTH_SESSION_SECRET`) hanya disimpan di Vercel Environment Variables.
2. **Sesi Persisten 30 Hari & Anti-Logout Palsu**: Menggunakan kombinasi Cookie `HttpOnly` bertanda tangan `HMAC-SHA256` dengan *sliding refresh* 30 hari serta cadangan header `Authorization: Bearer` agar sesi tetap stabil di PWA Android maupun Desktop. Pencabutan paksa hanya terjadi jika admin menonaktifkan NPK (`NPK_INACTIVE`).
3. **Penegakan RBAC 3 Lapis**:
   - *Layer UI* (`auth.js`): menyembunyikan tombol mutasi Master (`data-admin-only="true"`) untuk peran `member`.
   - *Layer Edge Proxy* (`api/proxy.js`): menolak aksi mutasi Master dari non-admin dengan HTTP `403 Forbidden`.
   - *Layer Backend* (`kode.gs`): memvalidasi ulang `auth.role === "admin"` sebelum mengizinkan penulisan ke sheet Master.

### 3.5 Perancangan Antarmuka Pengguna (UI/UX)
- **Dual-Theme Design System**:
  - **Midnight Dark**: Canvas `#0B1220`, Card `#172338`, Elevated `#1F2F4A`, Border `#334766`, Accent `#2563EB`.
  - **Arctic Light**: Canvas `#E4ECF7`, Card `#FFFFFF`, Elevated `#F1F5F9`, Border `#CBD5E1`, Primary `#2563EB`.
- **Navigasi Adaptif**: Desktop menggunakan *Collapsible Sidebar* + *Scroll-Reactive Glassmorphism Top Bar*; Mobile menggunakan *Floating Glassmorphism Bottom Navbar* dengan tombol utama *Cari Akun* di tengah.
- **Komponen Seragam**: Seluruh dropdown `<select>` bawaan sistem operasi digantikan oleh **Custom Dropdown ExpenseFlow** yang seragam di Android, iOS, dan Windows serta otomatis menutup saat berpindah menu.

---

## BAB IV — IMPLEMENTASI DAN PENGUJIAN SISTEM

### 4.1 Lingkungan Pengembangan
- **Bahasa Pemrograman**: HTML5, CSS3, JavaScript (ES6+ Vanilla Modular & Node.js Serverless), Google Apps Script (V8 Runtime).
- **Styling & Ikon**: Tailwind CSS (precompiled `tailwind.min.css`), Custom Design System (`css/style.css`), Lucide Icons.
- **Infrastruktur & Hosting**: GitHub (Version Control), Vercel (Frontend Hosting + Serverless API), Google Workspace (Google Sheets + Apps Script).
- **Perangkat Pengujian**: Desktop Windows (Chrome/Edge PWA) dan Smartphone Android (Chrome PWA).

### 4.2 Ringkasan Implementasi Modul Utama

| Modul / File | Peran Utama dalam Sistem |
| :--- | :--- |
| `kode.gs` | Backend REST API (`doGet`/`doPost`), manajemen sesi NPK, RBAC, pengelola 7 sheet Google Sheets (`Master GL`, `YYY`, `Tax_Rules`, `Log`, `Karyawan`, `Master_SPC`, `User_Notes`). |
| `api/auth.js` & `api/proxy.js` | Vercel Serverless Endpoints untuk autentikasi HMAC-SHA256 30 hari, *rate-limiting*, penegakan RBAC, dan penyuntikan `scopeId` anti-spoofing. |
| `js/app.js` | Router SPA (`switchView`), inisialisasi siklus hidup aplikasi, dan pintasan keyboard (`Ctrl+K`, `/`, `D/K/N`, `[`, `Esc`). |
| `js/modules/auth.js` & `storage.js` | Gerbang login NPK, penyimpanan sesi ganda (Cookie + Bearer), dan isolasi `localStorage` berbasis `scopeId`. |
| `js/modules/api.js` | Sinkronisasi data Master COA secara real-time, pengiriman mutasi Admin, serta sinkronisasi cloud & penggabungan otomatis (*smart merge*) `User_Notes`. |
| `js/modules/dashboard.js` | Render 3D Hero, ringkasan metrik, Quick Reference yang dapat dikustomisasi, Account Directory, My Workspace, dan Daily Work Journal. |
| `js/modules/coa.js` | Halaman Book Master COA (5 tab, toggle Kartu/Tabel mobile dengan GL sticky, Detail Drawer, dan Simulasi Potong PPh UU HPP). |
| `js/modules/search.js` | Smart Search instan dan BPH Generator 9-karakter dengan dukungan SPC aktual (`V000X`, `V001X`, `SP22X`, dll.) dan fitur `Pakai Contoh` BPH Riil. |
| `js/modules/notes.js` | Pengelola catatan pribadi, pengingat tanggal, kolom khusus `Teks BPH Pribadi` + tombol 1-klik `Salin BPH`, filter `Template BPH`, dan sync cloud otomatis. |
| `js/modules/settings.js` | Halaman Setting Desktop 2-kolom & Mobile Grouped List, pengaturan tema/densitas/performa, default SPC, serta pengelolaan `Master_SPC` khusus Admin. |
| `js/modules/utils.js` | Engine tema, kalkulator PPh UU HPP, **Custom Dropdown Enhancer** seragam lintas OS, dan efek glassmorphism scroll pada Top Bar. |
| `sw.js`, `manifest.json`, `pwa.js` | Caching offline App Shell, instalasi PWA Desktop & Mobile, dan manajemen pembaruan versi aplikasi. |

### 4.3 Pengujian Sistem (*Black-Box Testing*)

| No | Skenario Pengujian | Input / Aksi | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | Login NPK Valid (`ADMIN` / `USER`) | Memasukkan NPK aktif di `Master_Karyawan` | Masuk ke Dashboard, sesi tersimpan 30 hari, role sesuai `AKSES` | Sesuai | **PASS** |
| 2 | Login NPK Tidak Terdaftar / Nonaktif | Memasukkan NPK salah atau `STATUS=NONAKTIF` | Akses ditolak dengan pesan generik, *rate-limit* aktif setelah 6 gagal | Sesuai | **PASS** |
| 3 | Persistensi Sesi PWA | Menutup penuh PWA di HP/Desktop lalu membuka ulang | Akun tetap login tanpa diminta input NPK ulang | Sesuai | **PASS** |
| 4 | Isolasi RBAC Pengguna Biasa (`USER`) | Login sebagai `USER`, buka Book & Setting | Tombol Tambah/Edit Master & Tambah SPC tersembunyi; API mutasi ditolak `403` | Sesuai | **PASS** |
| 5 | Hak Akses Admin (`ADMIN`) | Login sebagai `ADMIN`, tambah/edit pola BPH & tambah SPC | Data tersimpan ke Google Sheets & tercatat di `Log_Kontribusi_BPH` | Sesuai | **PASS** |
| 6 | Smart Search & BPH Generator | Cari "Makan Lembur" → buka BPH Generator → pilih `V000X` → klik `Pakai Contoh` → `Salin Text BPH` | Deskripsi terisi dari Contoh BPH Riil, validasi 9-char lolos, teks BPH tersalin | Sesuai | **PASS** |
| 7 | Proteksi Nol (`0`) vs Huruf `O` | Mengetik `VOOOX` pada input Sub Profit Center | Validasi menolak & menampilkan peringatan gunakan angka nol (`0`) | Sesuai | **PASS** |
| 8 | Simulasi Pajak UU HPP | Buka Detail Akun kategori `POTENSI_PPH_23`, masukkan DPP `Rp 5.000.000` | Menampilkan PPh 23 `2%` = `Rp 100.000` dan bersih `Rp 4.900.000` | Sesuai | **PASS** |
| 9 | Notes & Template BPH Pribadi | Klik `Simpan ke Notes` dari Book → ubah cabang/bulan → simpan → klik `Salin BPH` | Teks BPH pribadi tersimpan, muncul di filter `Template BPH`, tersalin 1-klik | Sesuai | **PASS** |
| 10 | Cloud Sync Notes Lintas Perangkat | Buat catatan di Laptop → login NPK yang sama di HP | Catatan & Template BPH otomatis muncul di HP via sheet `User_Notes` | Sesuai | **PASS** |
| 11 | Custom Dropdown & Auto-Close | Buka filter Pajak di Book → langsung klik tab Dashboard | Dropdown tampil seragam (bukan native OS) dan otomatis tertutup saat pindah menu | Sesuai | **PASS** |
| 12 | Tema Midnight Dark & Arctic Light | Beralih tema dari tombol Top Bar & menu Setting Appearance | Seluruh card, kontras latar, ikon bulan Indigo, dan glassmorphism tampil konsisten | Sesuai | **PASS** |

### 4.4 Evaluasi Hasil Implementasi
Seluruh 12 skenario pengujian utama berhasil lulus (**100% PASS**). Aplikasi ExpenseFlow terbukti mampu menyajikan 373 pola COA, 88 kode aktivitas YYY, dan panduan pajak UU HPP dalam waktu muat di bawah 1 detik (dengan cache lokal), menghilangkan kendala kesalahan format BPH, menjaga keamanan Master Data melalui RBAC 3 lapis, serta menyinkronkan catatan pribadi karyawan antar perangkat secara otomatis.

---

## BAB V — PENUTUP

### 5.1 Kesimpulan
1. Aplikasi **ExpenseFlow — Internal Knowledge Workspace** berbasis Progressive Web App (PWA) telah berhasil dirancang, dibangun, dan diimplementasikan untuk mendukung operasional administrasi keuangan di **PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung**.
2. Integrasi **Google Sheets + Google Apps Script + Vercel Serverless Proxy** memungkinkan pengelolaan database referensi COA OPEX SO 2021, kode aktivitas YYY, panduan pajak UU HPP, dan jenis Sub Profit Center dilakukan secara mudah oleh Admin tanpa biaya server bulanan, namun tetap terlindungi secara kriptografis.
3. Fitur **BPH Generator 9-karakter** (dengan dukungan kode operasional `V000X`, `V001X`, `SP22X`, proteksi nol vs huruf `O`, dan `Contoh BPH Riil`) serta **Notes & Template BPH Pribadi tersinkron cloud (`User_Notes`)** secara langsung mempercepat proses input BPH harian di SAP dan mengurangi risiko kesalahan operasional.
4. Penerapan autentikasi berbasis **NPK Karyawan** dengan sesi persisten 30 hari dan **RBAC 3 lapis** menjamin tata kelola Master Data yang aman serta isolasi privasi catatan antar karyawan.

### 5.2 Saran Pengembangan Lanjutan
1. Menambahkan fitur **ekspor laporan PDF/Excel** untuk ringkasan catatan pribadi atau daftar referensi COA yang telah difilter.
2. Mengintegrasikan notifikasi *Push Notification* PWA untuk pengingat tanggal jatuh tempo (*closing* bulanan dan pelaporan pajak) yang dibuat pada menu Notes.
3. Menambahkan analitik penggunaan internal (*most-searched GL accounts*) untuk membantu tim ADH mengidentifikasi akun biaya yang paling sering membutuhkan sosialisasi atau pembaruan panduan.

---

## DAFTAR PUSTAKA

1. PT Astra International Tbk — Daihatsu Sales Operation. (2021). *Master Chart of Accounts (COA) Operating Expenses SO 2021*. Dokumen Internal Perusahaan.
2. Tim TAB – Budget Astra Daihatsu. (2024). *Standar Penulisan Teks Bukti Pengeluaran Harian (BPH) — Hasil ADH Meeting 2024*. Dokumen Internal Perusahaan.
3. Republik Indonesia. (2021). *Undang-Undang Nomor 7 Tahun 2021 tentang Harmonisasi Peraturan Perpajakan (UU HPP)*. Jakarta: Sekretariat Negara.
4. Mozilla Developer Network (MDN). (2025). *Progressive Web Apps (PWAs) & Service Worker API Documentation*. Diakses dari https://developer.mozilla.org/
5. Google Developers. (2025). *Google Apps Script — Web Apps, SpreadsheetApp, and LockService Reference*. Diakses dari https://developers.google.com/apps-script
6. Vercel Inc. (2025). *Vercel Serverless Functions Documentation*. Diakses dari https://vercel.com/docs/functions

---

## LAMPIRAN

- **Lampiran A**: Dokumentasi Spesifikasi Produk lengkap — lihat [PRD_ExpenseFlow.md](file:///C:/Users/ASUS/.gemini/antigravity/brain/845d54ca-2ae2-41b9-9cb2-9d7081627add/PRD_ExpenseFlow.md).
- **Lampiran B**: Blueprint Teknis & Panduan Pembuatan End-to-End — lihat [Blueprint_Teknis_ExpenseFlow.md](file:///C:/Users/ASUS/.gemini/antigravity/brain/845d54ca-2ae2-41b9-9cb2-9d7081627add/Blueprint_Teknis_ExpenseFlow.md).
- **Lampiran C**: Tangkap Layar Antarmuka Aplikasi *(silakan sisipkan tangkapan layar Login Gate, Dashboard Desktop & Mobile, Book Master COA, BPH Generator, Notes Template BPH, dan Setting Workspace saat mencetak/mengonversi ke Microsoft Word/PDF)*.
