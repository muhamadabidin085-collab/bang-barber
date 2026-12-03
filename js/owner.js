function getAwalHariIniISO() {
  const sekarang = new Date();
  sekarang.setHours(0, 0, 0, 0);
  return sekarang.toISOString();
}

async function initOwner() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const { data: profil } = await supabaseClient
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profil || profil.role !== 'owner') {
    window.location.href = 'karyawan.html';
    return;
  }

  const teksTanggal = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'short', year: 'numeric'
  });
  document.getElementById('labelTanggalOwner').textContent = `📅 ${teksTanggal}`;

  // Isi dropdown daftar karyawan
  const { data: daftarBarber } = await supabaseClient
    .from('profiles')
    .select('id, nama')
    .eq('role', 'karyawan');

  const select = document.getElementById('filterBarberSelect');
  if (daftarBarber) {
    daftarBarber.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b.id;
      opt.textContent = b.nama;
      select.appendChild(opt);
    });
  }

  await muatLaporanOwner();
}

async function muatLaporanOwner() {
  const filterId = document.getElementById('filterBarberSelect').value;
  const awalHariIni = getAwalHariIniISO();

  // Tarik HANYA data mulai pukul 00:00 hari ini
  let query = supabaseClient
    .from('laporan_grup')
    .select('*')
    .gte('created_at', awalHariIni)
    .order('created_at', { ascending: true });

  if (filterId !== 'ALL') {
    query = query.eq('user_id', filterId);
  }

  const { data } = await query;
  const stream = document.getElementById('ownerChatStream');
  stream.innerHTML = '';

  // Simpan laporan paling akhir dari masing-masing karyawan hari ini agar tidak dobel
  const laporanTerakhirPerBarber = {};

  if (data && data.length > 0) {
    data.forEach(item => {
      laporanTerakhirPerBarber[item.user_id] = item;

      const inisial = (item.nama_pengirim || 'B').charAt(0).toUpperCase();
      const jam = new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

      let fotoHtml = '';
      if (item.foto_urls && item.foto_urls.length > 0) {
        fotoHtml = `<div class="chat-photos">` +
          item.foto_urls.map(src => `<img src="${src}" alt="Hasil potong">`).join('') +
          `</div>`;
      }

      const row = document.createElement('div');
      row.className = 'msg-row';
      row.innerHTML = `
        <div class="sender-avatar">${inisial}</div>
        <div class="msg-bubble">
          <div class="sender-name">${item.nama_pengirim}</div>
          <div class="laporan-pre">${item.teks_mentah}</div>
          ${fotoHtml}
          <div class="bubble-actions">
            <span style="color:#00a884; font-weight:700;">Total Update: Rp ${(Number(item.total_bersih) || 0).toLocaleString('id-ID')}</span>
            <span>${jam}</span>
          </div>
        </div>
      `;
      stream.appendChild(row);
    });
    stream.scrollTop = stream.scrollHeight;
  } else {
    stream.innerHTML = `<div style="text-align:center; color:#8696a0; margin-top:30px; font-size:0.85rem;">Belum ada laporan masuk hari ini.</div>`;
  }

  // Hitung gabungan akhir dari semua karyawan hari ini
  let gabunganSetoran = 0;
  let gabunganKepala = 0;

  Object.values(laporanTerakhirPerBarber).forEach(laporanAkhir => {
    gabunganSetoran += Number(laporanAkhir.total_bersih) || 0;
    gabunganKepala += Number(laporanAkhir.haircut_qty) || 0;
  });

  document.getElementById('ringkasanOwnerTop').textContent = `Gabungan Hari Ini: Rp ${gabunganSetoran.toLocaleString('id-ID')}`;
  document.getElementById('ownerTotalKepala').textContent = `${gabunganKepala} Kepala`;
  document.getElementById('ownerTotalSetoran').textContent = `Rp ${gabunganSetoran.toLocaleString('id-ID')}`;
}

async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'login.html';
}

initOwner();