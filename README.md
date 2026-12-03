# Website & Sistem Pengelolaan Bang Barber

Sistem informasi manajemen barbershop terintegrasi yang menghubungkan **Pelanggan**, **Karyawan (Barber)**, dan **Owner** dalam satu ekosistem berbasis web statis (**HTML, CSS, JavaScript**) yang di-deploy ke **GitHub Pages** dan terhubung secara *real-time* ke **Supabase**.

## Struktur File
- `index.html` — Halaman utama pelanggan (Beranda, Layanan & Harga, Tim Barber, Galeri, Cek Status & Form Booking).
- `login.html` — Halaman autentikasi terpadu untuk Karyawan dan Owner.
- `karyawan.html` — Dashboard operasional karyawan (Absensi Masuk/Pulang, Kasir Multi-Layanan + Mode Offline, Kelola Booking, Laporan Harian Otomatis, Pengeluaran Operasional + Upload Bukti, Gaji & Komisi, Pengajuan Izin, Dokumentasi, dan Pesan Internal).
- `owner.html` — Dashboard kontrol penuh Owner (Ringkasan & Grafik Omzet, Manajemen Karyawan & Persentase Komisi, Pemeriksaan Laporan & Pengeluaran, Pengaturan Harga & Layanan, Pembayaran Gaji, Moderasi Galeri, Pengaturan Website, dan Ekspor Laporan CSV).
- `css/style.css` — Desain tema gelap & emas (*dark & gold*) responsif untuk HP maupun laptop kasir.
- `js/supabase-config.js` — Konfigurasi koneksi ke proyek Supabase.
- `js/app.js` — Logika halaman pelanggan.
- `js/auth.js` — Logika login, proteksi sesi, dan pengalihan hak akses (`owner` vs `karyawan`).
- `js/karyawan.js` — Logika lengkap dashboard karyawan (termasuk antrean transaksi *offline* via `localStorage`).
- `js/owner.js` — Logika lengkap dashboard owner.
- `schema.sql` — Skrip SQL lengkap untuk membuat seluruh tabel, kebijakan keamanan (*Row Level Security*), dan *Storage Bucket* di Supabase.

## Cara Pemasangan & Deploy
1. **Siapkan Supabase:**
   - Buat project baru di [supabase.com](https://supabase.com).
   - Buka menu **SQL Editor**, salin seluruh isi file `schema.sql`, lalu klik **Run**.
   - Buka menu **Authentication -> Users**, buat akun email & password untuk Owner (misal: `owner@bangbarber.com`).
   - Salin **User UID** milik Owner tersebut, lalu jalankan perintah SQL berikut di SQL Editor agar akun dikenali sebagai Owner:
     ```sql
     INSERT INTO profiles (id, nama, jabatan, role, persentase_komisi)
     VALUES ('PASTE-USER-UID-OWNER-DI-SINI', 'Owner Bang Barber', 'Owner', 'owner', 100);
     ```
2. **Hubungkan Frontend:**
   - Buka **Project Settings -> API** di Supabase.
   - Salin `Project URL` dan `anon public key`, lalu tempel ke file `js/supabase-config.js`.
3. **Deploy ke GitHub Pages:**
   - Push seluruh folder ini ke repositori GitHub.
   - Masuk ke **Settings -> Pages** di repositori GitHub, pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
