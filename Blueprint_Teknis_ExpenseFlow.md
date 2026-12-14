# Technical Blueprint & End-to-End Development Guide
## Panduan Lengkap Pembuatan Proyek ExpenseFlow dari Awal Sampai Akhir

Dokumen ini adalah cetak biru teknis (*engineering blueprint*) yang menjelaskan secara terstruktur dan deskriptif cara membangun aplikasi **ExpenseFlow — Internal Knowledge Workspace (Astra Daihatsu Lampung)** mulai dari perancangan arsitektur, penyiapan database, pembangunan backend keamanan, implementasi antarmuka modular, pengemasan PWA, hingga deployment produksi.

---

## 1. Gambaran Besar Arsitektur Sistem

ExpenseFlow dirancang dengan pola **3-Tier Serverless Zero-Cost Architecture** agar mudah dipelihara oleh tim operasional tanpa perlu menyewa server VPS khusus, namun tetap memenuhi standar keamanan aplikasi internal perusahaan:

```mermaid
flowchart LR
    subgraph Client["Tier 1: Frontend PWA (Browser / Android / Windows)"]
        UI["index.html + css/style.css + tailwind.min.css"]
        JS["Modular Vanilla JS (js/app.js + 14 modul)"]
        SW["Service Worker (sw.js) + manifest.json"]
        LS["Scoped LocalStorage (Cache COA, Notes, Preferensi)"]
    end

    subgraph Edge["Tier 2: Security & Auth Layer (Vercel Serverless)"]
        AUTH["/api/auth.js<br/>Validasi NPK, Rate-Limit, HMAC Cookie & Bearer"]
        PROXY["/api/proxy.js<br/>Verifikasi Sesi, RBAC Admin, Inject Scope_ID & Secret"]
    end

    subgraph Backend["Tier 3: Data Engine (Google Workspace)"]
        GAS["Google Apps Script (kode.gs)<br/>doGet & doPost REST JSON API + LockService"]
        GS["Google Sheets (7 Sheet Terkelola)<br/>Master GL, YYY, Tax Rules, Log, Karyawan, SPC, User_Notes"]
    end

    UI --> JS
    JS <--> LS
    JS -->|"POST/GET + Cookie & Bearer"| AUTH
    JS -->|"GET/POST + Cookie & Bearer"| PROXY
    AUTH -->|"Server-to-Server + GAS_SECRET_TOKEN"| GAS
    PROXY -->|"Server-to-Server + GAS_SECRET_TOKEN"| GAS
    GAS <--> GS
```

### Mengapa Arsitektur Ini Dipilih?
1. **Google Sheets sebagai Database Operasional**: Tim finance/admin sudah terbiasa mengelola daftar COA, kode YYY, aturan pajak, dan daftar karyawan aktif di spreadsheet tanpa perlu belajar SQL.
2. **Vercel Serverless Proxy sebagai Pelindung Kredensial**: URL Web App Google Apps Script dan `GAS_SECRET_TOKEN` tidak pernah dikirim ke browser. Browser hanya berbicara ke `/api/auth` dan `/api/proxy`.
3. **Vanilla JavaScript Modular + Precompiled CSS**: Tanpa ketergantungan *framework* berat atau *build pipeline* kompleks, menghasilkan *First Contentful Paint* sangat cepat bahkan di HP Android kelas menengah.

---

## 2. Struktur Direktori Proyek

```text
expenseflow-astra-so/
├── index.html                  # App Shell SPA (Login Gate, Sidebar, Header, 4 Views, Modals)
├── manifest.json               # Konfigurasi instalasi PWA (ikon, warna tema, display standalone)
├── sw.js                       # Service Worker (cache App Shell & strategi stale-while-revalidate)
├── vercel.json                 # Routing & header keamanan HTTP (CSP, X-Frame-Options, dll.)
├── .gitignore                  # Mencegah kode.gs, data-audit/, *.xlsx, .env masuk ke GitHub
├── api/
│   ├── auth.js                 # Serverless Endpoint: Login NPK, Verify Sesi 30 hari, Logout
│   └── proxy.js                # Serverless Endpoint: Proxy terautentikasi + RBAC + Scope_ID injection
├── css/
│   ├── tailwind.min.css        # Utility CSS statis terkompilasi
│   └── style.css               # Design System Tokens (Midnight Dark & Arctic Light), Glassmorphism, Custom Dropdown
├── js/
│   ├── app.js                  # Entry point, Router SPA (switchView), Keyboard Shortcuts, Boot Auth
│   ├── data/
│   │   └── coa-data.js         # Struktur kategori BAB & fallback struktur awal
│   └── modules/
│       ├── auth.js             # Pengontrol Login Gate NPK, Sesi 30 hari, RBAC UI (syncAdminOnlyUi)
│       ├── storage.js          # Scoped LocalStorage Manager (isolasi data per scopeId NPK)
│       ├── api.js              # Sinkronisasi Google Sheets, Mutasi Admin, & Cloud Sync User_Notes
│       ├── utils.js            # Theme engine, Tax UU HPP simulator, Custom Dropdown Enhancer, Header Scroll Glass
│       ├── dashboard.js        # Render metrik, Quick Reference, Account Directory, My Workspace & Journal
│       ├── coa.js              # Halaman Book (Daftar, Hierarki, Kode YYY, Pajak UU HPP, Riwayat, Detail Drawer)
│       ├── search.js           # Smart Search (Stage 1) & Compliant BPH Generator 9-Char (Stage 2)
│       ├── notes.js            # Catatan Pribadi, Pengingat Tanggal, & Template BPH Siap 1-Klik Salin
│       ├── contribute.js       # Modal Tambah/Edit Pola BPH & Kode YYY (Khusus Admin)
│       ├── reference.js        # Modal Detail Akun Cepat & Editor Akses Cepat (Quick Reference)
│       ├── settings.js         # Halaman Setting Desktop 2-Kolom & Mobile Grouped List + Master SPC Admin
│       ├── pwa.js              # Handler beforeinstallprompt, modal panduan install, & update SW
│       ├── hero-scene.js       # Animasi Parallax 3D Hero GPU-only & IntersectionObserver
│       └── modals.js           # Helper utilitas modal pendukung
├── assets/
│   ├── hero-3d/                # Aset ilustrasi 3D WebP & PNG multi-lapis
│   └── icons/                  # Ikon PWA 48/128/192/256/512px, Maskable, Apple Touch, Favicon
└── kode.gs                     # [LOKAL ONLY - di-.gitignore] Backend Google Apps Script
```

---

## 3. Panduan Pembuatan Langkah demi Langkah (Tahap 1 s.d. Tahap 8)

### Tahap 1 — Penyiapan Database Google Sheets
1. Buat 1 file Google Spreadsheet baru (misal: `DataBase_COA_Operating_Expenses_SO_2026_ASTRA`) dan catat **Spreadsheet ID** dari URL-nya.
2. Siapkan 5 sheet awal (2 sheet tambahan `Master_SPC` dan `User_Notes` akan dibuat otomatis oleh `kode.gs`):
   - **`Master GL Reference`** (18 kolom `A–R`): berisi 373 pola biaya lengkap dengan `ID_Pola`, `GL_Account` (format teks 11 digit), `Nama_GL_Account`, `Kategori_BAB`, `Kode_YYY`, `Aktivitas_Inti`, `Template_BPH`, `Contoh_BPH_Riil`, `Status_Kode`, `Konteks_Pilihan`, `Skor_Popularitas`, `Tax_Flag`, `Catatan_Audit_Pajak`, `Jenis_Pajak`, `Tarif_Persentase`, `Rumus_Cara_Hitung`, `Langkah_Pemotongan`, `Dasar_Hukum`.
   - **`Referensi Kode Aktivitas`**: daftar 88+ kode YYY resmi (`CAF`, `CUC`, `MET`, `SHP`, `PLN`, `RPR`, dst.) beserta keterangan aktivitas.
   - **`Tax_Rules_UU_HPP`**: referensi 4 kategori pajak resmi (`POTENSI_PPH_23`, `POTENSI_PPH_21`, `POTENSI_PPH_4_2`, `NON_OBJEK_PPH`) beserta tarif, rumus, langkah pemotongan, dan dasar hukum.
   - **`Log_Kontribusi_BPH`**: header 15 kolom untuk mencatat seluruh riwayat perubahan Master Data oleh Admin.
   - **`Master_Karyawan`**: minimal kolom `NPK` (format Plain Text agar nol di depan terjaga), `STATUS` (`AKTIF` / `NONAKTIF`), dan `AKSES` (`ADMIN` / `USER`).

---

### Tahap 2 — Pembangunan Backend Google Apps Script (`kode.gs`)
1. Dari Google Spreadsheet, buka menu **Ekstensi → Apps Script** dan beri nama proyek `Backend ExpenseFlow`.
2. Susun modul fungsi di `kode.gs`:
   - **Konfigurasi & Keamanan**: `DEFAULT_SECRET_TOKEN` (atau simpan di *Project Settings → Script Properties* dengan key `SECRET_TOKEN`), `SPREADSHEET_ID`, dan fungsi pembanding aman `constantTimeEquals()`.
   - **Manajemen Sesi Server**: `createServerSession()` (masa berlaku 30 hari, disimpan di `CacheService` + `PropertiesService`), `validateServerSessionToken()` (cek ulang status `AKTIF` di `Master_Karyawan`), dan `computeScopeId()` (HMAC/SHA-256 16 karakter dari NPK untuk isolasi data).
   - **Otorisasi Berlapis**: `authorizeApiAccess()` menerima token server (`GAS_SECRET_TOKEN` dari Vercel Proxy) maupun `sessionToken` langsung.
   - **Endpoint `doGet(e)`**:
     - `GET_ALL`: mengembalikan seluruh snapshot `masterGL`, `activityCodes`, `taxRules`, `customSpcTypes`, dan `recentHistory` dalam 1 panggilan cepat.
     - `GET_USER_NOTES`: mengembalikan catatan milik `scopeId` pengguna (otomatis membuat sheet `User_Notes` jika belum ada).
     - `AUTH_VERIFY`: memverifikasi status sesi & keaktifan NPK.
   - **Endpoint `doPost(e)`** (menggunakan `LockService.getScriptLock()` untuk mencegah tabrakan penulisan bersamaan):
     - `AUTH_NPK_LOGIN` / `AUTH_LOGOUT`: validasi NPK & manajemen sesi.
     - `SAVE_USER_NOTES` (**All Roles**): menulis ulang hanya baris milik `scopeId` pengguna yang sedang login.
     - `ADD_BPH_PATTERN`, `UPDATE_BPH_PATTERN`, `ADD_KODE_AKTIVITAS`, `UPDATE_TAX_RULE`, `ADD_SPC_TYPE`, `DELETE_SPC_TYPE` (**Khusus Admin** — dicek lewat `ADMIN_ONLY_ACTIONS` dan dicatat ke `Log_Kontribusi_BPH`).
3. Klik **Terapkan → Deployment baru → Aplikasi Web** dengan pengaturan *Jalankan sebagai: Saya* dan *Yang memiliki akses: Siapa saja*, lalu salin **URL Web App**.
4. Untuk pembaruan kode berikutnya, selalu gunakan **Terapkan → Kelola deployment → Edit → Versi baru → Terapkan** agar URL Web App tetap sama.

---

### Tahap 3 — Pembangunan Layer Keamanan Serverless Vercel (`api/auth.js` & `api/proxy.js`)
1. Buat `api/auth.js`:
   - **`POST /api/auth` (`LOGIN_NPK`)**: meneruskan NPK ke Apps Script (`AUTH_NPK_LOGIN`), melakukan *rate-limiting* per IP (maks 6 gagal / 5 menit), lalu menandatangani payload sesi `{ scopeId, role, ws, gasSessionToken, iat, exp }` menggunakan **HMAC-SHA256** (`AUTH_SESSION_SECRET`) dengan TTL **30 hari**. Mengirim cookie `HttpOnly; SameSite=Lax; Secure` sekaligus mengembalikan `sessionToken` di JSON sebagai cadangan `Bearer` untuk PWA mobile.
   - **`GET /api/auth`**: memverifikasi cookie atau header `Authorization: Bearer`. Melakukan cek status `NPK_INACTIVE` tanpa memutus sesi pada gangguan jaringan sementara, serta melakukan **sliding refresh 30 hari** di setiap kunjungan.
   - **`POST /api/auth` (`LOGOUT`)**: mencabut sesi di GAS dan menghapus cookie.
2. Buat `api/proxy.js`:
   - Memanggil `verifyRequestSession(req)` pada setiap request. Menolak dengan `401` jika tidak valid.
   - **Penegakan RBAC Server-Side**: jika `action` termasuk `ADMIN_ONLY_ACTIONS` dan `role !== 'admin'`, langsung menolak dengan `403 FORBIDDEN_ADMIN_ONLY`.
   - **Isolasi Catatan Pribadi Anti-Spoofing**: pada `GET_USER_NOTES` dan `SAVE_USER_NOTES`, server menyuntikkan `scopeId` langsung dari token sesi terverifikasi (`sessionCheck.payload.scopeId`), bukan mempercayai input dari browser.
   - Menambahkan `GAS_SECRET_TOKEN` server-side lalu meneruskan request ke `GAS_WEBAPP_URL`.

---

### Tahap 4 — Perancangan Design System & CSS (`css/style.css`)
1. **Sistem Token Terpusat (`:root` & `html.dark`)**:
   - **Midnight Dark**: Canvas `#0B1220`, Card Surface `#172338`, Elevated `#1F2F4A`, Border `#334766`, Accent `#2563EB` / `#60A5FA`.
   - **Arctic Light**: Canvas `#E4ECF7`, Card Surface `#FFFFFF`, Elevated `#F1F5F9`, Border `#CBD5E1`, Primary `#2563EB`, Text `#0F172A`.
2. **Glassmorphism Adaptif**:
   - **Top Header (`.glass-header`)**: solid bersih saat `scrollTop <= 8`, berubah halus menjadi kaca buram (`backdrop-filter: blur(20px) saturate(180%)`) dengan kelas `.is-scrolled` saat konten di-scroll di belakangnya.
   - **Mobile Bottom Navbar (`.mobile-bottom-nav`)**: melayang dengan efek kaca buram di kedua tema, otomatis nonaktif hanya jika pengguna memilih mode *Lightweight*.
3. **Custom Dropdown ExpenseFlow (`.ef-select-*`)**:
   - Menggantikan seluruh `<select>` bawaan sistem Android/Windows dengan popup portal di layer teratas (`z-index: 95`), anti-terpotong (*auto-flip* atas/bawah & *horizontal clamp*), indikator centang aktif, serta dukungan keyboard penuh.

---

### Tahap 5 — Implementasi Frontend Modular (`index.html` & `js/`)
1. **App Shell (`index.html`)**:
   - Menyusun layar Login Gate (`#authLoginScreen`), App Shell tersembunyi hingga login (`#appWorkspaceShell`), Desktop Sidebar, Top Header overlay, 4 kontainer view (`#view-dashboard`, `#view-coa`, `#view-notes`, `#view-account`), Mobile Bottom Nav, dan seluruh modal (Smart Search, BPH Generator, Notes, Contribute Admin, Quick Ref Editor, PWA Install, Reset Cache).
2. **Urutan Muat Modul & Lifecycle (`js/app.js`)**:
   - `initTheme()` & `initDesktopSidebar()` dijalankan instan sebelum render pertama (mencegah *flash of wrong theme*).
   - `initAuthGate()` memverifikasi sesi ke `/api/auth` (dengan *grace fallback* bila offline/jaringan lambat).
   - Setelah terautentikasi, `onWorkspaceAuthenticated(session)` mengaktifkan `StorageManager.setActiveScope(session.scopeId)`, memuat cache lokal secara instan (0ms), lalu menyinkronkan Master COA (`fetchFromGoogleSheets`) dan Catatan Pribadi (`fetchUserNotesFromCloud`) di latar belakang.
3. **Modul Inti**:
   - `storage.js`: seluruh key `localStorage` diberi prefiks `scopeId` sehingga login bergantian di 1 komputer tidak mencampur data antar karyawan.
   - `search.js`: mesin pencarian cepat ter-memoisasi + **BPH Generator** dengan validasi 9 karakter (`XXXXX-YYY`), proteksi angka nol (`0`) vs huruf `O`, dukungan kode operasional `V000X`/`V001X`/`SP22X`, dan tombol `Pakai Contoh` dari `Contoh BPH Riil`.
   - `coa.js`: 5 tab referensi, toggle Kartu/Tabel mobile (GL sticky kiri), panel detail slide-over dengan **Simulasi Potong PPh UU HPP** interaktif, dan tombol `Simpan ke Notes`.
   - `notes.js`: CRUD catatan & template BPH pribadi dengan tombol 1-klik `Salin BPH`, filter `Template BPH`, dan `scheduleCloudNotesSync()` (*debounced 450ms*) ke `User_Notes`.
   - `settings.js`: layout adaptif Desktop 2-kolom (navigasi card `256px` + konten `max-w-[1360px]`) dan Mobile Grouped List, kontrol tampilan, serta manajemen `Master_SPC` khusus Admin.

---

### Tahap 6 — Pengemasan Progressive Web App (PWA)
1. **`manifest.json`**: mengatur `name`, `short_name`, `display: "standalone"`, `start_url`, `theme_color`, `background_color`, serta rangkaian ikon presisi (`48px`, `128px`, `192px`, `256px`, `512px`, dan `maskable-512px`) bebas artefak sudut di Windows & Android.
2. **`sw.js`**: menerapkan *precaching* App Shell dengan penomoran versi cache (`CACHE_NAME`), `self.skipWaiting()` + `clients.claim()` agar pembaruan langsung aktif, serta strategi *Network-First* untuk API/HTML dan *Cache-First* untuk aset statis.
3. **`js/modules/pwa.js`**: menangkap event `beforeinstallprompt` untuk tombol **Install App** native serta menyediakan panduan instalasi iOS/Desktop otomatis.

---

### Tahap 7 — Pengujian & Quality Assurance
1. **Validasi Sintaksis Otomatis**: jalankan `node --check` pada seluruh file `api/*.js`, `js/*.js`, `js/modules/*.js`, `sw.js`, dan `vm.Script` pada `kode.gs`.
2. **Uji Keamanan & RBAC**: pastikan akun `member` tidak melihat tombol edit/tambah Master dan mendapat respons `403` jika mencoba memanggil endpoint mutasi secara langsung.
3. **Uji Multi-Device & Persistensi Sesi**: verifikasi penutupan/pembukaan ulang PWA tidak memaksa login ulang, dan catatan yang dibuat di laptop otomatis muncul saat login NPK yang sama di HP.

---

### Tahap 8 — Deployment Produksi (GitHub + Vercel)
1. Pastikan `.gitignore` mengecualikan `kode.gs`, `*.gs`, `data-audit/`, `*.xlsx`, `*.csv`, dan `.env*` agar rahasia dan data internal tidak pernah terunggah ke repositori Git.
2. Push kode frontend & serverless (`index.html`, `css/`, `js/`, `api/`, `assets/`, `manifest.json`, `sw.js`, `vercel.json`) ke branch `main` di GitHub.
3. Hubungkan repositori ke **Vercel**, lalu isi **Environment Variables** pada *Project Settings → Environment Variables*:
   - `GAS_WEBAPP_URL`: URL Web App deployment dari Google Apps Script.
   - `GAS_SECRET_TOKEN`: token rahasia yang sama dengan `kode.gs`.
   - `AUTH_SESSION_SECRET`: string acak panjang (minimal 32 karakter) untuk penandatanganan HMAC-SHA256 cookie sesi.
4. Trigger deploy produksi Vercel dan lakukan pengujian *end-to-end* pada domain HTTPS aktif.
