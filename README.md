# Storis

Aplikasi web NAS pribadi bergaya Google Drive (Light Mode) untuk satu pengguna di jaringan lokal.

## Fitur Utama

* **Manajemen File & Folder:** Browse (Grid & List), buat folder, rename, pindah, dan pencarian.
* **Batas Kuota 80% Otomatis:** Menghitung kapasitas disk nyata via `fs.statfs` dan memblokir upload/ekstraksi yang melewati 80% kapasitas partisi.
* **Chunked Upload & Preview Media:** Upload file besar per potongan (5 MB), preview foto asli, audio, PDF, teks, dan streaming video HTTP `206 Partial Content`.
* **Trash / Recycle Bin:** Soft-delete ke `.storis-trash` dengan fitur Restore dan Hapus Permanen.
* **Import & Export ZIP:** Kompresi ZIP streaming dan ekstraksi ZIP aman dengan proteksi Zip Slip.

## Menjalankan di Laptop (Development)

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Menjalankan via Docker (Laptop & Server NAS)

1. Salin dan sesuaikan environment variable:
   ```bash
   cp .env.example .env
   ```
2. Bangun dan jalankan container:
   ```bash
   docker compose up -d --build
   ```
   Untuk server NAS asli, arahkan `STORIS_HOST_DATA_DIR` pada `.env` ke mount disk NAS (misalnya `/mnt/nas-data`).

## Reverse Proxy Nginx (`storis.local.server`)

Contoh konfigurasi Nginx untuk mengakses Storis di `http://storis.local.server`:

```nginx
server {
    listen 80;
    server_name storis.local.server;
    client_max_body_size 0;

    location / {
        proxy_pass http://127.0.0.1:3095;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
    }
}
```
