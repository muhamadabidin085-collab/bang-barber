let ownerUser = null;
let semuaTransaksiCache = [];

document.addEventListener('DOMContentLoaded', async () => {
  ownerUser = await cekSesiWajib('owner');
  if (!ownerUser) return;

  await Promise.all([
    muatRingkasanOwner(),
    muatKaryawanDanAbsensi(),
    muatLaporanDanPengeluaranOwner(),
    muatLayananOwner(),
    muatRekapGajiOwner(),
    muatBookingOwner(),
    muatGaleriOwner(),
    muatPengaturanWebOwner(),
    muatPesanOwner()
  ]);
});

function bukaTabOwner(tabId, btnEl) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btnEl.classList.add('active');
}

// 1. RINGKASAN USAHA & EKSPOR CSV
async function muatRingkasanOwner() {
  const hariIni = getHariIniISO();
  const { data: trxAll } = await supabaseClient
    .from('transactions')
    .select('*, profiles(nama)')
    .order('created_at', { ascending: false })
    .limit(50);

  semuaTransaksiCache = trxAll || [];
  let omzetHariIni = 0;
  let pelangganHariIni = 0;

  const tbody = document.getElementById('own-tabel-transaksi');
  tbody.innerHTML = '';

  semuaTransaksiCache.forEach(t => {
    if (t.created_at.startsWith(hariIni)) {
      omzetHariIni += t.total_harga;
      pelangganHariIni += 1;
    }
    tbody.innerHTML += `
      <tr>
        <td>${t.created_at.slice(0, 16).replace('T', ' ')}</td>
        <td>${t.profiles?.nama || '-'}</td>
        <td>${t.nama_pelanggan}</td>
        <td>${t.layanan_detail}</td>
        <td><strong>${formatRupiahStrict(t.total_harga)}</strong></td>
        <td>${formatRupiahStrict(t.komisi_barber)}</td>
        <td style="color:var(--success);">${formatRupiahStrict(t.komisi_owner)}</td>
      </tr>
    `;
  });

  const { data: expHariIni } = await supabaseClient
    .from('expenses')
    .select('nominal')
    .gte('created_at', hariIni + 'T00:00:00');

  const totalExp = (expHariIni || []).reduce((acc, e) => acc + e.nominal, 0);

  document.getElementById('own-kpi-omzet').textContent = formatRupiahStrict(omzetHariIni);
  document.getElementById('own-kpi-pelanggan').textContent = pelangganHariIni;
  document.getElementById('own-kpi-pengeluaran').textContent = formatRupiahStrict(totalExp);
  document.getElementById('own-kpi-laba').textContent = formatRupiahStrict(omzetHariIni - totalExp);
}

function unduhLaporanCSV() {
  if (semuaTransaksiCache.length === 0) return alert('Belum ada data transaksi untuk diunduh.');
  let csv = 'Kode,Tanggal,Barber,Pelanggan,Layanan,Total Harga,Komisi Barber,Bagian Owner,Metode\n';
  semuaTransaksiCache.forEach(t => {
    csv += `"${t.kode_transaksi}","${t.created_at}","${t.profiles?.nama || ''}","${t.nama_pelanggan}","${t.layanan_detail}",${t.total_harga},${t.komisi_barber},${t.komisi_owner},"${t.metode_bayar}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Laporan_BangBarber_${getHariIniISO()}.csv`;
  link.click();
}

// 2. KARYAWAN, ABSENSI & IZIN
async function muatKaryawanDanAbsensi() {
  const { data: staf } = await supabaseClient.from('profiles').select('*').eq('role', 'karyawan').order('nama');
  const tbody = document.getElementById('own-tabel-karyawan');
  const selectGaji = document.getElementById('bayar-barber-id');
  tbody.innerHTML = '';
  selectGaji.innerHTML = '';

  (staf || []).forEach(s => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.nama}</strong></td>
        <td>${s.jabatan}</td>
        <td>${s.persentase_komisi}%</td>
        <td>${s.aktif ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-danger">Nonaktif</span>'}</td>
        <td>
          <button class="btn-sm btn-info" onclick="ubahKomisiKaryawan('${s.id}', ${s.persentase_komisi})">Atur %</button>
          <button class="btn-sm ${s.aktif ? 'btn-danger' : 'btn-success'}" onclick="toggleAktifKaryawan('${s.id}', ${!s.aktif})">
            ${s.aktif ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        </td>
      </tr>
    `;
    selectGaji.innerHTML += `<option value="${s.id}">${s.nama}</option>`;
  });

  // Absensi hari ini
  const { data: absen } = await supabaseClient
    .from('attendance')
    .select('*, profiles(nama)')
    .eq('tanggal', getHariIniISO());

  const tbodyAbsen = document.getElementById('own-tabel-absensi');
  tbodyAbsen.innerHTML = '';
  (absen || []).forEach(a => {
    tbodyAbsen.innerHTML += `
      <tr>
        <td>${a.profiles?.nama || '-'}</td>
        <td>${a.jam_masuk ? a.jam_masuk.slice(0,5) : '-'}</td>
        <td>${a.jam_pulang ? a.jam_pulang.slice(0,5) : 'Belum pulang'}</td>
      </tr>
    `;
  });

  // Izin & Cuti
  const { data: izin } = await supabaseClient
    .from('leave_requests')
    .select('*, profiles(nama)')
    .order('created_at', { ascending: false });

  const tbodyIzin = document.getElementById('own-tabel-izin');
  tbodyIzin.innerHTML = '';
  (izin || []).forEach(iz => {
    tbodyIzin.innerHTML += `
      <tr>
        <td>${iz.profiles?.nama || '-'}</td>
        <td>${iz.tanggal} (${iz.waktu})</td>
        <td>${iz.alasan}</td>
        <td>${getBadgeStatus(iz.status)}</td>
        <td>
          <button class="btn-sm btn-success" onclick="responIzin(${iz.id}, 'Disetujui')">Setujui</button>
          <button class="btn-sm btn-danger" onclick="responIzin(${iz.id}, 'Ditolak')">Tolak</button>
        </td>
      </tr>
    `;
  });
}

async function ubahKomisiKaryawan(id, persenLama) {
  const baru = prompt('Masukkan persentase komisi baru untuk barber (0-100):', persenLama);
  if (baru === null || isNaN(baru)) return;
  await supabaseClient.from('profiles').update({ persentase_komisi: Number(baru) }).eq('id', id);
  muatKaryawanDanAbsensi();
  muatRekapGajiOwner();
}

async function toggleAktifKaryawan(id, statusBaru) {
  await supabaseClient.from('profiles').update({ aktif: statusBaru }).eq('id', id);
  muatKaryawanDanAbsensi();
}

async function responIzin(id, statusBaru) {
  await supabaseClient.from('leave_requests').update({ status: statusBaru }).eq('id', id);
  muatKaryawanDanAbsensi();
}

// 3. PEMERIKSAAN LAPORAN HARIAN & PENGELUARAN
async function muatLaporanDanPengeluaranOwner() {
  const { data: lapList } = await supabaseClient
    .from('daily_reports')
    .select('*, profiles(nama)')
    .order('created_at', { ascending: false });

  const tbodyLap = document.getElementById('own-tabel-laporan');
  tbodyLap.innerHTML = '';
  (lapList || []).forEach(l => {
    tbodyLap.innerHTML += `
      <tr>
        <td>${l.tanggal}</td>
        <td>${l.profiles?.nama || '-'}</td>
        <td>${l.total_pelanggan}</td>
        <td>${formatRupiahStrict(l.total_omzet)}</td>
        <td>${formatRupiahStrict(l.total_pengeluaran)}</td>
        <td>${l.catatan || '-'}</td>
        <td>${getBadgeStatus(l.status)}</td>
        <td>
          <button class="btn-sm btn-success" onclick="responLaporan(${l.id}, 'Disetujui')">Setujui</button>
          <button class="btn-sm btn-warning" onclick="responLaporan(${l.id}, 'Perlu diperbaiki')">Revisi</button>
        </td>
      </tr>
    `;
  });

  const { data: expList } = await supabaseClient
    .from('expenses')
    .select('*, profiles(nama)')
    .order('created_at', { ascending: false });

  const tbodyExp = document.getElementById('own-tabel-pengeluaran');
  tbodyExp.innerHTML = '';
  (expList || []).forEach(e => {
    tbodyExp.innerHTML += `
      <tr>
        <td>${e.created_at.slice(0,10)}</td>
        <td>${e.profiles?.nama || '-'}</td>
        <td>${e.nama_barang} (${e.jumlah}x)</td>
        <td>${formatRupiahStrict(e.nominal)}</td>
        <td>${e.bukti_url ? `<a href="${e.bukti_url}" target="_blank" style="color:var(--accent);">Lihat Nota</a>` : '-'}</td>
        <td>${getBadgeStatus(e.status)}</td>
        <td>
          <button class="btn-sm btn-success" onclick="responPengeluaran(${e.id}, 'Disetujui')">Setujui</button>
          <button class="btn-sm btn-danger" onclick="responPengeluaran(${e.id}, 'Ditolak')">Tolak</button>
        </td>
      </tr>
    `;
  });
}

async function responLaporan(id, statusBaru) {
  const catatan = prompt('Catatan dari Owner (opsional):') || '';
  await supabaseClient.from('daily_reports').update({ status: statusBaru, catatan_owner: catatan }).eq('id', id);
  muatLaporanDanPengeluaranOwner();
}

async function responPengeluaran(id, statusBaru) {
  await supabaseClient.from('expenses').update({ status: statusBaru }).eq('id', id);
  muatLaporanDanPengeluaranOwner();
}

// 4. HARGA & LAYANAN
async function muatLayananOwner() {
  const { data } = await supabaseClient.from('services').select('*').order('id');
  const tbody = document.getElementById('own-tabel-layanan');
  tbody.innerHTML = '';
  (data || []).forEach(s => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.nama_layanan}</strong><br><small style="color:var(--text-muted);">${s.keterangan || ''}</small></td>
        <td>${formatRupiah(s.harga)}</td>
        <td>${s.aktif ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-danger">Nonaktif</span>'}</td>
        <td>
          <button class="btn-sm btn-info" onclick="ubahHargaLayanan(${s.id}, ${s.harga})">Ubah Harga</button>
          <button class="btn-sm btn-warning" onclick="toggleLayanan(${s.id}, ${!s.aktif})">${s.aktif ? 'Sembunyikan' : 'Tampilkan'}</button>
        </td>
      </tr>
    `;
  });
}

document.getElementById('form-tambah-layanan').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabaseClient.from('services').insert([{
    nama_layanan: document.getElementById('srv-nama').value.trim(),
    harga: Number(document.getElementById('srv-harga').value),
    keterangan: document.getElementById('srv-ket').value.trim()
  }]);
  if (error) return alert('Gagal menambah layanan: ' + error.message);
  document.getElementById('form-tambah-layanan').reset();
  muatLayananOwner();
});

async function ubahHargaLayanan(id, hargaLama) {
  const hargaBaru = prompt('Masukkan harga baru (Rp):', hargaLama);
  if (hargaBaru === null || isNaN(hargaBaru)) return;
  await supabaseClient.from('services').update({ harga: Number(hargaBaru) }).eq('id', id);
  muatLayananOwner();
}

async function toggleLayanan(id, aktifBaru) {
  await supabaseClient.from('services').update({ aktif: aktifBaru }).eq('id', id);
  muatLayananOwner();
}

// 5. PENGATURAN GAJI & PEMBAYARAN
async function muatRekapGajiOwner() {
  const { data: staf } = await supabaseClient.from('profiles').select('*').eq('role', 'karyawan');
  const { data: trxAll } = await supabaseClient.from('transactions').select('barber_id, komisi_barber');
  const { data: payAll } = await supabaseClient.from('salary_payments').select('barber_id, jumlah_dibayar');

  const tbody = document.getElementById('own-tabel-rekap-gaji');
  tbody.innerHTML = '';

  (staf || []).forEach(s => {
    const hak = (trxAll || []).filter(t => t.barber_id === s.id).reduce((a, b) => a + b.komisi_barber, 0);
    const dibayar = (payAll || []).filter(p => p.barber_id === s.id).reduce((a, b) => a + b.jumlah_dibayar, 0);
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.nama}</strong></td>
        <td>${s.persentase_komisi}%</td>
        <td>${formatRupiahStrict(hak)}</td>
        <td style="color:var(--success);">${formatRupiahStrict(dibayar)}</td>
        <td style="color:var(--accent); font-weight:700;">${formatRupiahStrict(hak - dibayar)}</td>
      </tr>
    `;
  });
}

document.getElementById('form-bayar-gaji').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabaseClient.from('salary_payments').insert([{
    barber_id: document.getElementById('bayar-barber-id').value,
    periode_keterangan: document.getElementById('bayar-periode').value.trim(),
    jumlah_dibayar: Number(document.getElementById('bayar-nominal').value),
    catatan: document.getElementById('bayar-catatan').value.trim()
  }]);
  if (error) return alert('Gagal mencatat pembayaran: ' + error.message);
  document.getElementById('form-bayar-gaji').reset();
  muatRekapGajiOwner();
  alert('Pembayaran gaji berhasil dicatat!');
});

// 6. BOOKING OWNER
async function muatBookingOwner() {
  const { data } = await supabaseClient
    .from('bookings')
    .select('*, services(nama_layanan), profiles(nama)')
    .order('tanggal', { ascending: false })
    .limit(40);

  const tbody = document.getElementById('own-tabel-booking');
  tbody.innerHTML = '';
  (data || []).forEach(b => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${b.kode_booking}</strong></td>
        <td>${b.nama_pelanggan} (${b.no_wa})</td>
        <td>${b.services?.nama_layanan || '-'}</td>
        <td>${b.profiles?.nama || 'Bebas'}</td>
        <td>${b.tanggal} ${b.jam.slice(0,5)}</td>
        <td>${getBadgeStatus(b.status)}</td>
        <td>
          <button class="btn-sm btn-info" onclick="ubahBookingOwner(${b.id}, 'Dikonfirmasi')">Konfirmasi</button>
          <button class="btn-sm btn-success" onclick="ubahBookingOwner(${b.id}, 'Selesai')">Selesai</button>
        </td>
      </tr>
    `;
  });
}

async function ubahBookingOwner(id, statusBaru) {
  await supabaseClient.from('bookings').update({ status: statusBaru }).eq('id', id);
  muatBookingOwner();
}

// 7. MODERASI GALERI DOKUMENTASI
async function muatGaleriOwner() {
  const { data } = await supabaseClient
    .from('gallery_docs')
    .select('*, profiles(nama)')
    .order('created_at', { ascending: false });

  const grid = document.getElementById('own-grid-galeri');
  grid.innerHTML = '';
  (data || []).forEach(g => {
    grid.innerHTML += `
      <div class="card gallery-card">
        <img src="${g.media_url}" alt="${g.judul}">
        <div class="gallery-info">
          <small style="color:var(--text-muted);">Oleh: ${g.profiles?.nama || 'Staf'}</small>
          <h4 style="margin:4px 0 10px;">${g.judul} (${g.kategori})</h4>
          <button class="btn-sm ${g.tampil_publik ? 'btn-success' : 'btn-outline'}" onclick="toggleGaleriPublik(${g.id}, ${!g.tampil_publik})">
            ${g.tampil_publik ? '✓ Tampil di Website Publik' : 'Tampilkan ke Website'}
          </button>
        </div>
      </div>
    `;
  });
}

async function toggleGaleriPublik(id, statusPublik) {
  await supabaseClient.from('gallery_docs').update({ tampil_publik: statusPublik }).eq('id', id);
  muatGaleriOwner();
}

// 8. PENGATURAN ISI WEBSITE
async function muatPengaturanWebOwner() {
  const { data } = await supabaseClient.from('site_settings').select('*').eq('id', 1).single();
  if (!data) return;
  document.getElementById('set-deskripsi').value = data.deskripsi || '';
  document.getElementById('set-jam').value = data.jam_operasional || '';
  document.getElementById('set-wa').value = data.no_wa_toko || '';
  document.getElementById('set-alamat').value = data.alamat || '';
  document.getElementById('set-promo').value = data.teks_promo || '';
}

document.getElementById('form-pengaturan-web').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabaseClient.from('site_settings').update({
    deskripsi: document.getElementById('set-deskripsi').value.trim(),
    jam_operasional: document.getElementById('set-jam').value.trim(),
    no_wa_toko: document.getElementById('set-wa').value.trim(),
    alamat: document.getElementById('set-alamat').value.trim(),
    teks_promo: document.getElementById('set-promo').value.trim()
  }).eq('id', 1);

  if (error) return alert('Gagal menyimpan pengaturan: ' + error.message);
  alert('Isi website berhasil diperbarui!');
});

// 9. PESAN & PENGUMUMAN
async function muatPesanOwner() {
  const { data } = await supabaseClient
    .from('internal_messages')
    .select('*, profiles(nama, role)')
    .order('created_at', { ascending: true })
    .limit(50);

  const chatBox = document.getElementById('own-chat-container');
  chatBox.innerHTML = '';
  (data || []).forEach(m => {
    chatBox.innerHTML += `
      <div class="chat-msg ${m.tipe === 'pengumuman' ? 'announcement' : ''}">
        <div class="chat-meta">${m.profiles?.nama || 'Staf'} (${m.tipe.toUpperCase()}) • ${m.created_at.slice(11,16)}</div>
        <div>${m.isi_pesan}</div>
      </div>
    `;
  });
  chatBox.scrollTop = chatBox.scrollHeight;
}

document.getElementById('own-form-pesan').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('own-input-pesan');
  const tipe = document.getElementById('own-tipe-pesan').value;
  if (!input.value.trim()) return;

  await supabaseClient.from('internal_messages').insert([{
    pengirim_id: ownerUser.id,
    tipe: tipe,
    isi_pesan: input.value.trim()
  }]);

  input.value = '';
  muatPesanOwner();
});
