import { useEffect, useState, type FormEvent } from 'react';
import Register from './Register';
import Dashboard from './Dashboard';

const errorText: Record<number, string> = {
  400: 'E-postanı ve en az 8 karakterlik şifreni kontrol et.',
  401: 'E-posta ya da şifre hatalı. Bir daha dene!',
};

export default function App() {
  // shortcut: token in localStorage is readable by any XSS, move to httpOnly cookie before production
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [me, setMe] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetch('/api/me', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMe(d.email))
      .catch(() => {
        if (!controller.signal.aborted) logout();
      });
    return () => controller.abort();
  }, [token]);

  function saveToken(t: string) {
    localStorage.setItem('token', t);
    setToken(t);
    setRegistering(false);
  }

  function logout() {
    localStorage.removeItem('token');
    setToken(null);
    setMe(null);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = new FormData(e.currentTarget);
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });
    const data = await res.json();
    if (!res.ok) return setError(errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?');
    saveToken(data.token);
  }

  if (registering && !token) return <Register onToken={saveToken} onClose={() => setRegistering(false)} />;

  const header = (
    <header className="ma-header">
      <div className="ma-brand">
        <img src="/logo.svg" alt="" />
        minik adımlar
      </div>
    </header>
  );

  if (token && me) return <Dashboard key={token} token={token} email={me} onLogout={logout} header={header} />;

  return (
    <>
      {header}
      <main className="ma-main">
        <h1 className="duo-title">Tekrar hoş geldin!</h1>
        <form onSubmit={submit}>
          <label className="duo-field">
            <span className="sr-only">E-posta</span>
            <input
              className={`duo-input${error ? ' duo-input--error' : ''}`}
              name="email"
              type="email"
              placeholder="E-posta"
              required
              autoComplete="email"
            />
          </label>
          <label className="duo-field">
            <span className="sr-only">Şifre</span>
            <input
              className={`duo-input${error ? ' duo-input--error' : ''}`}
              name="password"
              type="password"
              placeholder="Şifre"
              required
              minLength={8}
              autoComplete="current-password"
            />
          </label>
          {error && (
            <p className="duo-error" role="alert">
              {error}
            </p>
          )}
          <button className="duo-btn duo-btn--primary duo-btn--block" type="submit">
            Giriş yap
          </button>
        </form>
        <button className="duo-link" onClick={() => setRegistering(true)}>
          Hesabın yok mu? Kayıt ol
        </button>
      </main>
    </>
  );
}
