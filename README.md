# ExpenseFlow — Astra DSO Smart BPH & COA Governance
> **Product Requirements Document (PRD) v2.0**  
> *Sistem Standarisasi Redaksional Text BPH & Pemetaan Akun Operating Expenses (COA SO 2021) Berbasis Realtime Google Spreadsheet*

---

## 1. Ringkasan Eksekutif & Visi Produk

**ExpenseFlow** adalah aplikasi web internal yang dirancang untuk menyeragamkan penulisan **Text BPH (Bukti Pengeluaran Kas/Bank)** dan memastikan ketepatan pemilihan **Kode Akun COA (Operating Expenses SO 2021)** di jaringan cabang **PT Astra International Tbk – Daihatsu Sales Operation (DSO)**.

Aplikasi ini berperan sebagai **"Kamus Pintar & BPH Text Generator"** bagi admin/kasir cabang sebelum melakukan input ke SAP/sistem internal. Dengan memastikan format 9 karakter awal pada Text BPH selalu seragam, biaya operasional tidak akan terlempar ke akun *Other* dan *Profitability Report* tiap lini bisnis (Outlet, DSP, SSP, DMS) menjadi presisi.

---

## 2. Latar Belakang & Masalah Bisnis (Pain Points)

Berdasarkan evaluasi operasional cabang (ADH Meeting), terdapat 3 kendala utama pada pencatatan OPEX:
1. **Redaksional Text BPH Tidak Sesuai Standar (Masuk ke Pos *Other*)**:
   - Format baku Astra DSO mewajibkan 9 karakter awal dengan struktur `XXXXX-YYY` (**5 digit Sub Profit Center** + **tanda pisah `-` tanpa spasi** + **3 digit Kode Klasifikasi Aktivitas**).
   - Kesalahan umum di lapangan (*Common Mistakes*): tidak mencantumkan kode sama sekali (misal: `"Konsumsi meeting"`), salah menggunakan tanda pisah/spasi (`"SP22X - ADV"`, `"V000X_Cuci"`), atau keliru memilih kode aktivitas (`"V001X-MNB Cleaning Service"` yang seharusnya `"V001X-CSE"`).
   - Dampaknya, transaksi gagal terbaca otomatis oleh sistem dan terakumulasi ke pos **Other**, sehingga memperlambat proses analisis OPEX akhir bulan.
2. **Distorsi *Profitability Report* Per Unit Bisnis**:
   - Kesalahan penulisan kode *Sub Profit Center* (`V000X`, `V001X`, `SP22X`, `SSP01`, `DMS01`) menyebabkan biaya operasional tercampur antar unit dan membuat laporan profitabilitas cabang tidak akurat.
3. **Kebingungan Klasifikasi Akun & Status Pajak di Excel**:
   - Master Excel `COA OPEX 2021 Presisi Full` memiliki ratusan baris hierarki (BAB, Sub-Bab, Sub-Sub-Bab). Admin kesulitan mencari secara manual item yang memiliki kemiripan (contoh: membedakan pembelian *galon karyawan* di `701.02.00.000 Cafetaria` dengan *welcome drink customer* kode aktivitas `SWD`) serta memastikan status objek pajaknya (`Obyek PPh` vs `Bukan Obyek PPh`).

---

## 3. Tujuan Utama Produk (Product Goals)

1. **100% Standarisasi Text BPH (`XXXXX-YYY`)**: Menyediakan generator otomatis format Text BPH lengkap dengan pemilih *Sub Profit Center* cabang dan *3-letter Activity Code* agar admin tinggal klik **Copy** tanpa risiko typo karakter.
2. **Pencarian Cerdas Berbasis Kata Kunci Sehari-hari**: Admin cukup mengetik barang/jasa yang dibeli (misal: *"pembelian galon"*, *"cuci wearpack"*, *"solar genset"*), dan sistem langsung menampilkan kartu hasil berisi **Nomor Akun COA**, **Format Standar Text BPH**, **Detail Penjelasan & Coverage**, serta **Status Pajak**.
3. **Zero Hardcoded Data (Single Source of Truth)**: Seluruh data COA dan *Detail Penjelasan* ditarik secara *realtime* dari Google Spreadsheet master (`COA OPEX 2021 Presisi Full`), sehingga pembaruan aturan dari Controller/ADH langsung tersinkron otomatis ke web.

---

## 4. Kebutuhan Fungsional Utama (Functional Requirements)

### FR-1: Smart BPH & COA Lookup (Fitur Inti Pencarian & Generator)
* **Input Pencarian Natural**: Bilah pencarian utama yang mendeteksi kata kunci dari kolom *Nama Sub-Bab*, *Nama Sub-Sub-Bab*, *Detail Penjelasan & Coverage*, serta *Klasifikasi Aktivitas* (contoh: ketik `"galon"`).
* **Tampilan Kartu Hasil Terstruktur (Result Card)** yang wajib memuat 4 elemen utama:
  1. **Identitas & Nomor Akun COA**: Menampilkan Kode BAB, Kode Sub-Bab/Sub-Sub-Bab (misal: `701.02.00.000`), dan Nama Akun (`EMPLOYEE WELFARE › Cafetaria`).
  2. **Interactive BPH Text Generator**:
     - Dropdown pemilih **Sub Profit Center (5 Karakter)**: `V000X` (V Outlet), `V001X` (V Outlet non BA), `SP22X` (DSP - *customizable* sesuai kode IMO NSFD), `SSP01` (SSP), `DMS01` (DMS).
     - Otomatis merangkai kode aktivitas 3 huruf (misal: `CAF`, `CSE`, `FUL`, `TOL`, `ATK`) dengan pemisah `-` tanpa spasi.
     - Tombol **1-Click Copy Text BPH** untuk langsung disalin ke sistem pengajuan BPH/SAP.
  3. **Detail Penjelasan & Coverage**: Menampilkan teks penjelasan lengkap dari kolom G Excel (ruang lingkup biaya yang diperbolehkan serta pengecualiannya).
  4. **Badge Kepatuhan Pajak & Posting**: Menampilkan indikator jelas `Bukan Obyek PPh` atau `Obyek PPh` (merah) beserta catatan posting SAP (`Opex`, `Otomatis SAP HR`, `Kuitansi qq karyawan`).

### FR-2: Direktori Klasifikasi Aktivitas (3-Digit Activity Code Dictionary)
* Kamus referensi cepat untuk kode 3 huruf standar BPH DSO yang dikelompokkan berdasarkan pos biaya:
  - **Employee Welfare & Training**: `GAT`, `SPO`, `CAF`, `MCU`, `SCH`, `BOA`, `LEA`, `HOU`, `REM`, `GLA`, `MAR`, `PAR`, `BUK`, `HAL`, `HUT`, `P3K`, `MES`, `KCK`, `QCC`, `MET`, `MGZ`, `AFC`.
  - **Transport, Fuel & PDI**: `TOL`, `KOS`, `ROT`, `KTU`, `DMS`, `CAR`, `FUL`, `GNS`, `CUC`, `UNF`, `PDI`, `050`, `SHP`, `STC`.
  - **Office, Utility & Maintenance**: `CTK`, `ATK`, `PLN`, `PAM`, `PCK`, `WRH`, `TEL`, `WFI`, `CSE`, `OSO`, `ART`, `RPR`, `WST`, `MNL`, `MNB`, `MNV`, `MNT`.
  - **Adv, Promotion & Taxes/Licenses**: `ADV`, `EXH`, `PRO`, `DKR`, `PGT`, `SWD`, `SMS`, `PKL`, `PBB`, `VRE`, `BNR`, `GTF`, `IUS`, `IBA`, `IBE`, `MAT`.
  - **Security, Legal, Rent & Others**: `SEC`, `LEM`, `MFE`, `IUR`, `KAR`, `TEH`, `NOT`, `ADM`, `DPC`, `MDC`, `PSI`, `LOW`, `PLR`, `ROE`, `STO`, `CLM`, `ROU`.

### FR-3: Validasi Anti-Mistake (*Guardrails*)
* Sistem otomatis memblokir penggunaan spasi di sekitar tanda hubung (`-`) dan melarang tanda garis bawah (`_`) pada generator Text BPH.
* Memberikan catatan peringatan (*contextual alert*) jika suatu kata kunci memiliki 2 potensi akun berbeda (contoh: air mineral untuk internal karyawan `CAF` vs tamu showroom `SWD`).

### FR-4: Master Book COA Explorer & Sinkronisasi Google Sheets
* Tabel penjelajah penuh untuk seluruh baris tab `COA OPEX 2021 Presisi Full` dengan filter per **Kode BAB** (`700`, `701`, `710`, `720`, dst.) dan **Status Pajak**.
* Sinkronisasi *realtime* via Google Visualization API (`GViz`) dan Google Apps Script (`kode.gs`) melalui Vercel Serverless Proxy (`/api/proxy.js`).

---

## 5. Pemetaan Struktur Data Master Spreadsheet

Aplikasi membaca 10 kolom dari tab **`COA OPEX 2021 Presisi Full`** (Spreadsheet ID: `1wLDVXInlhwaaFr9Hs7uIN2VuPlwIkKED2G9ejFn7Tik`):

| Kolom Excel | Header Spreadsheet | Fungsi di Aplikasi ExpenseFlow |
| :---: | :--- | :--- |
| **A** | `Column 1` (Kode BAB) | Filter kategori utama (contoh: `701`) |
| **B** | `Nama Kategori BAB` | Label grup utama (contoh: `EMPLOYEE WELFARE`) |
| **C** | `Kode Sub-Bab` | Nomor akun utama yang ditampilkan di Card (contoh: `701.02.00.000`) |
| **D** | `Nama Sub-Bab` | Judul akun utama di Card (contoh: `Cafetaria`) |
| **E** | `Kode Sub-Sub-Bab` | Nomor akun turunan spesifik (jika ada, contoh: `701.03.01.000`) |
| **F** | `Nama Sub-Sub-Bab` | Sub-judul spesifik di Card (contoh: `First Aid Medical (P3K)`) |
| **G** | `Detail Penjelasan & Coverage` | **Paragraf penjelasan** di bagian bawah Card sebagai panduan admin |
| **H** | `Contoh Redaksi Teks BPH` | Referensi contoh item/uraian yang digabungkan ke format `XXXXX-YYY` |
| **I** | `Status Pajak (PPh/PPN)` | Badge peringatan pajak (`Obyek PPh` / `Bukan Obyek PPh`) |
| **J** | `Catatan Sistem / Posting` | Informasi aturan dokumen pendukung (`Opex`, `Kuitansi qq karyawan`, dll.) |

---

## 6. Alur Kerja Pengguna (User Flow)

1. Admin/Kasir cabang hendak membuat BPH untuk transaksi baru (misal: beli galon air minum atau bayar cuci wearpack mekanik).
2. Admin membuka **ExpenseFlow** dan mengetik kata kunci `"galon"` di kotak pencarian utama.
3. Sistem memunculkan **Result Card**:
   - **Nomor Akun**: `701.02.00.000` (`EMPLOYEE WELFARE - Cafetaria`)
   - **Generator Text BPH**: Admin memilih kode unit cabang (misal `V000X`), lalu sistem otomatis membentuk teks **`V000X-CAF Pembelian air mineral galon`**.
   - **Penjelasan Coverage**: Menampilkan keterangan lengkap dari kolom G Excel beserta status `Bukan Obyek PPh`.
4. Admin menekan tombol **Copy Text BPH**, lalu menempelkannya langsung ke formulir BPH/SAP dengan jaminan 100% sesuai standar ADH dan tidak masuk ke pos *Other*.