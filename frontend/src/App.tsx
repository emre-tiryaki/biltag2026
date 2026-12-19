import { useEffect, useState, type FormEvent } from 'react';

const errorText: Record<number, string> = {
  400: 'E-postanı ve en az 8 karakterlik şifreni kontrol et.',
  401: 'E-posta ya da şifre hatalı. Bir daha dene!',
  409: 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene?',
};

export default function App() {
  // shortcut: token in localStorage is readable by any XSS, move to httpOnly cookie before production
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [me, setMe] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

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
    if (!isLogin && password !== confirm) return setError('Şifreler eşleşmiyor. Bir daha kontrol et!');
    const form = new FormData(e.currentTarget);
    const res = await fetch(`/api/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });
    const data = await res.json();
    if (!res.ok) return setError(errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?');
    localStorage.setItem('token', data.token);
    setToken(data.token);
  }

  const isLogin = mode === 'login';
  const strength = passwordStrength(password);
  const mismatch = confirm !== '' && password !== confirm;

  return (
    <>
      <header className="ma-header">
        <div className="ma-brand">
          <img src="/logo.svg" alt="" />
          minik adımlar
        </div>
      </header>

      {token && me ? (
        <main className="ma-main">
          <img className="ma-hero" src="/logo.svg" alt="" />
          <h1 className="duo-title">Hoş geldin!</h1>
          <p className="duo-muted">{me} olarak giriş yaptın. Bugün yeni bir minik adım atalım mı?</p>
          <button className="duo-btn duo-btn--ghost duo-btn--block" onClick={logout}>
            Çıkış yap
          </button>
        </main>
      ) : (
        <main className="ma-main">
          <h1 className="duo-title">{isLogin ? 'Tekrar hoş geldin!' : 'Hadi başlayalım!'}</h1>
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
                placeholder={isLogin ? 'Şifre' : 'Şifre (en az 8 karakter)'}
                required
                minLength={8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {!isLogin && password && (
              <div className="ma-strength" aria-live="polite">
                <div className="duo-progress">
                  <div
                    className="duo-progress__fill"
                    style={{ width: `${(strength.score / 5) * 100}%`, background: strength.color }}
                  />
                </div>
                <span style={{ color: strength.color }}>{strength.label}</span>
              </div>
            )}
            {!isLogin && (
              <label className="duo-field">
                <span className="sr-only">Şifreyi doğrula</span>
                <input
                  className={`duo-input${mismatch ? ' duo-input--error' : ''}`}
                  type="password"
                  placeholder="Şifreyi doğrula"
                  required
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  aria-invalid={mismatch}
                />
                {mismatch && <span className="duo-error">Şifreler eşleşmiyor.</span>}
              </label>
            )}
            {error && (
              <p className="duo-error" role="alert">
                {error}
              </p>
            )}
            <button className="duo-btn duo-btn--primary duo-btn--block" type="submit">
              {isLogin ? 'Giriş yap' : 'Hesap oluştur'}
            </button>
          </form>
          <button className="duo-link" onClick={() => setMode(isLogin ? 'register' : 'login')}>
            {isLogin ? 'Hesabın yok mu? Kayıt ol' : 'Zaten hesabın var mı? Giriş yap'}
          </button>
        </main>
      )}
    </>
  );
}

// score 0-5: length 8+, length 12+, mixed case, digit, symbol
function passwordStrength(pw: string) {
  const score = [pw.length >= 8, pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  if (score <= 1) return { score, label: 'Zayıf', color: 'var(--duo-red)' };
  if (score <= 3) return { score, label: 'Fena değil', color: 'var(--duo-orange)' };
  return { score, label: 'Güçlü!', color: 'var(--duo-green)' };
}
