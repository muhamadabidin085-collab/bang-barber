// Logika Login & Pengalihan Otomatis Berdasarkan Role (Owner / Karyawan)
document.addEventListener('DOMContentLoaded', async () => {
  const formLogin = document.getElementById('form-login');
  if (!formLogin) return;

  // Cek jika sudah login sebelumnya
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    arahkanSesuaiRole(session.user.id);
  }

  formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-login');
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Memeriksa akun...';

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

    if (error) {
      errEl.textContent = 'Login gagal: Email atau kata sandi salah.';
      errEl.classList.remove('hidden');
      btn.disabled = false;
      btn.textContent = 'Masuk ke Dashboard';
      return;
    }

    await arahkanSesuaiRole(data.user.id);
  });
});

async function arahkanSesuaiRole(userId) {
  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('role, aktif')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    alert('Profil akun belum terdaftar di tabel profiles. Hubungi Owner.');
    await supabaseClient.auth.signOut();
    return;
  }

  if (!profile.aktif) {
    alert('Akun Anda sudah dinonaktifkan oleh Owner.');
    await supabaseClient.auth.signOut();
    return;
  }

  if (profile.role === 'owner') {
    window.location.href = 'owner.html';
  } else {
    window.location.href = 'karyawan.html';
  }
}

// Fungsi pelindung halaman dashboard
async function cekSesiWajib(expectedRole) {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = 'login.html';
    return null;
  }

  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single();

  if (!profile || !profile.aktif) {
    await supabaseClient.auth.signOut();
    window.location.href = 'login.html';
    return null;
  }

  if (expectedRole && profile.role !== expectedRole) {
    window.location.href = profile.role === 'owner' ? 'owner.html' : 'karyawan.html';
    return null;
  }

  return profile;
}

async function logoutSistem() {
  await supabaseClient.auth.signOut();
  window.location.href = 'login.html';
}
