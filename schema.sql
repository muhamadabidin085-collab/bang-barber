-- ============================================================================
-- SKEMA DATABASE SUPABASE - SISTEM PENGELOLAAN BANG BARBER
-- Jalankan seluruh perintah ini di menu SQL Editor pada Dashboard Supabase
-- ============================================================================

-- 1. Tabel Profil Pengguna (Karyawan & Owner)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  jabatan VARCHAR(50) DEFAULT 'Barber',
  role VARCHAR(20) CHECK (role IN ('owner', 'karyawan')) NOT NULL DEFAULT 'karyawan',
  persentase_komisi INT DEFAULT 50 CHECK (persentase_komisi >= 0 AND persentase_komisi <= 100),
  foto_url TEXT,
  aktif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tabel Layanan & Harga
CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  nama_layanan VARCHAR(100) NOT NULL,
  harga INT NOT NULL DEFAULT 0,
  keterangan VARCHAR(200),
  aktif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Data awal layanan (bisa diubah owner langsung dari dashboard)
INSERT INTO services (nama_layanan, harga, keterangan) VALUES
('Haircut', 20000, 'Potong rambut standar + styling'),
('Mid Fade', 20000, 'Gradasi samping medium + styling'),
('Low Fade', 20000, 'Gradasi samping bawah + styling'),
('Taper Fade', 20000, 'Rapih bagian jambang & tengkuk'),
('Bleaching', 80000, 'Bleaching rambut dasar'),
('Coloring', 0, 'Harga menyesuaikan warna & panjang rambut');

-- 3. Tabel Booking Pelanggan
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  kode_booking VARCHAR(20) UNIQUE NOT NULL,
  nama_pelanggan VARCHAR(100) NOT NULL,
  no_wa VARCHAR(25) NOT NULL,
  service_id INT REFERENCES services(id) ON DELETE SET NULL,
  barber_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  tanggal DATE NOT NULL,
  jam TIME NOT NULL,
  catatan TEXT,
  status VARCHAR(40) DEFAULT 'Menunggu konfirmasi',
  alasan_batal TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Tabel Absensi Karyawan
CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  jam_masuk TIME,
  jam_pulang TIME,
  status VARCHAR(30) DEFAULT 'Hadir',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(barber_id, tanggal)
);

-- 5. Tabel Transaksi Kasir
CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  kode_transaksi VARCHAR(30) UNIQUE NOT NULL,
  nama_pelanggan VARCHAR(100) NOT NULL,
  barber_id UUID REFERENCES profiles(id) ON DELETE RESTRICT NOT NULL,
  layanan_detail TEXT NOT NULL,
  total_harga INT NOT NULL,
  persentase_komisi INT NOT NULL,
  komisi_barber INT NOT NULL,
  komisi_owner INT NOT NULL,
  metode_bayar VARCHAR(30) DEFAULT 'Tunai',
  status VARCHAR(30) DEFAULT 'Lunas',
  catatan_batal TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Tabel Pengeluaran Operasional
CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  nama_barang VARCHAR(150) NOT NULL,
  jumlah INT DEFAULT 1,
  nominal INT NOT NULL,
  keterangan TEXT,
  bukti_url TEXT,
  status VARCHAR(30) DEFAULT 'Menunggu pemeriksaan',
  catatan_owner TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Tabel Laporan Harian
CREATE TABLE IF NOT EXISTS daily_reports (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  total_pelanggan INT DEFAULT 0,
  total_omzet INT DEFAULT 0,
  total_pengeluaran INT DEFAULT 0,
  keluhan_pelanggan TEXT DEFAULT 'Tidak ada',
  catatan TEXT,
  status VARCHAR(30) DEFAULT 'Menunggu pemeriksaan',
  catatan_owner TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. Tabel Izin & Cuti
CREATE TABLE IF NOT EXISTS leave_requests (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  tanggal DATE NOT NULL,
  waktu VARCHAR(50) DEFAULT 'Seharian',
  alasan TEXT NOT NULL,
  status VARCHAR(30) DEFAULT 'Menunggu persetujuan',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. Tabel Dokumentasi & Galeri
CREATE TABLE IF NOT EXISTS gallery_docs (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  judul VARCHAR(100) NOT NULL,
  kategori VARCHAR(50) DEFAULT 'Haircut',
  media_url TEXT NOT NULL,
  tampil_publik BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. Tabel Pesan Internal & Pengumuman
CREATE TABLE IF NOT EXISTS internal_messages (
  id SERIAL PRIMARY KEY,
  pengirim_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  tipe VARCHAR(20) DEFAULT 'pesan' CHECK (tipe IN ('pesan', 'pengumuman')),
  isi_pesan TEXT NOT NULL,
  lampiran_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 11. Tabel Pengaturan Website (Profil Toko, Promo, Jam Buka)
CREATE TABLE IF NOT EXISTS site_settings (
  id INT PRIMARY KEY DEFAULT 1,
  nama_toko VARCHAR(100) DEFAULT 'BANG BARBER',
  tagline VARCHAR(200) DEFAULT 'Tampil Rapi & Percaya Diri di Bang Barber',
  deskripsi TEXT DEFAULT 'Potongan presisi dengan suasana santai. Pilih layanan dan jadwalkan kedatanganmu tanpa perlu antre lama.',
  jam_operasional VARCHAR(100) DEFAULT '09.00 – 21.00 WIB',
  alamat TEXT DEFAULT 'Tegowangi, Kec. Plemahan, Kab. Kediri',
  no_wa_toko VARCHAR(25) DEFAULT '081234567890',
  teks_promo TEXT DEFAULT 'Promo Spesial: Gratis Hair Tonic untuk setiap layanan Fade!',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 12. Tabel Riwayat Pembayaran Gaji
CREATE TABLE IF NOT EXISTS salary_payments (
  id SERIAL PRIMARY KEY,
  barber_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  periode_keterangan VARCHAR(100) NOT NULL,
  jumlah_dibayar INT NOT NULL,
  catatan TEXT,
  tanggal_bayar TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- AKTIFKAN ROW LEVEL SECURITY (RLS) & KEBIJAKAN AKSES
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_payments ENABLE ROW LEVEL SECURITY;

-- Helper function cek apakah user adalah owner
CREATE OR REPLACE FUNCTION is_owner()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'owner'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Kebijakan Publik (Tanpa Login)
CREATE POLICY "Publik baca profil barber aktif" ON profiles FOR SELECT USING (aktif = true);
CREATE POLICY "Publik baca layanan aktif" ON services FOR SELECT USING (aktif = true);
CREATE POLICY "Publik buat booking" ON bookings FOR INSERT WITH CHECK (true);
CREATE POLICY "Publik baca status booking" ON bookings FOR SELECT USING (true);
CREATE POLICY "Publik baca galeri disetujui" ON gallery_docs FOR SELECT USING (tampil_publik = true);
CREATE POLICY "Publik baca pengaturan toko" ON site_settings FOR SELECT USING (true);

-- Kebijakan Pengguna Terautentikasi (Karyawan & Owner)
CREATE POLICY "Staf kelola profiles" ON profiles FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Owner kelola services" ON services FOR ALL USING (is_owner());
CREATE POLICY "Staf kelola bookings" ON bookings FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola attendance" ON attendance FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola transactions" ON transactions FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola expenses" ON expenses FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola daily_reports" ON daily_reports FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola leave_requests" ON leave_requests FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola gallery_docs" ON gallery_docs FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Staf kelola internal_messages" ON internal_messages FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Owner kelola site_settings" ON site_settings FOR ALL USING (is_owner());
CREATE POLICY "Staf baca salary_payments" ON salary_payments FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Owner kelola salary_payments" ON salary_payments FOR ALL USING (is_owner());

-- ============================================================================
-- STORAGE BUCKET UNTUK FOTO BUKTI NOTA & GALERI DOKUMENTASI
-- ============================================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('bang-barber-media', 'bang-barber-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Publik lihat media" ON storage.objects FOR SELECT USING (bucket_id = 'bang-barber-media');
CREATE POLICY "Staf upload media" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'bang-barber-media' AND auth.role() = 'authenticated');
CREATE POLICY "Staf hapus media" ON storage.objects FOR DELETE USING (bucket_id = 'bang-barber-media' AND auth.role() = 'authenticated');
