import { useState, type FormEvent } from 'react';
import AppHeader from './AppHeader';
import { apiRequest } from './api';

type AccountLink = { purpose: 'invite' | 'reset'; token: string };

export function readAccountLink(): AccountLink | null {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const purpose = params.get('account');
  return purpose === 'invite' || purpose === 'reset' ? { purpose, token: params.get('token') ?? '' } : null;
}

const rateError = 'Bir dakika bekleyip tekrar dener misin?';
const retryError = 'İşlem tamamlanamadı. Tekrar dener misin?';

function post(request: typeof apiRequest, route: string, payload: Record<string, string>) {
  return request(`/api/account/${route}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
}

function PasswordFields() {
  return (
    <>
      <label className="duo-field">
        <span>Yeni şifre</span>
        <input className="duo-input" name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" />
      </label>
      <label className="duo-field">
        <span>Yeni şifre tekrar</span>
        <input className="duo-input" name="confirm" type="password" required autoComplete="new-password" />
      </label>
    </>
  );
}

function newPassword(form: FormData) {
  const password = String(form.get('password') ?? '');
  if (password !== form.get('confirm')) throw new Error('Şifreler eşleşmiyor.');
  if (new TextEncoder().encode(password).length > 72) throw new Error('Daha kısa bir şifre seç.');
  return password;
}

export default function AccountAccess({ link, onClose }: { link?: AccountLink; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const invitation = link?.purpose === 'invite';
  const title = invitation ? 'Aile hesabı daveti' : 'Şifreni sıfırla';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    let password = '';
    try {
      if (link) password = newPassword(form);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setSaving(true);
    try {
      const response = link
        ? await post(apiRequest, invitation ? 'invitation/accept' : 'password/reset', { token: link.token, password })
        : await post(apiRequest, 'password/forgot', { email: String(form.get('email') ?? '') });
      if (response.ok) setDone(true);
      else if (response.status === 429) setError(rateError);
      else if (response.status === 400 && link) {
        setError('Bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı iste.');
      } else setError(retryError);
    } catch {
      setError(retryError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AppHeader />
      <main className="ma-main">
        <h1 className="duo-title">{title}</h1>
        {done ? (
          <p className="duo-muted" role="status">
            {link ? 'Şifren kaydedildi. Yeni şifrenle giriş yapabilirsin.'
              : 'Bu e-posta bir hesaba aitse bağlantı gönderilecek.'}
          </p>
        ) : (
          <form onSubmit={submit}>
            <fieldset className="ma-quiz__lock" disabled={saving}>
              {invitation && <p className="duo-muted">Şifreni belirleyerek daveti kabul et ve e-postanı doğrula.</p>}
              {link ? <PasswordFields /> : (
                <label className="duo-field">
                  <span>E-posta</span>
                  <input className="duo-input" name="email" type="email" required maxLength={254} autoComplete="email" />
                </label>
              )}
              {error && <p className="duo-error" role="alert">{error}</p>}
              <button className="duo-btn duo-btn--primary duo-btn--block">
                {saving ? 'İşleniyor…' : link ? 'Şifreyi kaydet' : 'Bağlantı gönder'}
              </button>
            </fieldset>
          </form>
        )}
        <button type="button" className="duo-link" onClick={onClose} disabled={saving}>Giriş ekranına dön</button>
      </main>
    </>
  );
}

export function PasswordChange({ request, onPasswordChanged }: { request: typeof apiRequest; onPasswordChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    let password;
    try {
      password = newPassword(form);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setSaving(true);
    try {
      const response = await post(request, 'password/change', { currentPassword: String(form.get('currentPassword') ?? ''), password });
      if (response.ok) onPasswordChanged();
      else if (response.status === 400) {
        const data = await response.json();
        setError(data.error === 'Current password is incorrect' ? 'Mevcut şifren hatalı.' : retryError);
      } else setError(response.status === 429 ? rateError : retryError);
    } catch {
      setError(retryError);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return <button type="button" className="duo-btn duo-btn--ghost duo-btn--block" onClick={() => setOpen(true)}>Şifremi değiştir</button>;
  }
  return (
    <form onSubmit={submit}>
      <fieldset className="duo-card ma-profile-fields" disabled={saving}>
        <legend>Şifreni değiştir</legend>
        <label className="duo-field">
          <span>Mevcut şifre</span>
          <input className="duo-input" name="currentPassword" type="password" required autoComplete="current-password" />
        </label>
        <PasswordFields />
        {error && <p className="duo-error" role="alert">{error}</p>}
        <button className="duo-btn duo-btn--primary duo-btn--block">{saving ? 'Kaydediliyor…' : 'Şifreyi değiştir'}</button>
        <button type="button" className="duo-link" onClick={() => { setOpen(false); setError(''); }}>Vazgeç</button>
      </fieldset>
    </form>
  );
}
