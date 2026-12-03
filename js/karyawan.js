let currentUser = null;
let daftarLayananCache = [];

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = await cekSesiWajib('karyawan');
  if (!currentUser) return;

  document.getElementById('nama-karyawan-header').textContent = `Halo, ${currentUser.nama}`;
  cekAntreanOffline();

  await Promise.all([
    muatStatusAbsensi(),
    muatLayananKasir(),
    muatDataTransaksiDanKPI(),
    muatBookingKaryawan(),
    muatPengeluaranSaya(),
    muatRiwayatLaporan(),
    muatDataGaji(),
    muatIzinSaya(),
    muatDokumentasiSaya(),
    muatPesanInternal()
  ]);
});

function bukaTab(tabId, btnEl) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btnEl.classList.add('active');
}

// 1. ABSENSI HARIAN
async function muatStatusAbsensi() {
  const hariIni = getHariIniISO();
  const statusEl = document.getElementById('status-absen-hari-ini');
  const btnMasuk = document.getElementById('btn-absen-masuk');
  const btnPulang = document.getElementById('btn-absen-pulang');

  const { data } = await supabaseClient
    .from('attendance')
    .select('*')
    .eq('barber_id', currentUser.id)
    .eq('tanggal', hariIni)
    .single();

  if (!data) {
    statusEl.innerHTML = 'Status hari ini: <span class="badge badge-warning">Belum Absen Masuk</span>';
    btnPulang.disabled = true;
  } else if (data.jam_masuk && !data.jam_pulang) {
    statusEl.innerHTML = `Masuk pukul <strong>${data.jam_masuk.slice(0,5)}</strong> — <span class="badge badge-info">Sedang Bertugas</span>`;
    btnMasuk.disabled = true;
    btnPulang.disabled = false;
  } else {
    statusEl.innerHTML = `Masuk: <strong>${data.jam_masuk.slice(0,5)}</strong> | Pulang: <strong>${data.jam_pulang.slice(0,5)}</strong> — <span class="badge badge-success">Selesai</span>`;
    btnMasuk.disabled = true;
    btnPulang.disabled = true;
  }
}

async function absenMasuk() {
  const jamSekarang = new Date().toTimeString().slice(0, 8);
  const { error } = await supabaseClient.from('attendance').insert([{
    barber_id: currentUser.id,
    tanggal: getHariIniISO(),
    jam_masuk: jamSekarang
  }]);
  if (error) return alert('Gagal absen masuk: ' + error.message);
  muatStatusAbsensi();
}

async function absenPulang() {
  const jamSekarang = new Date().toTimeString().slice(0, 8);
  const { error } = await supabaseClient
    .from('attendance')
    .update({ jam_pulang: jamSekarang })
    .eq('barber_id', currentUser.id)
    .eq('tanggal', getHariIniISO());
  if (error) return alert('Gagal absen pulang: ' + error.message);
  muatStatusAbsensi();
}

// 2. KASIR & TRANSAKSI (TERMASUK MODE OFFLINE SEMENTARA)
async function muatLayananKasir() {
  const { data } = await supabaseClient.from('services').select('*').eq('aktif', true).order('id');
  daftarLayananCache = data || [];
  const box = document.getElementById('checkbox-layanan-kasir');
  box.innerHTML = '';

  daftarLayananCache.forEach(srv => {
    box.innerHTML += `
      <label style="display:flex; align-items:center; gap:8px; margin:0; cursor:pointer; color:var(--text-main);">
        <input type="checkbox" value="${srv.nama_layanan}" data-harga="${srv.harga}" onchange="hitungTotalKasir()" style="width:auto;">
        <span>${srv.nama_layanan} (${formatRupiah(srv.harga)})</span>
      </label>
    `;
  });
}

function hitungTotalKasir() {
  let total = 0;
  document.querySelectorAll('#checkbox-layanan-kasir input:checked').forEach(cb => {
    total += Number(cb.dataset.harga || 0);
  });
  document.getElementById('trx-harga').value = total;
}

document.getElementById('form-transaksi').addEventListener('submit', async (e) => {
  e.preventDefault();
  const terpilih = [];
  document.querySelectorAll('#checkbox-layanan-kasir input:checked').forEach(cb => terpilih.push(cb.value));

  if (terpilih.length === 0) {
    alert('Pilih minimal satu layanan terlebih dahulu.');
    return;
  }

  const totalHarga = Number(document.getElementById('trx-harga').value);
  const persen = currentUser.persentase_komisi;
  const komisiBarber = Math.round((totalHarga * persen) / 100);
  const komisiOwner = totalHarga - komisiBarber;

  const payload = {
    kode_transaksi: 'TRX-' + Date.now().toString().slice(-6),
    nama_pelanggan: document.getElementById('trx-pelanggan').value.trim(),
    barber_id: currentUser.id,
    layanan_detail: terpilih.join(', '),
    total_harga: totalHarga,
    persentase_komisi: persen,
    komisi_barber: komisiBarber,
    komisi_owner: komisiOwner,
    metode_bayar: document.getElementById('trx-metode').value
  };

  // Simpan ke Supabase; jika koneksi terputus, simpan ke antrean localStorage
  if (!navigator.onLine) {
    simpanKeAntreanOffline(payload);
    return;
  }

  const { error } = await supabaseClient.from('transactions').insert([payload]);
  if (error) {
    simpanKeAntreanOffline(payload);
    return;
  }

  document.getElementById('form-transaksi').reset();
  muatDataTransaksiDanKPI();
  muatDataGaji();
  alert('Transaksi berhasil disimpan!');
});

function simpanKeAntreanOffline(payload) {
  const antrean = JSON.parse(localStorage.getItem('bb_offline_trx') || '[]');
  antrean.push(payload);
  localStorage.setItem('bb_offline_trx', JSON.stringify(antrean));
  document.getElementById('form-transaksi').reset();
  cekAntreanOffline();
  alert('Koneksi internet terputus. Transaksi disimpan sementara di perangkat dan akan dikirim saat online.');
}

function cekAntreanOffline() {
  const antrean = JSON.parse(localStorage.getItem('bb_offline_trx') || '[]');
  const banner = document.getElementById('offline-banner');
  if (antrean.length > 0) {
    document.getElementById('jumlah-antrean-offline').textContent = antrean.length;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

async function sinkronkanTransaksiOffline() {
  const antrean = JSON.parse(localStorage.getItem('bb_offline_trx') || '[]');
  if (antrean.length === 0) return;

  const { error } = await supabaseClient.from('transactions').insert(antrean);
  if (error) {
    alert('Gagal menyinkronkan data. Pastikan koneksi internet sudah stabil.');
    return;
  }

  localStorage.removeItem('bb_offline_trx');
  cekAntreanOffline();
  muatDataTransaksiDanKPI();
  muatDataGaji();
  alert('Seluruh transaksi offline berhasil dikirim ke database!');
}

async function muatDataTransaksiDanKPI() {
  const hariIni = getHariIniISO();
  const { data } = await supabaseClient
    .from('transactions')
    .select('*')
    .eq('barber_id', currentUser.id)
    .gte('created_at', hariIni + 'T00:00:00')
    .order('created_at', { ascending: false });

  const list = data || [];
  let omzet = 0;
  let komisi = 0;
  const tbody = document.getElementById('tabel-transaksi-hari-ini');
  tbody.innerHTML = '';

  list.forEach(trx => {
    omzet += trx.total_harga;
    komisi += trx.komisi_barber;
    tbody.innerHTML += `
      <tr>
        <td>${trx.nama_pelanggan}</td>
        <td>${trx.layanan_detail}</td>
        <td>${formatRupiahStrict(trx.total_harga)}</td>
        <td style="color:var(--success); font-weight:600;">${formatRupiahStrict(trx.komisi_barber)}</td>
      </tr>
    `;
  });

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">Belum ada transaksi hari ini.</td></tr>';
  }

  document.getElementById('kpi-transaksi').textContent = list.length;
  document.getElementById('kpi-omzet').textContent = formatRupiahStrict(omzet);
  document.getElementById('kpi-komisi').textContent = formatRupiahStrict(komisi);

  // Isi otomatis form laporan harian
  document.getElementById('lap-pelanggan').value = list.length;
  document.getElementById('lap-omzet').value = omzet;
}

// 3. BOOKING PELANGGAN
async function muatBookingKaryawan() {
  const { data } = await supabaseClient
    .from('bookings')
    .select('*, services(nama_layanan)')
    .order('tanggal', { ascending: false })
    .order('jam', { ascending: true })
    .limit(30);

  const list = data || [];
  const menunggu = list.filter(b => b.status === 'Menunggu konfirmasi').length;
  document.getElementById('kpi-booking').textContent = menunggu;

  const tbody = document.getElementById('tabel-booking-karyawan');
  tbody.innerHTML = '';

  list.forEach(b => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${b.kode_booking}</strong></td>
        <td>${b.nama_pelanggan}<br><small style="color:var(--text-muted);">${b.no_wa}</small></td>
        <td>${b.services?.nama_layanan || '-'}</td>
        <td>${b.tanggal}<br><small>${b.jam.slice(0,5)}</small></td>
        <td>${b.catatan || '-'}</td>
        <td>${getBadgeStatus(b.status)}</td>
        <td>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            <button class="btn-sm btn-info" onclick="ubahStatusBooking(${b.id}, 'Dikonfirmasi')">Konfirmasi</button>
            <button class="btn-sm btn-warning" onclick="ubahStatusBooking(${b.id}, 'Sedang dikerjakan')">Kerjakan</button>
            <button class="btn-sm btn-success" onclick="ubahStatusBooking(${b.id}, 'Selesai')">Selesai</button>
            <button class="btn-sm btn-danger" onclick="batalBooking(${b.id})">Batal</button>
          </div>
        </td>
      </tr>
    `;
  });
}

async function ubahStatusBooking(id, statusBaru) {
  await supabaseClient.from('bookings').update({ status: statusBaru, barber_id: currentUser.id }).eq('id', id);
  muatBookingKaryawan();
}

async function batalBooking(id) {
  const alasan = prompt('Masukkan alasan pembatalan booking:');
  if (!alasan) return;
  await supabaseClient.from('bookings').update({ status: 'Dibatalkan', alasan_batal: alasan }).eq('id', id);
  muatBookingKaryawan();
}

// 4. PENGELUARAN OPERASIONAL
document.getElementById('form-pengeluaran').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('exp-bukti');
  let buktiUrl = null;

  if (fileInput.files.length > 0) {
    const file = fileInput.files[0];
    const fileName = `nota/${Date.now()}_${file.name}`;
    const { error: upErr } = await supabaseClient.storage.from('bang-barber-media').upload(fileName, file);
    if (!upErr) {
      const { data: pubData } = supabaseClient.storage.from('bang-barber-media').getPublicUrl(fileName);
      buktiUrl = pubData.publicUrl;
    }
  }

  const payload = {
    barber_id: currentUser.id,
    nama_barang: document.getElementById('exp-nama').value.trim(),
    jumlah: Number(document.getElementById('exp-jumlah').value),
    nominal: Number(document.getElementById('exp-nominal').value),
    keterangan: document.getElementById('exp-ket').value.trim(),
    bukti_url: buktiUrl
  };

  const { error } = await supabaseClient.from('expenses').insert([payload]);
  if (error) return alert('Gagal menyimpan pengeluaran: ' + error.message);

  document.getElementById('form-pengeluaran').reset();
  muatPengeluaranSaya();
  alert('Pengeluaran dikirim untuk diperiksa Owner.');
});

async function muatPengeluaranSaya() {
  const { data } = await supabaseClient
    .from('expenses')
    .select('*')
    .eq('barber_id', currentUser.id)
    .order('created_at', { ascending: false });

  const tbody = document.getElementById('tabel-pengeluaran-saya');
  tbody.innerHTML = '';
  let totalHariIni = 0;
  const hariIni = getHariIniISO();

  (data || []).forEach(exp => {
    if (exp.created_at.startsWith(hariIni)) totalHariIni += exp.nominal;
    tbody.innerHTML += `
      <tr>
        <td>${exp.nama_barang} (${exp.jumlah}x)</td>
        <td>${formatRupiahStrict(exp.nominal)}</td>
        <td>${getBadgeStatus(exp.status)}</td>
        <td>${exp.bukti_url ? `<a href="${exp.bukti_url}" target="_blank" style="color:var(--accent);">Lihat Nota</a>` : '-'}</td>
      </tr>
    `;
  });
  document.getElementById('lap-pengeluaran').value = totalHariIni;
}

// 5. LAPORAN HARIAN
document.getElementById('form-laporan-harian').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    barber_id: currentUser.id,
    tanggal: getHariIniISO(),
    total_pelanggan: Number(document.getElementById('lap-pelanggan').value),
    total_omzet: Number(document.getElementById('lap-omzet').value),
    total_pengeluaran: Number(document.getElementById('lap-pengeluaran').value),
    keluhan_pelanggan: document.getElementById('lap-keluhan').value.trim(),
    catatan: document.getElementById('lap-catatan').value.trim()
  };

  const { error } = await supabaseClient.from('daily_reports').insert([payload]);
  if (error) return alert('Gagal mengirim laporan: ' + error.message);

  muatRiwayatLaporan();
  alert('Laporan harian berhasil dikirim ke Owner!');
});

async function muatRiwayatLaporan() {
  const { data } = await supabaseClient
    .from('daily_reports')
    .select('*')
    .eq('barber_id', currentUser.id)
    .order('created_at', { ascending: false });

  const tbody = document.getElementById('tabel-riwayat-laporan');
  tbody.innerHTML = '';
  (data || []).forEach(lap => {
    tbody.innerHTML += `
      <tr>
        <td>${lap.tanggal}</td>
        <td>${formatRupiahStrict(lap.total_omzet)}</td>
        <td>${getBadgeStatus(lap.status)}</td>
        <td>${lap.catatan_owner || '-'}</td>
      </tr>
    `;
  });
}

// 6. GAJI & PENDAPATAN
async function muatDataGaji() {
  document.getElementById('gaji-persen').textContent = `${currentUser.persentase_komisi}%`;

  const { data: trxList } = await supabaseClient
    .from('transactions')
    .select('komisi_barber')
    .eq('barber_id', currentUser.id);

  const totalKomisi = (trxList || []).reduce((acc, item) => acc + item.komisi_barber, 0);

  const { data: payList } = await supabaseClient
    .from('salary_payments')
    .select('*')
    .eq('barber_id', currentUser.id)
    .order('tanggal_bayar', { ascending: false });

  const totalDibayar = (payList || []).reduce((acc, item) => acc + item.jumlah_dibayar, 0);

  document.getElementById('gaji-total').textContent = formatRupiahStrict(totalKomisi);
  document.getElementById('gaji-dibayar').textContent = formatRupiahStrict(totalDibayar);
  document.getElementById('gaji-sisa').textContent = formatRupiahStrict(totalKomisi - totalDibayar);

  const tbody = document.getElementById('tabel-riwayat-gaji');
  tbody.innerHTML = '';
  (payList || []).forEach(p => {
    tbody.innerHTML += `
      <tr>
        <td>${p.tanggal_bayar.slice(0, 10)}</td>
        <td>${p.periode_keterangan}</td>
        <td style="color:var(--success); font-weight:600;">${formatRupiahStrict(p.jumlah_dibayar)}</td>
        <td>${p.catatan || '-'}</td>
      </tr>
    `;
  });
}

// 7. IZIN & CUTI
document.getElementById('form-izin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    barber_id: currentUser.id,
    tanggal: document.getElementById('izin-tanggal').value,
    waktu: document.getElementById('izin-waktu').value,
    alasan: document.getElementById('izin-alasan').value.trim()
  };
  const { error } = await supabaseClient.from('leave_requests').insert([payload]);
  if (error) return alert('Gagal mengajukan izin: ' + error.message);
  document.getElementById('form-izin').reset();
  muatIzinSaya();
  alert('Pengajuan izin dikirim ke Owner.');
});

async function muatIzinSaya() {
  const { data } = await supabaseClient
    .from('leave_requests')
    .select('*')
    .eq('barber_id', currentUser.id)
    .order('created_at', { ascending: false });

  const tbody = document.getElementById('tabel-izin-saya');
  tbody.innerHTML = '';
  (data || []).forEach(iz => {
    tbody.innerHTML += `
      <tr>
        <td>${iz.tanggal}</td>
        <td>${iz.waktu}</td>
        <td>${iz.alasan}</td>
        <td>${getBadgeStatus(iz.status)}</td>
      </tr>
    `;
  });
}

// 8. DOKUMENTASI & GALERI
document.getElementById('form-dokumentasi').addEventListener('submit', async (e) => {
  e.preventDefault();
  const file = document.getElementById('dok-file').files[0];
  if (!file) return;

  const fileName = `galeri/${Date.now()}_${file.name}`;
  const { error: upErr } = await supabaseClient.storage.from('bang-barber-media').upload(fileName, file);
  if (upErr) return alert('Gagal upload foto: ' + upErr.message);

  const { data: pubData } = supabaseClient.storage.from('bang-barber-media').getPublicUrl(fileName);

  const { error } = await supabaseClient.from('gallery_docs').insert([{
    barber_id: currentUser.id,
    judul: document.getElementById('dok-judul').value.trim(),
    kategori: document.getElementById('dok-kategori').value,
    media_url: pubData.publicUrl
  }]);

  if (error) return alert('Gagal menyimpan arsip: ' + error.message);
  document.getElementById('form-dokumentasi').reset();
  muatDokumentasiSaya();
  alert('Dokumentasi berhasil dikirim ke arsip Owner!');
});

async function muatDokumentasiSaya() {
  const { data } = await supabaseClient
    .from('gallery_docs')
    .select('*')
    .eq('barber_id', currentUser.id)
    .order('created_at', { ascending: false });

  const grid = document.getElementById('grid-dokumentasi-saya');
  grid.innerHTML = '';
  (data || []).forEach(d => {
    grid.innerHTML += `
      <div class="card gallery-card">
        <img src="${d.media_url}" alt="${d.judul}">
        <div class="gallery-info">
          <span class="badge ${d.tampil_publik ? 'badge-success' : 'badge-warning'}">
            ${d.tampil_publik ? 'Tampil di Website' : 'Arsip Internal'}
          </span>
          <h4 style="margin-top:6px;">${d.judul}</h4>
        </div>
      </div>
    `;
  });
}

// 9. PESAN INTERNAL
async function muatPesanInternal() {
  const { data } = await supabaseClient
    .from('internal_messages')
    .select('*, profiles(nama, role)')
    .order('created_at', { ascending: true })
    .limit(50);

  const chatBox = document.getElementById('chat-container');
  const pengumumanBox = document.getElementById('box-pengumuman-owner');
  chatBox.innerHTML = '';

  (data || []).forEach(m => {
    if (m.tipe === 'pengumuman') {
      pengumumanBox.innerHTML = `<strong>${m.isi_pesan}</strong><br><small style="color:var(--text-muted);">${m.created_at.slice(0,10)}</small>`;
    }
    chatBox.innerHTML += `
      <div class="chat-msg ${m.tipe === 'pengumuman' ? 'announcement' : ''}">
        <div class="chat-meta">${m.profiles?.nama || 'Staf'} (${m.profiles?.role || ''}) • ${m.created_at.slice(11,16)}</div>
        <div>${m.isi_pesan}</div>
      </div>
    `;
  });
  chatBox.scrollTop = chatBox.scrollHeight;
}

document.getElementById('form-kirim-pesan').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('input-pesan-internal');
  const teks = input.value.trim();
  if (!teks) return;

  await supabaseClient.from('internal_messages').insert([{
    pengirim_id: currentUser.id,
    tipe: 'pesan',
    isi_pesan: teks
  }]);

  input.value = '';
  muatPesanInternal();
});
