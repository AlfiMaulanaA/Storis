# Storis — Desain Sistem NAS Pribadi (Google Drive-like)

**Tanggal:** 2026-12-11  
**Status:** Draft (Menunggu Review & Persetujuan)  
**Target Lingkungan:** Pengembangan lokal di laptop -> Deployment ke server NAS pribadi via Docker

---

## 1. Tujuan & Latar Belakang (Intent & Why)

**Storis** adalah aplikasi web NAS pribadi bergaya Google Drive yang dirancang khusus untuk **satu pengguna (pemilik tunggal)**. Tujuannya adalah menyediakan pusat penyimpanan dan manajemen file, foto, serta video di jaringan lokal rumah/kantor tanpa bergantung pada layanan cloud pihak ketiga.

Sistem ini dikembangkan dan diuji terlebih dahulu di laptop lokal agar seluruh alur kerja (upload file besar, preview media, import/export ZIP, pembatasan kapasitas) matang sebelum dipindahkan ke server NAS asli. File disimpan secara langsung mengikuti struktur folder sistem operasi (bukan dienkapsulasi ke format database tertutup) sehingga data tetap aman, mudah di-backup, dan mudah diakses langsung dari server kapan saja.

---

## 2. Goals, Non-Goals, dan Anti-Goals

### Goals
1. **Manajemen File & Folder Lengkap:** Browse (grid & list), buat folder, rename, pindah (move), **hapus ke Trash / Recycle Bin** (dengan fitur Restore & Hapus Permanen), ganti/update file, dan pencarian file/folder.
2. **Upload File Besar yang Stabil:** Mendukung upload banyak file sekaligus maupun file berukuran besar (hingga gigabyte) melalui *chunked upload* dengan progress bar dan kemampuan lanjut/retry per bagian.
3. **Batas Kapasitas Otomatis 80%:** Menghitung otomatis 80% dari kapasitas total disk penyimpanan (dalam GB/TB), menampilkannya di UI, dan menolak operasi tulis yang akan membuat penggunaan disk melewati batas 80%.
4. **Preview Media Langsung di Browser:**
   * **Foto:** JPG, PNG, WebP, GIF, SVG.
   * **Video:** MP4, WebM, MOV (melalui *HTTP Range streaming* agar bisa di-seek tanpa mengunduh seluruh file).
   * **Audio & Dokumen:** MP3/WAV, PDF, dan file teks/kode.
5. **Import & Export ZIP:** Mengunduh satu folder atau banyak file terpilih sebagai arsip `.zip` secara streaming, serta mengekstrak file `.zip` yang diunggah langsung ke folder tujuan.
6. **Akses Responsif Multi-Perangkat:** Nyaman digunakan lewat browser di HP, laptop, dan komputer pada jaringan lokal.
7. **Keamanan Pemilik Tunggal:** Dilindungi login pribadi; tidak ada pendaftaran user baru dan tidak diekspos ke internet publik.
8. **Portabel Laptop -> Server:** Menggunakan Docker Compose sehingga perpindahan dari laptop ke server hanya perlu mengganti path volume penyimpanan.

### Non-Goals
* Multi-user, manajemen role/tim, atau fitur berbagi link publik ke orang lain.
* Ekspos ke internet publik (konfigurasi domain publik, reverse proxy publik, atau port forwarding).
* Manajemen hardware/OS server (pembuatan RAID/ZFS pool, SMART disk health, atau partisi disk).
* Aplikasi mobile native (Android/iOS) atau desktop background sync client.

### Anti-Goals
* **Vendor/App Lock-in:** Mengubah nama file menjadi hash acak atau menyimpannya sebagai BLOB di database sehingga file tidak bisa dibaca langsung lewat file manager OS.
* **Konsumsi RAM Berlebih (OOM):** Memuat seluruh file upload atau hasil kompresi ZIP berukuran gigabyte ke dalam memori Node.js.
* **Disk Penuh 100%:** Membiarkan upload memenuhi partisi hingga 100% yang dapat membuat sistem operasi server macet.

---

## 3. Batasan Sistem (Constraints)

* **Akses Lokal & Single-Owner:** Hanya berjalan di jaringan lokal dan hanya untuk 1 akun pemilik.
* **Batas 80% Disk:** Semua perhitungan kuota didasarkan pada partisi tempat `STORIS_DATA_DIR` berada. Jika total kapasitas disk misalnya `500 GB`, maka batas maksimal yang diizinkan adalah `400 GB (80%)`. Operasi upload, duplikasi, atau ekstraksi ZIP harus ditolak jika penggunaan disk akan melampaui `80%` dari total kapasitas partisi tersebut.
* **Runtime Node.js Penuh:** Next.js harus berjalan di runtime Node.js penuh (bukan Edge/Serverless) agar dapat mengakses filesystem lokal (`fs`), `fs.statfs`, dan melakukan *streaming* I/O secara langsung.

---

## 4. Pendekatan yang Dipertimbangkan (Approaches)

1. **Frontend React/Next.js + Backend Python (FastAPI) + Docker**
   * *Trade-off:* Kuat untuk streaming file besar dan manipulasi media/ZIP di Python, tetapi membutuhkan pengelolaan dua codebase dan dua proses terpisah saat development.
2. **Monolith TypeScript — Next.js Full-Stack + SQLite + Docker *(Dipilih)***
   * *Alasan dipilih:* Pemilik project memilih pendekatan satu codebase TypeScript agar lebih ringkas dikembangkan dan diuji di laptop.
   * *Trade-off:* Penanganan *streaming* upload file besar dan pembuatan ZIP di Node.js/Next.js Route Handler harus dirancang hati-hati (menggunakan chunking dan stream pipe) agar tidak membebani memori atau terkena batas body size default.
3. **Backend Python (FastAPI) + HTML/HTMX**
   * *Trade-off:* Ringan, tetapi interaksi UI layaknya Google Drive (drag-and-drop, galeri media, multi-select di HP/desktop) jauh lebih terbatas.

---

## 5. Arsitektur & Cara Kerja

### 5.1 Tech Stack
* **Framework:** Next.js (App Router, TypeScript) dengan output `standalone` untuk Docker.
* **Styling & UI:** Tailwind CSS (desain responsif mobile-first dan desktop).
* **Database Metadata:** SQLite lokal (disimpan di direktori metadata terpisah dari folder file user, misal `STORIS_META_DIR/storis.db`) untuk menyimpan konfigurasi auth, status upload sementara, dan cache indeks pencarian file.
* **Penyimpanan File:** Filesystem langsung di `STORIS_DATA_DIR`.

### 5.2 Manajemen Kuota 80%
* Setiap pengecekan kapasitas memanggil `fs.statfs(STORIS_DATA_DIR)` untuk membaca `totalBytes` dan `freeBytes` pada partisi aktual.
* Perhitungan:
  * `maxAllowedBytes = Math.floor(totalBytes * 0.80)`
  * `currentUsedBytes = totalBytes - freeBytes`
  * `remainingQuotaBytes = Math.max(0, maxAllowedBytes - currentUsedBytes)`
* Nilai ini ditampilkan di UI secara jelas (contoh: `Terpakai 120.5 GB / Batas 400.0 GB (80% dari 500.0 GB)`).
* **Penegakan Batas:**
  * *Preflight check* saat inisiasi upload atau ekstraksi ZIP: jika `incomingSize > remainingQuotaBytes`, sistem langsung menolak dengan HTTP `413` / `507 Insufficient Storage` beserta info sisa GB yang tersedia.
  * Pengecekan ulang saat proses penulisan/ekstraksi selesai atau tiap chunk agar upload paralel tidak melebihi batas.

### 5.3 Upload File Besar (Chunked Upload)
* File berukuran besar dipecah di browser menjadi potongan (chunk) berukuran tetap (misal 5–10 MB per request) dan dikirim berurutan/terkontrol ke endpoint upload.
* Potongan sementara ditulis ke folder tersembunyi di partisi yang sama (`STORIS_DATA_DIR/.storis-tmp/<uploadId>`) agar ketika seluruh chunk lengkap, pemindahan ke folder tujuan bersifat *atomic rename* tanpa menyalin ulang data.
* Folder `.storis-tmp` disembunyikan dari daftar file normal di UI.

### 5.4 Preview, Thumbnail, & Streaming Media
* **Video & Audio *(keputusan arsitektur kami)*:** Endpoint file serving mendukung header `Range` (`HTTP 206 Partial Content`) menggunakan `fs.createReadStream(targetPath, { start, end })` agar pemutaran video/audio berjalan mulus dan mendukung *seek* tanpa membebani CPU server dengan *transcoding* `ffmpeg`. Jika codec video tidak didukung oleh browser (misal HEVC pada beberapa file `.MOV`), pemutar video menampilkan fallback yang rapi beserta tombol **Download**.
* **Foto & Grid View:** Memuat gambar asli secara langsung (`loading="lazy"`) tanpa pembuatan cache thumbnail terpisah, serta menggunakan ikon/badge standar untuk file video agar aplikasi dan image Docker tetap ringan.
* **Dokumen & Teks:** PDF dan file teks disajikan dengan `Content-Type` yang tepat serta header `X-Content-Type-Options: nosniff`.

### 5.5 Trash / Recycle Bin (Soft Delete)
* Menghapus file atau folder akan memindahkannya terlebih dahulu ke direktori tersembunyi `STORIS_DATA_DIR/.storis-trash/<trashId>` *(keputusan implementasi kami: disimpan di partisi yang sama agar pemindahan bersifat atomic rename)*.
* Metadata asal (path asli, nama asli, ukuran, waktu hapus) disimpan di SQLite untuk mendukung fitur **Restore** ke lokasi semula maupun **Hapus Permanen / Kosongkan Trash**.
* File di dalam `.storis-trash` tetap memakan ruang disk nyata dan tetap dihitung ke dalam batas kuota **80%** sampai dihapus permanen.
* Direktori `.storis-trash` disembunyikan dari tampilan folder normal dan hanya diakses melalui menu **Trash** di UI.

### 5.6 Import & Export ZIP
* **Export ZIP:** Folder atau kumpulan file yang dipilih di-stream langsung ke response HTTP (`Content-Disposition: attachment`) tanpa menumpuk file ZIP utuh di RAM maupun menyisakan file sampah di disk.
* **Import / Extract ZIP:** File `.zip` yang diunggah dapat diekstrak ke folder tujuan dengan:
  * Validasi ketat anti **Zip Slip** (menolak entri ZIP yang mengarah keluar folder tujuan).
  * Pengecekan estimasi ukuran hasil ekstraksi terhadap `remainingQuotaBytes` (batas 80%).

### 5.7 Keamanan & Autentikasi
* **Single-Owner Login:** Password pemilik dikonfigurasi melalui environment variable (`STORIS_PASSWORD` atau hash-nya) saat container/server dijalankan.
* **Session:** Cookie `HttpOnly`, `SameSite=Lax`, ditandatangani secara kriptografis (HMAC-SHA256) dengan secret dari environment variable (`STORIS_SESSION_SECRET`).
* **Path Traversal Guard:** Setiap path yang diterima dari API dinormalisasi dan divalidasi bahwa `resolvedPath` selalu berada di dalam `STORIS_DATA_DIR` (dan bukan `.storis-tmp` atau `.storis-trash`).

### 5.8 UI / UX Design System (Simple Google Drive-Style Light Mode & Anti-Slop)
* **Tema Warna Terkendali (Light Mode Bersih, Tanpa Slop):**
  * **Basis Netral + 1 Aksen:** Latar utama putih (`#FFFFFF`) dan permukaan sekunder abu-abu sangat terang (`#F8FAFC` / `#F1F5F9`), border halus (`#E2E8F0`), teks utama gelap (`#0F172A`), dan teks sekunder (`#475569`). **Satu aksen biru** (`#1A73E8`) dipakai secara terarah hanya untuk tombol aksi utama (`+ Baru`), item navigasi aktif, dan focus ring.
  * **Status Kuota 80% Fungsional:** Warna hijau (`#10B981`), amber (`#F59E0B`), dan merah (`#F43F5E`) hanya digunakan sebagai sinyal status nyata pada bar kapasitas penyimpanan (`120.5 GB dari 400.0 GB`), bukan sebagai dekorasi.
  * **Tipografi & Angka:** Sans-serif bersih yang mudah dibaca di layar file manager, dengan `tabular-nums` untuk ukuran file dan angka GB agar kolom tabel rata.
* **Aturan Anti-Slop Visual & Komponen:**
  * **Flat Ground, Elevation Bermakna:** Kartu file/folder dan sidebar duduk rata (*flat*); shadow hanya dipakai pada elemen yang memang melayang (modal preview, dropdown menu, dan floating upload progress). Radius dibatasi konsisten (misal `8px` untuk kartu/input, `12px` untuk modal—tidak membuat semua elemen berbentuk *pill*).
  * **Tanpa Ornamen AI:** Tidak ada gradient biru-ungu, glassmorphism berlebih, glow, background grid, emoji di teks UI, badge dekoratif, atau status dot berkedip.
  * **Data Nyata & Empty State Jujur:** Hanya menampilkan data file, folder, dan kapasitas disk nyata. Jika folder atau Trash kosong, tampilkan empty state yang jujur dengan aksi langsung (misal tombol upload), tanpa data dummy atau kartu statistik fiktif.
  * **Kontrol 100% Fungsional:** Tidak ada menu, tombol, atau kolom tabel mati. Sidebar pada desktop berubah menjadi drawer yang dapat dibuka/tutup di HP (dengan tombol trigger, dukungan tombol `Escape`, penanda aktif yang jelas secara bentuk & bobot teks, serta hit target sentuhan `>= 44px`).
* **Struktur Layout (Responsif HP, Laptop, & Komputer):**
  * **Top Bar:** Logo **Storis**, kotak pencarian file/folder, tombol ganti tampilan (**Grid / List**), dan tombol **Logout**.
  * **Left Sidebar (Desktop) / Drawer (HP):** Tombol **`+ Baru`** (Upload File, Upload ZIP, Buat Folder), menu **Drive Saya** & **Trash**, serta widget **Penyimpanan** nyata (`terpakai GB / batas 80% GB`).
  * **Main Workspace:** Breadcrumb navigasi folder, toolbar aksi multi-select (Download ZIP, Pindah, Hapus ke Trash), serta daftar Folder & File (Grid atau List).
  * **Feedback Real-time:** Floating upload progress panel di pojok kanan bawah dan modal preview full-screen untuk foto, video, PDF, dan teks.

### 5.9 Alur Development Laptop -> Server NAS
* **Di Laptop (Development):** Menjalankan `npm run dev` dengan `.env.local` yang mengarahkan `STORIS_DATA_DIR` ke folder uji lokal (misal `./dev-storage`).
* **Simulasi & Deploy (Docker):** `Dockerfile` multi-stage + `docker-compose.yml` memetakan volume host (`./dev-storage:/data` di laptop, atau `/mnt/nas-disk:/data` di server) dan port lokal (misal `3000:3000`).

---

## 6. Yang Diserahkan ke Builder (What's Left to the Builder)

* Pemilihan library spesifik untuk SQLite driver, ZIP streaming (misal `archiver` / `yauzl`), dan komponen ikon/UI.
* Detail skema tabel SQLite untuk indeks pencarian dan pembersihan sesi upload sementara (`.storis-tmp`) yang kedaluwarsa.
* Mekanisme sinkronisasi indeks SQLite jika pengguna menambah atau menghapus file langsung melalui OS/terminal di luar aplikasi Storis.
* Detail tata letak visual, palet warna, dan interaksi UI/UX (drag-and-drop, shortcut, animasi).
