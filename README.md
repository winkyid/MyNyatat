# MyNyatat FTTH — Web App Pencatatan & Manajemen Work Order Teknisi Wi-Fi

Aplikasi web internal pribadi untuk teknisi instalasi Wi-Fi / FTTH berbasis **Next.js (App Router) + Tailwind CSS** (siap deploy ke **Vercel**) dengan backend database **Appwrite.io**.

## Fitur Utama

1. **Paste & Parse Tiket WA (Format Acak/Tidak Seragam):**
   - Mengekstrak field utama (`Sales Id`, `Sales Name`, `Customer ID`, `Request No`, `Request Date`, `City`, `Cluster`, `Address`, `Produk`, `Promo LIST`, `Pembayaran`, `Payment Status`, `Payment Amount`, `Payment Date`).
   - Mendeteksi nama & nomor HP di luar blok utama (`Nama; ...`, `No; ...`, `Zakh +62 ...`, `Name: ...`, `Phone: ...`, `📲 Nomor Alternatif ...`), link Google Maps (beserta ekstraksi koordinat jika ada di URL), dan catatan foto rumah.
2. **Paste & Parse Data WO Telegram + Auto-Extract FAT:**
   - Mengekstrak `WO Number`, `Subscription ID`, `Coordinates`, `Task Type`, `Task Status`, `Team`, `Customer Name`, `Contact Number`, `IKR Date`, `Slot Time`, `Area`, `Cluster Name`, `Homepass ID`, `Ticket No`, dan `Service Address`.
   - Otomatis mengekstrak kode FAT dari `Homepass ID` (contoh: `PLK.100.0301.PLK.GR1124.BTG-9.001.A08.1156452` → segmen mentah `BTG-9.001.A08` → label terbaca `BTG-9.001 FAT.A08`).
3. **Pemisahan Data FAKE vs REAL per WO:**
   - **Data Fake (Aktivasi Aplikasi Internal):** Koordinat fake, label/catatan FAT fake, catatan foto rumah fake, dan status foto FAT fake **wajib berlabel**.
   - **Data Real (Evident Maintenance Lokal):** Koordinat real (dengan tombol ambil GPS HP), `SN ONT`, `MAC ONT`, catatan foto rumah/FAT real, dan 4 checklist dokumentasi lapangan (`Foto modem belakang`, `Foto kabel dalam rumah`, `Foto penempatan ONT`, `Foto jalur kabel dalam FAT`).
   - **KET (`PSB` / `CP`):** Input wajib **Customer ID Lama** saat memilih `CP`.
4. **Status Tag Editable Kapan Saja:**
   - `In Progress`, `Pending`, `Pending Aktivasi Only`, `Sudah Terpasang`.
5. **5 Tab Dashboard Ergonomis (Desktop & Mobile):**
   - **Input & Parser** | **Daftar WO** | **Rekap Fake vs Real** | **Template & Export Chat** | **Appwrite & Pengaturan**.
   - Desktop memakai **sidebar** modern; HP memakai **bottom navigation** dengan ikon & label.
6. **Kamera & Upload Foto WO (Baru):**
   - Tombol **Kamera** membuka kamera native HP (`capture="environment"`), tombol **Galeri / File** membuka picker foto, plus **drag & drop** di desktop.
   - Foto otomatis dikompres (±1600px, JPEG ±82%) sebelum diunggah agar hemat kuota.
   - Kategori foto Fake & Real sesuai checklist evident; foto yang diunggah otomatis menandai checklist terkait.
   - Disimpan ke **Appwrite Storage** (bucket `wo_photos`) saat tombol Simpan ditekan. Jika bucket belum disiapkan, foto otomatis disimpan lokal di **IndexedDB**.
   - Galeri foto di detail WO: preview, lightbox, download, dan hapus foto.
7. **Folder per Tanggal + Export ZIP:**
   - Setiap WO punya **folder tanggal** (`YYYY-MM-DD`) yang bisa diganti (Hari ini / Kemarin / tanggal custom).
   - Daftar WO otomatis dikelompokkan per folder tanggal (collapsible) dengan jumlah WO & foto.
   - Export **ZIP Foto** menghasilkan struktur folder fisik asli:
     ```
     2026-12-14/
       WO-123_Customer/
         rumah_real_01.jpg
         fat_real_01.jpg
         ...
     ```
   - ZIP bisa diunduh per WO, per folder tanggal, atau semua data sekaligus.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` dan isi kredensial Appwrite kamu *(opsional: tanpa `.env.local`, aplikasi tetap bisa dicoba langsung menggunakan Mode Lokal / `localStorage` + foto di IndexedDB)*. Isi juga `NEXT_PUBLIC_APPWRITE_BUCKET_ID=wo_photos` bila ingin foto tersimpan di Appwrite Storage:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependensi dan jalankan dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Buka [http://localhost:3000](http://localhost:3000).

## Setup Appwrite.io & Deploy ke Vercel

Lihat panduan langkah demi langkah di [APPWRITE_SETUP.md](./APPWRITE_SETUP.md) atau langsung di Tab **Appwrite & Pengaturan** di dalam aplikasi.
