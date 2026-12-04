document.addEventListener('DOMContentLoaded', () => {
  muatPengaturanToko();
  muatLayanan();
  muatDaftarBarber();
  muatGaleriPublik();
  aturTanggalMinimal();
});

function aturTanggalMinimal() {
  const inputTanggal = document.getElementById('tanggal');
  const hariIni = getHariIniISO();
  inputTanggal.min = hariIni;
  inputTanggal.value = hariIni;
}

// 1. Muat Pengaturan Website dari Owner
async function muatPengaturanToko() {
  const { data } = await supabaseClient.from('site_settings').select('*').eq('id', 1).single();
  if (!data) return;

  if (data.teks_promo && data.teks_promo.trim() !== '') {
    const promoEl = document.getElementById('promo-banner');
    promoEl.textContent = '🔥 ' + data.teks_promo;
    promoEl.classList.remove('hidden');
  }
  document.getElementById('hero-deskripsi').textContent = data.deskripsi;
  document.getElementById('hero-jam').textContent = '🕒 Buka: ' + data.jam_operasional;
  document.getElementById('hero-alamat').textContent = '📍 ' + data.alamat;
}

// 2. Muat Layanan & Harga
async function muatLayanan() {
  const container = document.getElementById('daftar-layanan');
  const selectLayanan = document.getElementById('pilih-layanan');

  const { data, error } = await supabaseClient
    .from('services')
    .select('*')
    .eq('aktif', true)
    .order('id', { ascending: true });

  if (error) {
    container.innerHTML = '<p>Gagal memuat layanan. Pastikan Supabase sudah terhubung.</p>';
    return;
  }

  container.innerHTML = '';
  selectLayanan.innerHTML = '<option value="">-- Pilih Layanan --</option>';

  data.forEach(item => {
    container.innerHTML += `
      <div class="card service-card">
        <div>
          <h3>${item.nama_layanan}</h3>
          <p>${item.keterangan || ''}</p>
        </div>
        <div class="price">${formatRupiah(item.harga)}</div>
      </div>
    `;
    selectLayanan.innerHTML += `<option value="${item.id}">${item.nama_layanan} (${formatRupiah(item.harga)})</option>`;
  });
}

// 3. Muat Tim Barber
async function muatDaftarBarber() {
  const container = document.getElementById('daftar-barber');
  const selectBarber = document.getElementById('pilih-barber');

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id, nama, jabatan, foto_url')
    .eq('role', 'karyawan')
    .eq('aktif', true);

  if (error || !data || data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);">Belum ada data barber ditampilkan.</p>';
    return;
  }

  container.innerHTML = '';
  data.forEach(barber => {
    const inisial = barber.nama.charAt(0).toUpperCase();
    const avatarHTML = barber.foto_url
      ? `<img src="${barber.foto_url}" alt="${barber.nama}" class="barber-avatar">`
      : `<div class="barber-avatar">${inisial}</div>`;

    container.innerHTML += `
      <div class="card barber-card">
        ${avatarHTML}
        <h3>${barber.nama}</h3>
        <p style="color:var(--accent); font-size:0.88rem;">${barber.jabatan || 'Barber'}</p>
      </div>
    `;
    selectBarber.innerHTML += `<option value="${barber.id}">${barber.nama}</option>`;
  });
}

// 4. Muat Galeri Publik yang Disetujui Owner
async function muatGaleriPublik() {
  const container = document.getElementById('daftar-galeri');
  const { data, error } = await supabaseClient
    .from('gallery_docs')
    .select('*')
    .eq('tampil_publik', true)
    .order('created_at', { ascending: false })
    .limit(8);

  if (error || !data || data.length === 0) {
    container.innerHTML = `
      <div class="card"><p style="color:var(--text-muted);">Koleksi model Mid Fade, Low Fade, Taper, Mullet, dan Two Block akan segera hadir di galeri.</p></div>
    `;
    return;
  }

  container.innerHTML = '';
  data.forEach(item => {
    container.innerHTML += `
      <div class="card gallery-card">
        <img src="${item.media_url}" alt="${item.judul}">
        <div class="gallery-info">
          <span class="badge badge-warning">${item.kategori}</span>
          <h4 style="margin-top:6px;">${item.judul}</h4>
        </div>
      </div>
    `;
  });
}

// 5. Kirim Booking Pelanggan
document.getElementById('form-booking').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btnSubmit = document.getElementById('btn-submit');
  btnSubmit.disabled = true;
  btnSubmit.textContent = 'Mengirim Booking...';

  const kodeUnik = 'BB-' + Math.floor(1000 + Math.random() * 9000);
  const barberVal = document.getElementById('pilih-barber').value;

  const payload = {
    kode_booking: kodeUnik,
    nama_pelanggan: document.getElementById('nama').value.trim(),
    no_wa: document.getElementById('no_wa').value.trim(),
    service_id: parseInt(document.getElementById('pilih-layanan').value),
    barber_id: barberVal === '' ? null : barberVal,
    tanggal: document.getElementById('tanggal').value,
    jam: document.getElementById('jam').value,
    catatan: document.getElementById('catatan').value.trim()
  };

  const { error } = await supabaseClient.from('bookings').insert([payload]);

  btnSubmit.disabled = false;
  btnSubmit.textContent = 'Kirim Booking';

  if (error) {
    alert('Gagal mengirim booking: ' + error.message);
    return;
  }

  document.getElementById('form-booking').classList.add('hidden');
  document.getElementById('hasil-booking').classList.remove('hidden');
  document.getElementById('kode-booking-tampil').textContent = kodeUnik;
});

function resetFormBooking() {
  document.getElementById('form-booking').reset();
  aturTanggalMinimal();
  document.getElementById('form-booking').classList.remove('hidden');
  document.getElementById('hasil-booking').classList.add('hidden');
}

// 6. Cek Status Booking Pelanggan
async function cekStatusBooking() {
  const kode = document.getElementById('input-cek-kode').value.trim().toUpperCase();
  const hasilEl = document.getElementById('hasil-cek-booking');
  if (!kode) return;

  hasilEl.innerHTML = '<p>Mencari data booking...</p>';

  const { data, error } = await supabaseClient
    .from('bookings')
    .select('*, services(nama_layanan), profiles(nama)')
    .eq('kode_booking', kode)
    .single();

  if (error || !data) {
    hasilEl.innerHTML = '<p style="color:var(--danger);">Kode booking tidak ditemukan. Periksa kembali kode Anda.</p>';
    return;
  }

  hasilEl.innerHTML = `
    <div style="background:var(--bg-input); padding:14px; border-radius:6px; border:1px solid var(--border);">
      <p><strong>Nama:</strong> ${data.nama_pelanggan}</p>
      <p><strong>Layanan:</strong> ${data.services?.nama_layanan || '-'}</p>
      <p><strong>Barber:</strong> ${data.profiles?.nama || 'Menyesuaikan di tempat'}</p>
      <p><strong>Jadwal:</strong> ${data.tanggal} pukul ${data.jam.slice(0,5)}</p>
      <p style="margin-top:6px;"><strong>Status:</strong> ${getBadgeStatus(data.status)}</p>
      ${data.alasan_batal ? `<p style="color:var(--danger); font-size:0.85rem; margin-top:4px;">Catatan: ${data.alasan_batal}</p>` : ''}
    </div>
  `;
}
