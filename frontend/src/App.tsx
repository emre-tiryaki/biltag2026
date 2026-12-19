import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Register from './Register';
import Dashboard from './Dashboard';
import AppHeader from './AppHeader';
import { apiRequest } from './api';

const errorText: Record<number, string> = {
  400: 'E-postanı ve en az 8 karakterlik şifreni kontrol et.',
  401: 'E-posta ya da şifre hatalı. Bir daha dene!',
  429: 'Çok fazla giriş denemesi yaptın. Bir dakika bekleyip tekrar dene.',
};

export default function App() {
  const [me, setMe] = useState<{ email: string } | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState('');
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    try {
      localStorage.removeItem('token');
    } catch {
      // Cookie sessions also work when browser storage is disabled.
    }
    apiRequest('/api/me', { signal: controller.signal })
      .then(async (response) => {
        const user = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setMe(user);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSession(false);
      });
    return () => controller.abort();
  }, []);

  function signIn(email: string) {
    setMe({ email });
    setRegistering(false);
    setLogoutError('');
  }

  const sessionRequest: typeof apiRequest = useCallback(async (url, options) => {
    const response = await apiRequest(url, options);
    if (response.status === 401 && !options?.signal?.aborted) {
      setMe((current) => current === me ? null : current);
    }
    return response;
  }, [me]);

  async function logout() {
    setLogoutPending(true);
    setLogoutError('');
    try {
      const response = await sessionRequest('/api/logout', { method: 'POST' });
      if (response.ok) setMe((current) => current === me ? null : current);
      else if (response.status !== 401) throw new Error('Logout failed');
    } catch {
      setLogoutError('Çıkış yapılamadı. Tekrar dener misin?');
    } finally {
      setLogoutPending(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = new FormData(e.currentTarget);
    const res = await apiRequest('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });
    if (!res.ok) return setError(errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?');
    const data = await res.json();
    signIn(data.email);
  }

  if (loadingSession) return <main className="ma-main"><p role="status">Oturum kontrol ediliyor…</p></main>;

  if (registering) return <Register onSignedIn={signIn} onClose={() => setRegistering(false)} />;

  if (me) return <Dashboard request={sessionRequest} email={me.email} onLogout={logout}
    logoutPending={logoutPending} logoutError={logoutError} />;

  return (
    <>
      <AppHeader />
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
