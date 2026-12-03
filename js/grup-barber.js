let profilAktif = null;
let laporanTerakhirTeks = '';

function tanggalHariIniIndo() {
    return new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).replace(',', '');
}

function buatTemplateKosong() {
    return `${tanggalHariIniIndo()}
Haircut     : 
Bleaching   : 
Colouring   : 
Lain-Lain   : 
Produk      : 
Pengeluaran : 
Voucher     : 
Komplen     : 
Catatan     : 
TOTAL       : Rp.0`;
}

function muatTemplateBaru() {
    const box = document.getElementById('inputLaporanTeks');
    box.value = buatTemplateKosong();
    box.rows = 11;
    box.focus();
}

function salinLaporanTerakhir() {
    if (!laporanTerakhirTeks) {
        muatTemplateBaru();
        return;
    }
    const box = document.getElementById('inputLaporanTeks');
    box.value = laporanTerakhirTeks;
    box.rows = 11;
    box.focus();
}

function salinDariBubble(teksEncoded) {
    const box = document.getElementById('inputLaporanTeks');
    box.value = decodeURIComponent(teksEncoded);
    box.rows = 11;
    box.focus();
}

function updateLabelFoto() {
    const files = document.getElementById('inputFotoHasil').files;
    document.getElementById('jumlahFoto').textContent = files.length;
}

// Parser cerdas untuk membaca angka di setiap baris & menghitung TOTAL otomatis
function hitungOtomatisDariTeks(teksMentah) {
    const baris = teksMentah.split('\n');
    let totalPemasukan = 0;
    let totalPotongan = 0;

    const dataParsed = {
        haircut_qty: 0, haircut_rp: 0,
        bleaching_ket: '', bleaching_rp: 0,
        colouring_ket: '', colouring_rp: 0,
        lain_ket: '', lain_rp: 0,
        produk_ket: '', produk_rp: 0,
        pengeluaran_ket: '', pengeluaran_rp: 0,
        voucher_ket: '', voucher_rp: 0,
        komplen: '', catatan: ''
    };

    // Fungsi ambil nominal rupiah terakhir di sebuah baris (misal "11 rp220.000" -> 220000, "styling 5.000" -> 5000)
    const ekstrakNominal = (str) => {
        const cocok = str.match(/(\d[\d.]*)\s*$/);
        if (!cocok) return 0;
        return Number(cocok[1].replace(/\./g, '')) || 0;
    };

    const barisHasil = baris.map(line => {
        const lower = line.toLowerCase();
        const idxTitikDua = line.indexOf(':');
        if (idxTitikDua === -1) return line;

        const isi = line.slice(idxTitikDua + 1).trim();

        if (lower.startsWith('haircut')) {
            const qtyMatch = isi.match(/^(\d+)/);
            dataParsed.haircut_qty = qtyMatch ? Number(qtyMatch[1]) : 0;
            const rpMatch = isi.match(/rp\.?\s*([\d.]+)/i) || isi.match(/\s+([\d.]+)$/);
            dataParsed.haircut_rp = rpMatch ? Number(rpMatch[1].replace(/\./g, '')) : 0;
            totalPemasukan += dataParsed.haircut_rp;
        } else if (lower.startsWith('bleaching')) {
            dataParsed.bleaching_ket = isi;
            dataParsed.bleaching_rp = ekstrakNominal(isi);
            totalPemasukan += dataParsed.bleaching_rp;
        } else if (lower.startsWith('colouring') || lower.startsWith('coloring')) {
            dataParsed.colouring_ket = isi;
            dataParsed.colouring_rp = ekstrakNominal(isi);
            totalPemasukan += dataParsed.colouring_rp;
        } else if (lower.startsWith('lain-lain')) {
            dataParsed.lain_ket = isi;
            dataParsed.lain_rp = ekstrakNominal(isi);
            totalPemasukan += dataParsed.lain_rp;
        } else if (lower.startsWith('produk')) {
            dataParsed.produk_ket = isi;
            dataParsed.produk_rp = ekstrakNominal(isi);
            totalPemasukan += dataParsed.produk_rp;
        } else if (lower.startsWith('pengeluaran')) {
            dataParsed.pengeluaran_ket = isi;
            dataParsed.pengeluaran_rp = ekstrakNominal(isi);
            totalPotongan += dataParsed.pengeluaran_rp;
        } else if (lower.startsWith('voucher')) {
            dataParsed.voucher_ket = isi;
            dataParsed.voucher_rp = ekstrakNominal(isi);
            totalPotongan += dataParsed.voucher_rp;
        } else if (lower.startsWith('komplen')) {
            dataParsed.komplen = isi;
        } else if (lower.startsWith('catatan')) {
            dataParsed.catatan = isi;
        } else if (lower.startsWith('total')) {
            const totalBersih = totalPemasukan - totalPotongan;
            return `TOTAL       : Rp.${totalBersih.toLocaleString('id-ID')}`;
        }
        return line;
    });

    const totalBersih = totalPemasukan - totalPotongan;
    // Jika baris TOTAL belum ada di teks, tambahkan otomatis di paling bawah
    if (!baris.some(l => l.toLowerCase().startsWith('total'))) {
        barisHasil.push(`TOTAL       : Rp.${totalBersih.toLocaleString('id-ID')}`);
    }

    return {
        teksFinal: barisHasil.join('\n'),
        totalBersih,
        dataParsed
    };
}

// Konversi foto ke Base64 ringan untuk preview langsung di chat
async function bacaFotoKeBase64(fileList) {
    const hasil = [];
    for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(file);
        });
        hasil.push(dataUrl);
    }
    return hasil;
}

function renderPesanGrup(item) {
    const stream = document.getElementById('chatStream');
    const isMine = profilAktif && item.user_id === profilAktif.id;
    const inisial = (item.nama_pengirim || 'B').charAt(0).toUpperCase();
    const jam = new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    let fotoHtml = '';
    if (item.foto_urls && item.foto_urls.length > 0) {
        fotoHtml = `<div class="chat-photos">` +
            item.foto_urls.map(src => `<img src="${src}" alt="Hasil potong">`).join('') +
            `</div>`;
    }

    const row = document.createElement('div');
    row.className = `msg-row ${isMine ? 'mine' : ''}`;
    row.innerHTML = `
    <div class="sender-avatar">${inisial}</div>
    <div class="msg-bubble">
      <div class="sender-name">${item.nama_pengirim}</div>
      <div class="laporan-pre">${item.teks_mentah}</div>
      ${fotoHtml}
      <div class="bubble-actions">
        <button class="btn-salin" onclick="salinDariBubble('${encodeURIComponent(item.teks_mentah)}')">📋 Salin & Lanjut</button>
        <span>${jam} ${isMine ? '✓' : ''}</span>
      </div>
    </div>
  `;
    stream.appendChild(row);
    stream.scrollTop = stream.scrollHeight;
}
async function muatSemuaChatGrup() {
    // Query difilter khusus untuk user_id yang sedang login
    const { data } = await supabaseClient
        .from('laporan_grup')
        .select('*')
        .eq('user_id', profilAktif.id)
        .order('created_at', { ascending: true })
        .limit(50);

    const stream = document.getElementById('chatStream');
    stream.innerHTML = '';
    laporanTerakhirTeks = '';

    if (data && data.length > 0) {
        data.forEach(item => {
            renderPesanGrup(item);
            laporanTerakhirTeks = item.teks_mentah;
        });
    } else {
        // Jika belum ada laporan hari ini, otomatis siapkan template kosong di kotak ketik
        muatTemplateBaru();
    }
}

async function kirimLaporanGrup(e) {
    e.preventDefault();
    const box = document.getElementById('inputLaporanTeks');
    const teksInput = box.value.trim();
    if (!teksInput) return;

    const { teksFinal, totalBersih, dataParsed } = hitungOtomatisDariTeks(teksInput);
    const files = document.getElementById('inputFotoHasil').files;
    const fotoBase64 = files.length > 0 ? await bacaFotoKeBase64(files) : [];

    const payload = {
        user_id: profilAktif.id,
        nama_pengirim: profilAktif.nama,
        tanggal_laporan: tanggalHariIniIndo(),
        ...dataParsed,
        total_bersih: totalBersih,
        teks_mentah: teksFinal,
        foto_urls: fotoBase64
    };

    const { data, error } = await supabaseClient
        .from('laporan_grup')
        .insert([payload])
        .select()
        .single();

    if (error) {
        alert('Gagal mengirim laporan: ' + error.message);
        return;
    }

    laporanTerakhirTeks = teksFinal;
    renderPesanGrup(data);
    box.value = '';
    box.rows = 5;
    document.getElementById('inputFotoHasil').value = '';
    updateLabelFoto();
}

async function initGrup() {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }

    const { data: profil } = await supabaseClient
        .from('profiles')
        .select('id, nama, role')
        .eq('id', user.id)
        .single();

    profilAktif = profil || { id: user.id, nama: 'Barber' };
    await muatSemuaChatGrup();
}

async function logout() {
    await supabaseClient.auth.signOut();
    window.location.href = 'login.html';
}

initGrup();