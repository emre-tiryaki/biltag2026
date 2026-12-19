import { useEffect, useState, type FormEvent } from 'react';

export default function App() {
  // shortcut: token in localStorage is readable by any XSS, move to httpOnly cookie before production
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [me, setMe] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMe(d.email))
      .catch(() => logout());
  }, [token]);

  function logout() {
    localStorage.removeItem('token');
    setToken(null);
    setMe(null);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = new FormData(e.currentTarget);
    const res = await fetch(`/api/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? data.message ?? 'Hata');
    localStorage.setItem('token', data.token);
    setToken(data.token);
  }

  if (token && me) {
    return (
      <main>
        <p>Giriş yapıldı: {me}</p>
        <button onClick={logout}>Çıkış</button>
      </main>
    );
  }

  return (
    <main>
      <h1>{mode === 'login' ? 'Giriş' : 'Kayıt ol'}</h1>
      <form onSubmit={submit}>
        <label>
          Email <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Şifre{' '}
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        <button type="submit">{mode === 'login' ? 'Giriş yap' : 'Kayıt ol'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'Hesabın yok mu? Kayıt ol' : 'Hesabın var mı? Giriş yap'}
      </button>
    </main>
  );
}
