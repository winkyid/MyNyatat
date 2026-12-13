# Panduan Lengkap Setup Appwrite.io & Vercel (Tanpa Ngoding Manual)

Ikuti langkah-langkah di bawah ini secara berurutan di **Appwrite Console** (`https://cloud.appwrite.io`) dan **Vercel** (`https://vercel.com`).

---

## Langkah 1: Buat Project di Appwrite Console

1. Buka [https://cloud.appwrite.io](https://cloud.appwrite.io) dan login (atau buat akun gratis).
2. Klik **Create Project**.
3. Isi nama project, misalnya: `MyNyatat-WO` → klik **Create**.
4. Masuk ke menu **Settings** (ikon gerigi di kiri bawah) dan catat:
   - **Project ID** (contoh: `675a1b2c3d4e5f678901`)
   - **API Endpoint** (umumnya `https://cloud.appwrite.io/v1` — pastikan sesuai region project kamu, misal `https://sgp.cloud.appwrite.io/v1` jika memilih Singapore).

---

## Langkah 2: Daftarkan Web Platform (Agar Tidak Kena CORS Error)

1. Di Appwrite Console, buka menu **Overview** → scroll ke bagian **Integrations / Platforms** → klik **Add Platform** → pilih **Web App**.
2. Tambahkan platform pertama untuk testing lokal:
   - **Name**: `Localhost`
   - **Hostname**: `localhost`
   - Klik **Next** → **Skip optional steps**.
3. Tambahkan platform kedua untuk Vercel:
   - Klik **Add Platform** → **Web App**
   - **Name**: `Vercel Production`
   - **Hostname**: `*.vercel.app` (atau isi domain spesifik Vercel kamu, misal `mynyatat-wo.vercel.app`).

---

## Langkah 3: Buat Database & Collection

1. Di sidebar kiri Appwrite Console, klik **Databases**.
2. Klik **Create Database**:
   - **Name**: `wo_db`
   - **Database ID**: biarkan auto atau isi `wo_db` → klik **Create**.
   - Catat **Database ID** tersebut.
3. Di dalam database `wo_db`, klik **Create Collection**:
   - **Name**: `wo_records`
   - **Collection ID**: `wo_records`
   - Klik **Create**.

---

## Langkah 4: Atur Permissions Collection

Masuk ke collection `wo_records` → buka tab **Settings** → scroll ke bagian **Permissions**:

- **Pilihan A — Mode Pribadi Cepat (Tanpa Login):**
  1. Klik **+ Add Role** → pilih **Any**.
  2. Centang **Create**, **Read**, **Update**, dan **Delete**.
  3. Klik **Update**.

- **Pilihan B — Mode Aman dengan Login (Disarankan jika URL Vercel bisa dibuka orang lain):**
  1. Klik **+ Add Role** → pilih **Users**.
  2. Centang **Create**, **Read**, **Update**, dan **Delete** → klik **Update**.
  3. Buka menu **Auth** di sidebar kiri → tab **Users** → klik **Create User** untuk membuat 1 akun email & password khusus milikmu.
  4. Nanti saat membuka aplikasi web, masuk ke tab **Appwrite & Pengaturan** lalu login dengan email & password tersebut.

---

## Langkah 5: Buat 19 Attributes di Collection `wo_records`

Masuk ke tab **Attributes** di collection `wo_records`, lalu klik **Create Attribute** dan pilih **String** untuk masing-masing baris berikut:

| No | Attribute Key | Type | Size | Required | Default | Keterangan |
|---:|---|---|---:|---|---|---|
| 1 | `wo_number` | String | `100` | No | *(kosong)* | Nomor WO Telegram |
| 2 | `customer_id` | String | `100` | No | *(kosong)* | Customer ID / Subscription ID |
| 3 | `nama_cust` | String | `255` | No | *(kosong)* | Nama pelanggan |
| 4 | `hp_cust` | String | `100` | No | *(kosong)* | Nomor HP utama pelanggan |
| 5 | `sales_name` | String | `255` | No | *(kosong)* | Nama sales |
| 6 | `cluster` | String | `255` | No | *(kosong)* | Nama cluster / perumahan |
| 7 | `status_tag` | String | `50` | No | `In Progress` | Status tag WO |
| 8 | `ket_type` | String | `20` | No | `PSB` | `PSB` atau `CP` |
| 9 | `customer_id_lama` | String | `100` | No | *(kosong)* | ID lama (wajib jika `CP`) |
| 10 | `fat_label` | String | `150` | No | *(kosong)* | Label FAT otomatis (`BTG-9.001 FAT.A08`) |
| 11 | `koordinat_fake` | String | `100` | No | *(kosong)* | Koordinat fake aktivasi |
| 12 | `koordinat_real` | String | `100` | No | *(kosong)* | Koordinat real lapangan |
| 13 | `sn_ont` | String | `150` | No | *(kosong)* | Serial Number ONT |
| 14 | `mac_ont` | String | `150` | No | *(kosong)* | MAC Address ONT |
| 15 | `url_maps` | String | `1000` | No | *(kosong)* | Link Google Maps |
| 16 | `wa_payload` | String / Text | `65535` | No | *(kosong)* | JSON lengkap tiket WA + raw text |
| 17 | `tg_payload` | String / Text | `65535` | No | *(kosong)* | JSON lengkap WO Telegram + raw text |
| 18 | `field_data` | String / Text | `65535` | No | *(kosong)* | JSON Data Fake, Data Real, Checklist & Foto |
| 19 | `folder_date` | String | `20` | No | *(kosong)* | Folder tanggal WO (`YYYY-MM-DD`) |

> **Catatan:** Tunggu hingga seluruh status attribute berubah menjadi **Available** (biasanya 1–3 detik setelah dibuat).
>
> Jika collection lama belum punya `folder_date`, aplikasi otomatis menyimpan tanpa attribute tersebut (fallback), tetapi foto & pengelompokan tanggal tetap berjalan lewat `field_data`. Tambahkan attribute ini agar filter/index tanggal lebih cepat.

---

## Langkah 6: Buat Bucket Storage untuk Foto

1. Buka menu **Storage → Create Bucket**.
2. Isi:
   - **Name**: `Foto WO`
   - **Bucket ID**: `wo_photos`
3. Masuk tab **Settings** bucket tersebut:
   - **Maximum file size**: `20 MB` (foto sudah dikompres otomatis sebelum upload).
   - **Allowed file extensions**: `jpg, jpeg, png, webp`.
   - **Permissions**: samakan dengan collection — role **Any** (cepat) atau **Users** (aman, jika memakai login).
   - Centang **File security** hanya jika memakai role **Users**.
4. Catat **Bucket ID** untuk environment variable `NEXT_PUBLIC_APPWRITE_BUCKET_ID`.
5. Uji lewat aplikasi: tab **Appwrite & Pengaturan** → tombol **Test Bucket Foto**.

> Appwrite Storage tidak memiliki folder fisik. Aplikasi menyimpan nama file berprefix tanggal (contoh `2026-12-14__WO-123__rumah_real__2026-12-14T....jpg`) dan metadata `folder_date` di `field_data`. Folder fisik `YYYY-MM-DD/Nama-WO/` baru terbentuk saat kamu menekan tombol **ZIP Foto**.
>
> Jika bucket belum dibuat, foto otomatis disimpan lokal di browser (IndexedDB) sehingga data tidak hilang.

---

## Langkah 7: Buat Indexes (Untuk Query Cepat)

Masuk ke tab **Indexes** di collection `wo_records`, lalu buat index berikut:

1. **Index Status:**
   - **Index Key**: `idx_status_tag`
   - **Type**: `Key`
   - **Attributes**: `status_tag` (`ASC`)
2. **Index Customer ID:**
   - **Index Key**: `idx_customer_id`
   - **Type**: `Key`
   - **Attributes**: `customer_id` (`ASC`)
3. **Index WO Number:**
   - **Index Key**: `idx_wo_number`
   - **Type**: `Key`
   - **Attributes**: `wo_number` (`ASC`)
4. **Index Folder Tanggal:**
   - **Index Key**: `idx_folder_date`
   - **Type**: `Key`
   - **Attributes**: `folder_date` (`ASC`)

---

## Langkah 8: Deploy Frontend ke Vercel

1. Upload/push folder proyek ini ke repository GitHub pribadi kamu.
2. Buka [https://vercel.com](https://vercel.com) → **Add New → Project** → pilih repository tersebut.
3. Di bagian **Environment Variables**, tambahkan 5 variabel ini:
   ```env
   NEXT_PUBLIC_APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
   NEXT_PUBLIC_APPWRITE_PROJECT_ID=ISI_PROJECT_ID_KAMU
   NEXT_PUBLIC_APPWRITE_DATABASE_ID=ISI_DATABASE_ID_KAMU
   NEXT_PUBLIC_APPWRITE_COLLECTION_ID=wo_records
   NEXT_PUBLIC_APPWRITE_BUCKET_ID=wo_photos
   ```
   *(Ganti `ENDPOINT` jika project Appwrite kamu memakai endpoint region lain seperti `https://sgp.cloud.appwrite.io/v1`)*
4. Klik **Deploy**.
5. Setelah live, buka tab **Appwrite & Pengaturan** di web app → klik **Test Koneksi Appwrite** dan **Test Bucket Foto** untuk memastikan koneksi berhasil!
