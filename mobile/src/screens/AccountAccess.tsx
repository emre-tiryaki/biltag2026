import { useState } from 'react';
import type { AccountLink } from '../accountLink';
import { apiRequest, jsonBody, type Request } from '../api';
import { Button, LinkButton } from '../ui/Button';
import { Field, Input, Section } from '../ui/Form';
import { Screen, useBackHandler } from '../ui/Screen';
import { ErrorText, Status, Txt } from '../ui/Text';

const rateError = 'Bir dakika bekleyip tekrar dener misin?';
const retryError = 'İşlem tamamlanamadı. Tekrar dener misin?';

const post = (request: Request, route: string, payload: Record<string, string>) =>
  request(`/api/account/${route}`, jsonBody('POST', payload));

function newPasswordError(password: string, confirm: string) {
  if (password !== confirm) return 'Şifreler eşleşmiyor.';
  if (new TextEncoder().encode(password).length > 72) return 'Daha kısa bir şifre seç.';
  if (password.length < 8) return 'Şifre en az 8 karakter olmalı.';
}

function PasswordFields({ password, confirm, setPassword, setConfirm, editable }: {
  password: string; confirm: string; setPassword: (v: string) => void; setConfirm: (v: string) => void; editable: boolean;
}) {
  return (
    <>
      <Field label="Yeni şifre">
        <Input value={password} onChangeText={setPassword} secureTextEntry maxLength={72} autoComplete="new-password"
          textContentType="newPassword" editable={editable} accessibilityLabel="Yeni şifre" />
      </Field>
      <Field label="Yeni şifre tekrar">
        <Input value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password"
          textContentType="newPassword" editable={editable} accessibilityLabel="Yeni şifre tekrar" />
      </Field>
    </>
  );
}

export default function AccountAccess({ link, onClose }: { link?: AccountLink; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const invitation = link?.purpose === 'invite';
  useBackHandler(saving ? () => {} : onClose);

  async function submit() {
    setError('');
    const problem = link ? newPasswordError(password, confirm) : email.trim() === '' ? 'E-postanı yazar mısın?' : undefined;
    if (problem) return setError(problem);
    setSaving(true);
    try {
      const response = link
        ? await post(apiRequest, invitation ? 'invitation/accept' : 'password/reset', { token: link.token, password })
        : await post(apiRequest, 'password/forgot', { email: email.trim() });
      if (response.ok) setDone(true);
      else if (response.status === 429) setError(rateError);
      else if (response.status === 400 && link) setError('Bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı iste.');
      else setError(retryError);
    } catch {
      setError(retryError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Txt variant="title" style={{ marginBottom: 24 }}>{invitation ? 'Aile hesabı daveti' : 'Şifreni sıfırla'}</Txt>
      {done ? (
        <Status>{link ? 'Şifren kaydedildi. Yeni şifrenle giriş yapabilirsin.' : 'Bu e-posta bir hesaba aitse bağlantı gönderilecek.'}</Status>
      ) : (
        <>
          {invitation && <Txt variant="muted" style={{ marginBottom: 16 }}>Şifreni belirleyerek daveti kabul et ve e-postanı doğrula.</Txt>}
          {link ? (
            <PasswordFields password={password} confirm={confirm} setPassword={setPassword} setConfirm={setConfirm} editable={!saving} />
          ) : (
            <Field label="E-posta">
              <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email"
                maxLength={254} editable={!saving} accessibilityLabel="E-posta" onSubmitEditing={submit} />
            </Field>
          )}
          {error !== '' && <ErrorText>{error}</ErrorText>}
          <Button title={saving ? 'İşleniyor…' : link ? 'Şifreyi kaydet' : 'Bağlantı gönder'} disabled={saving} onPress={submit} />
        </>
      )}
      <LinkButton title="Giriş ekranına dön" onPress={onClose} disabled={saving} />
    </Screen>
  );
}

export function PasswordChange({ request, onPasswordChanged }: { request: Request; onPasswordChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  async function submit() {
    setError('');
    const problem = newPasswordError(password, confirm);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      const response = await post(request, 'password/change', { currentPassword, password });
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

  if (!open) return <Button title="Şifremi değiştir" variant="ghost" onPress={() => setOpen(true)} />;
  return (
    <Section title="Şifreni değiştir">
      <Field label="Mevcut şifre">
        <Input value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry autoComplete="current-password"
          textContentType="password" editable={!saving} accessibilityLabel="Mevcut şifre" />
      </Field>
      <PasswordFields password={password} confirm={confirm} setPassword={setPassword} setConfirm={setConfirm} editable={!saving} />
      {error !== '' && <ErrorText>{error}</ErrorText>}
      <Button title={saving ? 'Kaydediliyor…' : 'Şifreyi değiştir'} disabled={saving || currentPassword === ''} onPress={submit} />
      <LinkButton title="Vazgeç" disabled={saving} onPress={() => { setOpen(false); setError(''); }} />
    </Section>
  );
}
