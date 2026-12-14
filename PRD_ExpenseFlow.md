# Product Requirements Document (PRD)
## ExpenseFlow — Internal Knowledge Workspace (Astra Daihatsu Lampung)

| Metadata Dokumen | Keterangan |
| :--- | :--- |
| **Nama Produk** | ExpenseFlow — Internal Knowledge Workspace |
| **Organisasi / Unit** | PT Astra International Tbk — Daihatsu Sales Operation (DSO) Lampung |
| **Versi Produk** | v4.2.0 (Master COA OPEX SO 2021 · Standar BPH TAB-Budget 2024 · Pajak UU HPP) |
| **Platform** | Progressive Web App (PWA) — Desktop (Windows/macOS) & Mobile (Android/iOS) |
| **Arsitektur** | Static Frontend + Vercel Serverless Security Proxy + Google Apps Script + Google Sheets |
| **Status Dokumen** | Final / Production Baseline |

---

## 1. Ringkasan Eksekutif & Visi Produk

**ExpenseFlow** adalah aplikasi web internal berbasis **Progressive Web App (PWA)** yang berfungsi sebagai pusat referensi tunggal (*single source of truth*) untuk pencarian **Chart of Accounts (COA) Operating Expenses (OPEX) SO 2021**, penyusunan **Teks BPH (Bukti Pengeluaran Harian)** sesuai standar **TAB – Budget (ADH Meeting 2024)**, panduan pemotongan **Pajak UU HPP (PPh Pasal 21, 23, dan 4 ayat 2 Final)**, serta ruang kerja catatan dan template BPH pribadi per karyawan (NPK) yang tersinkron lintas perangkat.

### 1.1 Permasalahan yang Diselesaikan
1. **Kesalahan Penulisan Format Teks BPH di SAP**: Pengguna sering salah memasukkan awalan 9 karakter (`XXXXX-YYY Deskripsi`), tertukar antara angka nol (`0`) dan huruf `O`, atau menggunakan kode aktivitas (`YYY`) yang tidak resmi.
2. **Pencarian Akun GL Lambat & Tersebar**: Daftar ratusan pola biaya (373 pola di 37 GL Account dan 21 BAB) sebelumnya hanya tersedia dalam file Excel statis yang sulit dicari lewat HP maupun saat bekerja cepat di SAP.
3. **Ketidakpastian Status Pajak (PPh)**: Staf operasional sering ragu apakah suatu biaya termasuk objek PPh 23 (2%), PPh 21, PPh 4(2) Final (10%), atau Non-Objek PPh beserta tata cara hitungnya.
4. **Pengulangan Ketik Teks BPH Rutin**: Biaya rutin cabang (misal lembur, kafetaria, kebersihan) harus diketik ulang setiap bulan karena belum ada tempat penyimpanan template BPH pribadi yang tersinkron antara laptop dan HP.
5. **Kontrol Akses & Tata Kelola Master Data**: Diperlukan pemisahan hak akses tegas agar data Master BPH/COA/Pajak hanya dapat diubah oleh **Administrator**, sementara karyawan operasional (**User**) tetap bebas mencari, menyalin BPH, dan menyimpan catatan pribadi secara aman.

### 1.2 Target Pengguna & Matriks Hak Akses (RBAC)

| Peran (`AKSES` di `Master_Karyawan`) | Hak Akses Baca | Catatan & Template BPH Pribadi | Ubah / Tambah Master BPH, YYY, Pajak & SPC | Konfigurasi Endpoint Backend |
| :--- | :--- | :--- | :--- | :--- |
| **User (`member`)** | Penuh (Dashboard, Book, Smart Search, BPH Generator, Simulasi Pajak) | Penuh (Terisolasi per NPK & sinkron cloud `User_Notes`) | Tidak diizinkan (Diblokir UI + Server Proxy + Apps Script) | Tidak diizinkan |
| **Admin (`admin`)** | Penuh | Penuh (Terisolasi per NPK & sinkron cloud `User_Notes`) | **Penuh** (Tambah/Edit Pola BPH, Tambah Kode YYY, Edit Aturan Pajak, Tambah/Hapus SPC Resmi) | Diizinkan |

---

## 2. Peta Navigasi & Struktur Menu

```mermaid
flowchart TD
    A["Gerbang Login NPK<br/>(Validasi Master_Karyawan)"] -->|Sesi 30 Hari Aktif| B["App Shell ExpenseFlow"]
    B --> C["1. Dashboard"]
    B --> D["2. Book Master COA"]
    B --> E["3. Smart Search & BPH Generator<br/>(Ctrl+K / Tombol Tengah Mobile)"]
    B --> F["4. Notes & Template BPH Pribadi"]
    B --> G["5. Setting Workspace"]

    D --> D1["Tab Daftar Referensi"]
    D --> D2["Tab Hierarki BAB"]
    D --> D3["Tab Kode YYY (88 Kode)"]
    D --> D4["Tab Pajak UU HPP"]
    D --> D5["Tab Riwayat Perubahan"]
    D --> D6["Panel Detail Akun & Simulasi PPh"]

    E --> E1["Stage 1: Pencarian Instan"]
    E --> E2["Stage 2: BPH Generator 9-Char"]

    G --> G1["General"]
    G --> G2["Appearance"]
    G --> G3["Database & Sync"]
    G --> G4["BPH Standard & Master SPC"]
    G --> G5["Application (PWA)"]
    G --> G6["About ExpenseFlow"]
```

---

## 3. Spesifikasi Detail Setiap Menu & Fitur

### 3.1 Gerbang Autentikasi NPK (`#authLoginScreen`)
- **Fungsi**: Melindungi seluruh database perusahaan agar hanya karyawan aktif di sheet `Master_Karyawan` yang dapat masuk.
- **Mekanisme**:
  - Input tunggal **NPK Karyawan** (dipertahankan sebagai *string* agar angka nol di awal seperti `001234` tidak hilang).
  - Validasi dilakukan murni di sisi server (`/api/auth` → Google Apps Script `AUTH_NPK_LOGIN`), **tanpa pernah mengunduh daftar karyawan ke browser**.
  - Perlindungan *rate-limiting* anti brute-force (maksimal 6 percobaan gagal → jeda 5 menit) dengan pesan penolakan generik.
  - **Sesi Persisten 30 Hari + Sliding Refresh**: Cookie `HttpOnly` bertanda tangan `HMAC-SHA256` dilengkapi *fallback* `Authorization: Bearer` di `localStorage` agar sesi tidak terputus saat PWA ditutup/dibuka ulang di HP maupun desktop.
  - **Isolasi Data per NPK**: Server menghasilkan `scopeId` (hash HMAC 16 karakter) untuk memisahkan catatan, favorit, riwayat, dan preferensi tiap karyawan.

---

### 3.2 Top Bar & Navigasi Adaptif
- **Desktop**:
  - **Collapsible Sidebar Kiri** (`248px` terbuka / `72px` ringkas via tombol atau pintasan `[`) berisi logo, 4 menu utama + tombol **Cari Akun (`Ctrl+K`)**, indikator status sinkronisasi, tombol install PWA, dan tombol keluar.
  - **Top Bar Scroll-Reactive**: Tampil solid bersih saat di puncak halaman, lalu otomatis bertransisi ke efek **Glassmorphism** (`backdrop-filter: blur(20px)`) ketika halaman di-scroll. Dilengkapi tombol **Sinkron COA** dan **Theme Switcher** (ikon Matahari Amber di Dark Mode, Bulan Indigo di Light Mode).
- **Mobile**:
  - **Floating Glassmorphism Bottom Navbar**: 5 slot navigasi (`Dashboard`, `Book`, tombol utama melayang **`Cari Akun`**, `Notes` dengan badge titik pengingat, dan `Setting`) lengkap dengan indikator garis aktif animasi.

---

### 3.3 Menu 1: Dashboard (`#view-dashboard`)
Merupakan pusat komando harian yang dirancang dalam layout *Enterprise Bento Grid*:
1. **Hero Workspace 3D**:
   - Menampilkan status sinkronisasi live (`Master Referensi SO 2021 · Live · 373 Pola`), indikator validasi BPH, CTA **`Jelajahi Kamus`**, serta ilustrasi 3D multi-lapis berformat WebP ringan dengan efek *parallax* halus (otomatis nonaktif pada mode *Lightweight* atau *Reduced Motion*).
2. **Knowledge Overview Metrics**:
   - Mobile: 1 kartu ringkas 3 kolom (`BAB`, `Pola COA`, `GL Account`).
   - Desktop: 3 kartu metrik interaktif (`Kategori Akun`, `Master COA SO 2021`, `Catatan Pribadi`) yang langsung menavigasi ke halaman terkait.
3. **Quick Reference (Akses Cepat)**:
   - Menampilkan kartu akun yang paling sering dipakai (cth: *Air Galon*, *Token PLN*, *Cuci AC*) lengkap dengan kode YYY, nomor GL 11 digit, tombol 1-klik **Salin GL**, serta klik kartu untuk langsung membuka **BPH Generator**.
   - Dilengkapi modal **Edit Akses Cepat** agar setiap pengguna dapat mengkustomisasi daftar shortcut, ikon, dan warna aksennya sendiri.
4. **Account Directory (BAB 700 / 710 / 720)**:
   - Ringkasan 3 kelompok utama OPEX: **700 Employee Expense** (Emerald), **710 Selling Expense** (Violet), dan **720 General & Administration** (Royal Blue) beserta jumlah pola & GL aktif. Klik langsung memfilter halaman Book pada BAB tersebut.
5. **My Workspace Dock**:
   - **Desktop**: Panel tab terpadu (**Favorit**, **Riwayat**, **Notes**), kartu **Pinned Reminder**, dan kartu **Daily Work Journal** (log kerja harian berdasarkan tanggal).
   - **Mobile**: Grid ringkas 2×2 (*Favorit*, *Riwayat*, *Pengingat*, *Catatan*) yang membuka *Bottom Sheet* cepat, ditambah kartu ringkas **Daily Work Journal**.

---

### 3.4 Menu 2: Book Master COA (`#view-coa`)
Kamus referensi interaktif untuk seluruh 373 pola biaya, 37 GL Account, 88 Kode Aktivitas YYY, dan panduan pajak UU HPP:
1. **Live Summary Strip**: Menampilkan total `Pola BPH`, `Kode YYY`, `GL Account`, dan `Perlu YYY` secara real-time, tombol `Sinkron`, serta tombol **`+ Tambah Pola / YYY`** (hanya tampil bagi **Admin**).
2. **5 Sub-Tab Navigasi**:
   - **Daftar Referensi (`table`)**: Pada mobile tampil dalam mode **Smart Card** (dengan opsi toggle ke mode **Tabel** dengan kolom GL Account sticky kiri). Pada desktop tampil dalam **Data Table** lengkap dengan kontrol visibilitas kolom (`ID Pola BPH`, `Kode YYY`, `Kategori BAB`, `Pajak / Audit`) dan pagination (`25 / 50 / 100` per halaman via custom dropdown).
   - **Hierarki (`tree`)**: Pengelompokan akordeon bertingkat berdasarkan kategori BAB (700 → 701, 702, dst.).
   - **Kode YYY (`codes`)**: Direktori pencarian seluruh 88+ kode aktivitas resmi 3 karakter (cth: `CAF`, `CUC`, `MET`, `SHP`, `PLN`, `RPR`) beserta artinya.
   - **Pajak UU HPP (`tax`)**: Katalog resmi kategori pajak (`POTENSI_PPH_23`, `POTENSI_PPH_21`, `POTENSI_PPH_4_2`, `NON_OBJEK_PPH`) lengkap dengan tarif, rumus hitung, dasar hukum, contoh kasus, dan langkah pemotongan.
   - **Riwayat (`history`)**: Log audit dari sheet `Log_Kontribusi_BPH` yang mencatat siapa (Nama & NPK), kapan, dan perubahan apa yang dilakukan pada Master Data.
3. **Smart Filter Bar**:
   - Pencarian real-time (GL Account, aktivitas, pola BPH, kode YYY, kontributor).
   - Chip filter BAB (`Semua BAB`, `BAB 700`, `BAB 710`, `BAB 720`, `Perlu Kode YYY`).
   - **Custom Dropdown Filter Pajak** (`Semua Pajak`, `Potensi PPh 23`, `Potensi PPh 21`, `Potensi PPh 4(2) Final`, `Non-Objek PPh`, `Belum Diverifikasi`).
4. **Panel Detail Akun (Slide-over Drawer Desktop / Bottom Sheet Mobile)**:
   - Identitas **GL Account** (1-klik salin) & **Kode YYY** beserta maknanya.
   - **Standar Teks BPH (Database)** dengan tombol **`Salin`** dan tombol **`Simpan ke Notes`** (otomatis mengisi template BPH ke modal Notes agar user tinggal ganti lokasi/bulan).
   - **Contoh BPH Riil** dari database SAP (1-klik salin).
   - **Panduan Pajak UU HPP & Simulasi Potong PPh Interaktif**: Input nominal DPP/Bruto langsung menghitung estimasi potongan PPh (misal 2% PPh 23, 10% PPh 4(2), atau tarif efektif 2,5% PPh 21) dan nominal bersih dibayarkan, plus rincian langkah kerja dan dasar hukum.
   - **Catatan & Template Pribadi Terkait**: Menampilkan catatan milik user yang tertaut ke GL tersebut lengkap dengan tombol **`Salin`** cepat.
   - **Riwayat Perubahan Terkait** & tombol **Buka di BPH Generator** / **Edit Pola (Admin Only)**.

---

### 3.5 Menu 3: Smart Search & Compliant BPH Generator (`#searchModal` & `#bphGeneratorModal`)
Dapat diakses kapan saja melalui tombol tengah mobile, tombol sidebar, atau pintasan keyboard `Ctrl+K` / `/`:
1. **Stage 1 — Smart Search Palette**:
   - Pencarian instan multi-atribut (kata kunci bebas, nomor GL, kode YYY, kategori BAB) dengan *scoring relevance* dan riwayat pencarian terakhir.
   - Setiap kartu hasil menyediakan aksi cepat: **Salin GL**, **Buka BPH Generator**, dan **Detail Akun**.
2. **Stage 2 — BPH Generator (Standar 9-Karakter TAB – Budget)**:
   - **Langkah 1 — Pilih Jenis Sub Profit Center (5 Karakter)**: `V Outlet (V000X)`, `V Outlet non BA (V001X)`, `DSP (SP22X)`, `SSP (SSP01)`, `DMS (DMS01)`, ditambah SPC resmi custom dari `Master_SPC`. Kode `V000X`, `V001X`, dan `SP22X` langsung valid sebagai kode aktual operasional.
   - **Input Kode Unit + Proteksi Nol vs Huruf O**: Mendeteksi otomatis bila user keliru mengetik huruf `O` alih-alih angka `0`. Tombol **`Simpan Kode Unit`** menyimpan default unit pada perangkat.
   - **Langkah 2 — Kode Aktivitas Resmi (YYY)**: Terisi otomatis dari pola GL yang dipilih, dilengkapi pemilih daftar 88 kode YYY resmi jika ingin mengganti.
   - **Langkah 3 — Deskripsi Aktivitas + Contoh BPH Riil**: Input deskripsi bebas dengan kotak referensi **`Contoh BPH Riil (Database)`** tepat di bawahnya serta tombol **`Pakai Contoh`** (otomatis memotong awalan `XXXXX-YYY` dan memasukkan deskripsi contoh ke input agar tinggal disesuaikan cabang/bulannya).
   - **Pratinjau Live & Validasi 9-Karakter**: Visualisasi 8 kotak slot karakter (`XXXXX` + `-` + `YYY`), validasi struktur 9-karakter & validasi operasional secara real-time.
   - **Footer Aksi**: Tombol 1-klik **`Salin Text BPH`** dan tombol **`Notes`** (langsung mengirim hasil teks BPH ke kolom khusus `Teks BPH Pribadi` di modal Notes).

---

### 3.6 Menu 4: Notes, Pengingat & Template BPH Pribadi (`#view-notes`)
Ruang kerja pribadi yang **terisolasi per NPK** dan **tersinkron ke cloud (`User_Notes`)** lintas perangkat:
- **Kolom Khusus `Teks BPH Pribadi (Opsional · Siap Salin)`**: Memungkinkan user menyimpan teks BPH yang sudah disesuaikan dengan cabang/lokasi & bulan miliknya (cth: `V000X-CAF MAKAN LEMBUR KARYAWAN Cabang Bandar Jaya AGT 2026`).
- **Tombol 1-Klik `Salin BPH`** langsung pada kartu catatan dengan umpan balik instan `"Tersalin"`.
- **Filter & Pencarian**: Filter `Semua`, **`Template BPH`**, `Aktif`, `Disematkan (Pin)`, dan `Selesai`, serta pencarian judul, teks BPH, tag (`BPH & COA`, `Pengingat`, `Closing`, `Pajak`, `Umum`), dan nomor COA tertaut.
- **Pengingat Tanggal**: Otomatis menandai pengingat `Hari Ini` (Amber) atau `Terlewat` (Rose) dan menyalakan indikator badge di navigasi mobile.
- **Tautan Akun COA**: Klik badge nomor COA pada catatan langsung membuka referensi akun tersebut.
- **Sinkronisasi Otomatis Multi-Device**: Setiap simpan, edit, pin, centang selesai, atau hapus langsung tersimpan ke `localStorage` (0ms) lalu otomatis disinkronkan ke Google Sheets (`User_Notes`) via `/api/proxy`.

---

### 3.7 Menu 5: Setting Workspace (`#view-account`)
Tersedia dalam tampilan **Desktop 2-Kolom** (Header profil + Sidebar menu card `256px` + Panel konten `max-w-[1360px]`) dan **Mobile Grouped List** dengan *Bottom Sheet*:
1. **General**: 3 kartu ringkasan (`Master COA`, `Data Lokal`, `Akses Akun`), informasi akun aktif, standar referensi, dan pintasan keyboard desktop.
2. **Appearance**:
   - **Tema Workspace** dengan mini-preview visual: **Midnight Dark** (`#0B1220` / `#172338`), **Arctic Light** (`#E4ECF7` / `#FFFFFF` / Royal Blue `#2563EB`), dan **System Default**.
   - **Display Density**: `Adaptive`, `Compact`, `Comfortable`.
   - **Motion Preferences**: `Smooth`, `Reduced`, `Off`.
   - **Performance Mode**: `Balanced` atau `Lightweight` (mematikan blur & animasi 3D untuk HP spesifikasi rendah).
3. **Database & Sync**: Status koneksi real-time, timestamp sinkronisasi terakhir, tombol `Sinkron Sekarang`, `Uji Koneksi`, serta konfigurasi endpoint Apps Script (khusus Admin) dan `Reset Cache Lokal`.
4. **BPH Standard**:
   - Pilihan default Sub Profit Center perangkat (termasuk `V000X`, `V001X`, `SP22X`, `SSP01`, `DMS01`).
   - **Khusus Admin — Kelola Sub Profit Center Resmi (`Master_SPC`)**: Form untuk menambah atau menghapus jenis SPC resmi baru yang otomatis tersinkron ke seluruh pengguna.
5. **Application (PWA)**: Status instalasi PWA, tombol install / panduan install Desktop & Mobile, dan pengecekan update Service Worker.
6. **About ExpenseFlow**: Versi aplikasi, standar acuan COA & BPH, dan informasi ruang kerja internal.

---

## 4. Arsitektur Database (Google Sheets — 6 Sheet Terkelola)

| No | Nama Sheet | Sifat | Kolom Utama | Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `Master GL Reference` | Master (Admin Write) | 18 kolom (`A–R`): `ID_Pola`, `GL_Account`, `Nama_GL_Account`, `Kategori_BAB`, `Kode_YYY`, `Aktivitas_Inti`, `Template_BPH`, `Contoh_BPH_Riil`, `Status_Kode`, `Konteks_Pilihan`, `Skor_Popularitas`, `Tax_Flag`, `Catatan_Audit_Pajak`, `Jenis_Pajak`, `Tarif_Persentase`, `Rumus_Cara_Hitung`, `Langkah_Pemotongan`, `Dasar_Hukum` | Database inti COA, pola BPH, dan panduan pajak UU HPP |
| 2 | `Referensi Kode Aktivitas` | Master (Admin Write) | `Kode_YYY`, `Keterangan_Aktivitas`, `Kategori`, `Contoh_Penggunaan` | Kamus 88+ kode aktivitas 3-karakter resmi |
| 3 | `Tax_Rules_UU_HPP` | Master (Admin Write) | `Tax_Flag`, `Label_Pajak`, `Jenis_Pajak`, `Tarif_Persentase`, `Rumus_Cara_Hitung`, `Langkah_Pemotongan`, `Dasar_Hukum`, `Contoh_Kasus` | Aturan standar & simulasi pemotongan PPh UU HPP |
| 4 | `Log_Kontribusi_BPH` | Audit Log (Append-Only) | `Timestamp`, `Jenis_Aksi`, `ID_Target`, `GL_Account`, `Ringkasan_Perubahan`, `Nama_Kontributor`, `NPK`, `Alasan_Catatan`, dll. | Jejak audit seluruh perubahan Master Data |
| 5 | `Master_Karyawan` | Auth (Server-Only) | `NPK`, `STATUS` (`AKTIF`/`NONAKTIF`), `AKSES` (`ADMIN`/`USER`) | Validasi login & hak akses RBAC (tidak pernah dikirim ke browser) |
| 6 | `Master_SPC` | Master (Admin Write, Auto-Create) | `ID`, `Label`, `Pattern`, `Note`, `Added_By`, `Updated_At` | Daftar tambahan Jenis Sub Profit Center resmi |
| 7 | `User_Notes` | User Cloud Data (Auto-Create, Per-NPK) | `Scope_ID`, `Note_ID`, `Title`, `BPH_Text`, `Content`, `Tag`, `Reminder_Date`, `COA_Code`, `Pinned`, `Done`, `Created_At`, `Updated_At` | Sinkronisasi catatan & template BPH pribadi antar perangkat |

---

## 5. Kebutuhan Non-Fungsional (NFR)

- **Keamanan**: Kredensial GAS (`GAS_WEBAPP_URL`, `GAS_SECRET_TOKEN`, `AUTH_SESSION_SECRET`) tersimpan eksklusif di Environment Variables Vercel; `kode.gs` dan file data perusahaan di-ignore dari Git; cookie sesi bertanda tangan `HMAC-SHA256` (`HttpOnly`, `SameSite=Lax`, `Secure`); RBAC ditegakkan berlapis (UI + Vercel Proxy + Apps Script).
- **Performa & Offline-First**: App Shell di-cache melalui Service Worker (`sw.js`), data Master GL di-cache lokal per-scope sehingga tetap dapat dibaca saat offline, dan aset 3D menggunakan WebP terkompresi.
- **Konsistensi UI Lintas Perangkat**: Seluruh dropdown `<select>` sistem OS/Android digantikan oleh komponen **Custom Dropdown ExpenseFlow** seragam; rasio kontras teks memenuhi standar WCAG AA (`>= 4.5:1`) pada Mode Dark maupun Arctic Light.
- **Kompatibilitas**: Mendukung Chrome/Edge Desktop, Android Chrome PWA, Samsung Internet, dan Safari iOS.
