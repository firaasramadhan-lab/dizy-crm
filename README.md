# dizy.id — CRM Workshop

CRM tim untuk mengelola pelanggan dan workshop kerajinan. Aplikasi dibuat dengan Vite, React, TypeScript, Tailwind CSS, Supabase, dan HashRouter. Antarmuka menggunakan bahasa Indonesia.

## Arsitektur singkat

- **Frontend:** Vite + React + TypeScript; responsif dan PWA.
- **Autentikasi dan database:** Supabase Auth + PostgreSQL. Semua akses data dibatasi oleh Row Level Security (RLS).
- **Hosting:** GitHub Pages; GitHub Actions membangun dan menerbitkan versi setiap push ke `main`.
- **WhatsApp:** tautan `wa.me` membuka chat secara manual, satu penerima setiap kali. Aplikasi tidak mengirim pesan otomatis dan tidak menggunakan library WhatsApp tidak resmi.
- **Undangan anggota:** dilakukan admin melalui Supabase Dashboard. Tidak ada server lokal/Node/Express; aplikasi GitHub Pages bersifat statis dan dapat dibuka dari perangkat anggota tim.

## Struktur folder

- `src/` — halaman dan logika aplikasi.
- `src/lib/` — klien Supabase dan validasi impor.
- `supabase/migrations/` — SQL skema dan RLS.
- `sample-data/` — CSV dummy untuk mencoba impor.
- `.github/workflows/deploy.yml` — build dan deploy otomatis.

## Memulai aplikasi di komputer

1. Pasang Node.js versi LTS.
2. Salin `.env.example` menjadi `.env`.
3. Isi URL project Supabase dan **anon/publishable key**. Jangan masukkan `service_role` key.
4. Di folder proyek jalankan `npm install`, lalu `npm run dev`.
5. Buka alamat lokal yang ditampilkan Vite.

Tanpa konfigurasi Supabase, aplikasi menampilkan halaman petunjuk konfigurasi, bukan data contoh.

## 1. Buat project Supabase

1. Buat akun di [supabase.com](https://supabase.com/) dan buat project baru.
2. Simpan URL project serta anon/publishable key dari **Project Settings → API**.
3. Pada **Authentication → Providers / Sign in**, pastikan Email aktif.
4. Pada **Authentication → Settings**, matikan pendaftaran publik (opsi **Allow new users to sign up** / **Enable sign ups**, nama tampilan dapat berubah).
5. Atur URL redirect Auth untuk alamat GitHub Pages setelah aplikasi dideploy.

## 2. Jalankan SQL

Buka **SQL Editor → New query**, tempel seluruh isi `supabase/migrations/20261215000000_initial_schema.sql`, lalu jalankan. Jangan jalankan SQL pada database yang berisi tabel dengan nama sama tanpa meninjau dampaknya terlebih dahulu.

Untuk membuat admin pertama:

1. Undang alamat email admin melalui **Authentication → Users → Invite user**.
2. Setelah profil terbentuk, jalankan perintah ini di SQL Editor dengan email admin yang benar:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'admin@contoh.id');
   ```

3. Setelah itu, admin mengundang anggota lain dari menu Supabase yang sama. Trigger database membuat profil anggota baru sebagai `staff` secara otomatis. Admin dapat mengubah role anggota di halaman Pengaturan CRM.

> Untuk menambah/me-reset kredensial, gunakan Supabase Dashboard. Jangan menaruh service-role key di frontend, `.env` yang di-commit, atau GitHub Actions.

## 3. Rahasia GitHub

Buat repository GitHub terpisah bernama **dizy-crm**. Jangan hubungkan folder ini ke repository situs birthday. Push seluruh kode CRM ke branch `main`.

Pada **Settings → Secrets and variables → Actions → New repository secret**, buat:

- `VITE_SUPABASE_URL` — URL project Supabase.
- `VITE_SUPABASE_ANON_KEY` — anon/publishable key.

File `.env` lokal sudah masuk `.gitignore`. Jika key pernah terlanjur ter-commit, rotasi key di Supabase. **Jangan pernah memakai `service_role` key di aplikasi browser.**

## 4. Aktifkan GitHub Pages

1. Buka repository CRM → **Settings → Pages**.
2. Pada **Build and deployment**, pilih **Source: GitHub Actions**.
3. Pastikan secrets GitHub sudah dibuat, lalu push ke `main`.
4. Lihat proses di tab **Actions**. Setelah berhasil, situs tersedia di `https://NAMA-AKUN.github.io/dizy-crm/`.
5. `vite.config.ts` sudah memakai base `/dizy-crm/`. Jika nama repo diubah, samakan nilai `base` dan `start_url`/ikon manifest.
6. Tambahkan URL situs dan URL redirect auth GitHub Pages pada konfigurasi Supabase Auth.

## 5. Undang anggota tim

Di Supabase Dashboard, buka **Authentication → Users → Invite user** dan masukkan email anggota. Anggota masuk memakai email dan kata sandi yang disetel melalui alur undangan Supabase. Profil baru otomatis mendapat role `staff`.

- `admin`: mengatur tahun acuan, mengubah role, dan menghapus data.
- `staff`: melihat, menambah, mengubah data, dan menyiapkan pesan. Penghapusan dibatasi oleh RLS.

## 6. Impor data pelanggan

1. Buka **Impor data**, pilih file `.csv` atau `.xlsx`.
2. Periksa pemetaan kolom. Header salah ketik dapat dipetakan manual.
3. Tinjau masalah per baris dan simpan baris valid.
4. File `sample-data/contoh-pelanggan.csv` berisi data contoh, bukan data pelanggan sebenarnya.

Normalisasi nomor yang diterapkan: nomor `08…` menjadi `628…`, nomor `8…` menjadi `628…`, nomor `62…` dipertahankan. Nilai selain angka/pemisah telepon yang diizinkan, panjang yang tidak lolos pemeriksaan, nama kosong, tanggal yang tidak dikenali, dan duplikat dalam file ditandai untuk diperiksa. Tanggal Indonesia seperti `21 Desember 2025`, `21/12/2025`, dan ISO `2025-12-21` didukung. Nomor yang sama dengan data lama akan memakai pelanggan yang sudah ada.

**Perhatian:** periksa laporan sebelum menyimpan. Status lama pada spreadsheet tidak dipakai untuk menetapkan status CRM. `Nama Workshop` dan `Product Workshop` disimpan terpisah.

## 7. Kirim pesan WhatsApp

1. Catat persetujuan WhatsApp pelanggan secara benar. Hanya pelanggan dengan `consent_whatsapp = true` yang masuk antrean.
2. Buat/pilih template dan tinjau pratinjau. Variabel yang dikenali: `{nama}`, `{workshop}`, `{tanggal}`, `{lokasi}`.
3. Buat antrean; tekan **Kirim** untuk membuka `wa.me` dengan pesan terisi. Jika WhatsApp pengirim belum tertaut di perangkat/browser, pilih **Tautkan perangkat** di aplikasi WhatsApp lalu scan QR.
4. Kirim dari aplikasi WhatsApp sendiri, lalu pilih **Tandai terkirim** agar masuk ke riwayat pesan.
5. Tindakan membuka chat diberi jeda minimal tiga detik. Tetap kirim secara wajar, relevan, dan hormati permintaan berhenti.

Setiap template dapat menyimpan poster PNG (maksimum 5 MB) di Supabase Storage. Tombol **Kirim** membuka chat dengan teks terisi dan mengunduh poster agar dapat dilampirkan manual. Periksa isi pesan, lampirkan poster di chat, lalu tekan **Kirim** di WhatsApp. `wa.me` sendiri tidak dapat mengirim gambar atau mengirim pesan otomatis.

Atur nomor pengirim di **Pengaturan → Nomor WhatsApp pengirim**. Nomor yang diatur hanya informasi/identitas tim—nomor tersebut tidak otomatis menghubungkan akun WhatsApp. Hubungkan akun di aplikasi WhatsApp di ponsel atau perangkat tertaut.

Pengiriman otomatis melalui WhatsApp Business Cloud API **belum diaktifkan**. Jika dibangun pada tahap berikutnya, token hanya boleh disimpan sebagai secret pada fungsi server-side, bukan pada frontend.

## Status pelanggan

Acuan awal menggunakan tahun kalender yang disetel admin di **Pengaturan**; admin dapat mengganti periode menjadi 12 bulan terakhir:

- **Baru:** ada pendaftaran pada periode acuan dan belum ada pendaftaran yang lebih lama.
- **Aktif:** memiliki pendaftaran sebelum tahun acuan dan juga pada tahun acuan.
- **Lama:** pernah mendaftar sebelum tahun acuan, tetapi tidak pada tahun acuan.
- **Belum pernah:** belum mempunyai pendaftaran.

Status sumber dari spreadsheet tidak dipakai karena aturan datanya ambigu. Admin dapat mengubah periode dan tahun acuan. Hasil tersedia pada view database `customer_status`. Nama workshop dan product tetap terpisah.

## 8. Backup data

Pada Supabase Dashboard, gunakan **Database → Backups** untuk backup database sesuai paket Supabase, dan/atau ekspor tabel penting sebagai CSV melalui **Table Editor**. Simpan file backup di lokasi privat dengan akses terbatas. Jangan menaruh ekspor berisi data asli ke repository atau folder `sample-data`.

## Ekspor database pelanggan ke Excel

1. Buka halaman **Pelanggan**.
2. Gunakan pencarian dan filter status, workshop, atau lokasi jika hanya ingin mengekspor segmen tertentu.
3. Tekan **Ekspor Excel**.
4. File `.xls` kompatibel Microsoft Excel/LibreOffice akan diunduh dengan nama berisi tanggal ekspor.

Kolom yang diekspor: nama, nomor telepon E.164, status, persetujuan WhatsApp, catatan, dan tanggal ditambahkan. Ekspor hanya memuat pelanggan yang terlihat pada filter saat ini. Jangan unggah file hasil ekspor ke repository atau folder `sample-data`.

## PWA dan perangkat tim

Pada browser seluler yang mendukung PWA, buka situs GitHub Pages lalu gunakan menu browser **Tambahkan ke layar utama / Install app**. Data dibaca dari project Supabase yang sama; tiap orang harus login dari akunnya sendiri. Koneksi internet diperlukan untuk membaca dan menyimpan data.

## Batasan versi awal

Versi ini menyediakan login email/password, dashboard ringkasan, daftar pelanggan dan detail riwayat, pembuatan workshop, impor CSV/XLSX, template dasar, antrean WhatsApp manual, pengaturan role dan tahun status. Ekspor CSV, filter status/workshop/lokasi, edit pelanggan/workshop lengkap, penentuan status aktual sebagai view SQL, dan undangan dari dalam aplikasi perlu dilanjutkan/diverifikasi sebelum dianggap tersedia. Undangan lewat Supabase Dashboard adalah jalur yang dipilih untuk menjaga aplikasi tetap statis dan tidak membocorkan kredensial server.

Versi ini juga menyediakan ekspor database pelanggan ke file Excel berdasarkan pencarian dan filter aktif.

**Status project saat terakhir diverifikasi:** skema dan RLS sudah ada di project Supabase yang ditautkan; pendaftaran publik telah dimatikan dan URL Auth diarahkan ke GitHub Pages CRM. Belum ada akun Auth/profil tim pada pemeriksaan terakhir. Undang anggota lewat Supabase Dashboard; profil CRM otomatis dibuat sebagai `staff` hanya untuk user yang benar-benar diundang. Jadikan admin pertama melalui langkah SQL di atas.
