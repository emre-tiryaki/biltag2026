import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Register from './Register';
import Dashboard from './Dashboard';
import AppHeader from './AppHeader';
import AccountAccess, { readAccountLink } from './AccountAccess';
import { apiRequest } from './api';
import ConsentFields, { documentsChanged, useConsent } from './Consent';

type Identity = { email: string; consentRequired?: boolean };

const errorText: Record<number, string> = {
  400: 'E-postanı ve en az 8 karakterlik şifreni kontrol et.',
  401: 'E-posta ya da şifre hatalı. Bir daha dene!',
  429: 'Çok fazla giriş denemesi yaptın. Bir dakika bekleyip tekrar dene.',
};

export default function App() {
  const [me, setMe] = useState<Identity | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [accountLink, setAccountLink] = useState(readAccountLink);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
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

  useEffect(() => {
    function handleAccountLink() {
      const link = readAccountLink();
      if (!link) return;
      setAccountLink(link);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    handleAccountLink();
    window.addEventListener('hashchange', handleAccountLink);
    return () => window.removeEventListener('hashchange', handleAccountLink);
  }, []);

  function signIn(identity: Identity) {
    setMe(identity);
    setRegistering(false);
    setPasswordChanged(false);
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
    signIn(data);
  }

  if (accountLink) return <AccountAccess key={`${accountLink.purpose}:${accountLink.token}`} link={accountLink} onClose={() => window.location.reload()} />;

  if (loadingSession) return <main className="ma-main"><p role="status">Oturum kontrol ediliyor…</p></main>;

  if (forgotPassword) return <AccountAccess onClose={() => setForgotPassword(false)} />;

  if (registering) return <Register onSignedIn={(email) => signIn({ email })} onClose={() => setRegistering(false)} />;

  if (me?.consentRequired) return <PartnerConsent request={sessionRequest} onAccepted={() => signIn({ email: me.email })}
    onLogout={logout} logoutPending={logoutPending} logoutError={logoutError} />;

  if (me) return <Dashboard request={sessionRequest} email={me.email} onLogout={logout}
    onPasswordChanged={() => { setMe(null); setPasswordChanged(true); setError(''); }}
    logoutPending={logoutPending} logoutError={logoutError} />;

  return (
    <>
      <AppHeader />
      <main className="ma-main">
        <h1 className="duo-title">Tekrar hoş geldin!</h1>
        {passwordChanged && <p className="duo-muted" role="status">Şifren değişti. Yeni şifrenle giriş yapabilirsin.</p>}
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
        <button type="button" className="duo-link" onClick={() => setForgotPassword(true)}>Şifremi unuttum</button>
        <button className="duo-link" onClick={() => setRegistering(true)}>
          Hesabın yok mu? Kayıt ol
        </button>
      </main>
    </>
  );
}

function PartnerConsent({ request, onAccepted, onLogout, logoutPending, logoutError }: {
  request: typeof apiRequest; onAccepted: () => void; onLogout: () => void; logoutPending: boolean; logoutError: string;
}) {
  const consent = useConsent();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || logoutPending || !consent.payload) return;
    setPending(true);
    setError('');
    try {
      const response = await request('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(consent.payload),
      });
      if (response.ok) onAccepted();
      else if (response.status === 412) {
        consent.reload();
        setError(documentsChanged);
      } else setError('Onayın kaydedilemedi. Tekrar dener misin?');
    } catch {
      setError('Onayın kaydedilemedi. Tekrar dener misin?');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <AppHeader />
      <main className="ma-main">
        <h1 className="duo-title">Aile hesabı onayı</h1>
        <form onSubmit={submit}>
          <fieldset className="ma-quiz__lock" disabled={pending || logoutPending}>
            <ConsentFields form={consent} />
          </fieldset>
          {error && <p className="duo-error ma-gap" role="alert">{error}</p>}
          <button className="duo-btn duo-btn--primary duo-btn--block ma-gap" disabled={!consent.payload || pending || logoutPending}>
            {pending ? 'Kaydediliyor…' : 'Onayla ve devam et'}
          </button>
        </form>
        <button className="duo-link" onClick={onLogout} disabled={pending || logoutPending}>Çıkış yap</button>
        {logoutError && <p className="duo-error" role="alert">{logoutError}</p>}
      </main>
    </>
  );
}
