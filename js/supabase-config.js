// Ganti URL dan ANON KEY berikut dengan kredensial dari Project Settings -> API di Supabase
const SUPABASE_URL = 'https://sjrhodhcefqnnsrcgihp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqcmhvZGhjZWZxbm5zcmNnaWhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNjI5NTIsImV4cCI6MjExMTgzODk1Mn0.cDyqytpiuzvhTQ7nm5kuBzl5YQMU3G-EgT0KNolmiZM';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper Format Rupiah
function formatRupiah(angka) {
  if (angka === null || angka === undefined) return 'Rp0';
  if (Number(angka) === 0) return 'Menyesuaikan';
  return 'Rp' + Number(angka).toLocaleString('id-ID');
}

function formatRupiahStrict(angka) {
  return 'Rp' + Number(angka || 0).toLocaleString('id-ID');
}

function getHariIniISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().split('T')[0];
}

function getBadgeStatus(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('selesai') || s.includes('disetujui') || s.includes('lunas') || s.includes('hadir')) {
    return `<span class="badge badge-success">${status}</span>`;
  }
  if (s.includes('dikonfirmasi') || s.includes('dikerjakan')) {
    return `<span class="badge badge-info">${status}</span>`;
  }
  if (s.includes('batal') || s.includes('ditolak')) {
    return `<span class="badge badge-danger">${status}</span>`;
  }
  return `<span class="badge badge-warning">${status}</span>`;
}
