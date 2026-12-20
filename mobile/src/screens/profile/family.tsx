import { useState } from 'react';
import { jsonBody, type Request } from '../../api';
import { todayIso } from '../../dates';
import { okName, parentDateError } from '../../shared';
import { Button, LinkButton } from '../../ui/Button';
import { Field, Input, Notice, Section } from '../../ui/Form';
import { ErrorText, Status, Txt } from '../../ui/Text';
import { DateField, IconChips, NameField, type Interest } from './fields';

export type Partner = { email: string; firstName: string | null; lastName: string | null; role: string | null; invitationPending: boolean };

export const saveErrors: Record<string, string> = {
  'Parent age out of range': 'Ebeveyn 18 ile 100 yaş arasında olmalı.',
  'Child age out of range': 'Çocuğun yaşı 0 ile 18 arasında olmalı.',
  'Child too close in age to a parent': 'Her ebeveyn çocuktan en az 12 yaş büyük olmalı.',
  'Unknown interest': 'İlgi alanlarından biri artık kullanılamıyor. Profili yeniden açıp dener misin?',
  'Email already registered': 'Bu e-posta zaten kayıtlı. Başka bir e-posta dener misin?',
  'Family already has two parents': 'Ailende zaten iki ebeveyn var.',
};
export const saveError = 'Profil kaydedilemedi. Tekrar dener misin?';
const rateError = 'Bir dakika bekleyip tekrar dener misin?';

const toggled = <T,>(list: T[], item: T) => list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

// Home materials belong to the whole family; activities are only planned with what is at home.
export function MaterialsForm({ selected, options, request, onSaved }: {
  selected: string[]; options: Interest[]; request: Request; onSaved: (materials: string[]) => void;
}) {
  const [next, setNext] = useState(selected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'unchanged' | 'saved'>('idle');

  async function submit() {
    setError('');
    setStatus('idle');
    if (next.length === selected.length && next.every((name) => selected.includes(name))) return setStatus('unchanged');
    setBusy(true);
    try {
      const response = await request('/api/profile/materials', jsonBody('PUT', { materials: next }));
      if (!response.ok) {
        setError(response.status === 400 ? 'Malzemelerden biri artık kullanılamıyor. Profili yeniden açıp dener misin?' : saveError);
        return;
      }
      onSaved((await response.json()).materials);
      setStatus('saved');
    } catch {
      setError(saveError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Evdeki malzemeler">
      <Txt variant="small">Etkinlikleri sadece evinizde olan malzemelerle öneriyoruz. Hiçbiri yoksa boş bırakabilirsin.</Txt>
      <IconChips options={options} disabled={busy} isSelected={({ name }) => next.includes(name)}
        onToggle={({ name }) => { setNext((list) => toggled(list, name)); setError(''); setStatus('idle'); }} />
      {error !== '' && <Notice tone="wrong">{error}</Notice>}
      {status !== 'idle' && <Notice tone={status === 'saved' ? 'correct' : 'neutral'}>
        {status === 'saved' ? 'Harika! Malzemeler güncellendi.' : 'Kaydedilecek değişiklik yok.'}
      </Notice>}
      <Button title={busy ? 'Kaydediliyor…' : 'Malzemeleri kaydet'} disabled={busy} onPress={submit} />
    </Section>
  );
}

export function PartnerCard({ partner, request, onEmailChanged }: {
  partner: Partner; request: Request; onEmailChanged: (email: string) => void;
}) {
  const [sending, setSending] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function resend() {
    setSending(true);
    setStatus('');
    setError('');
    try {
      const response = await request('/api/account/invitation/resend', { method: 'POST' });
      if (response.ok) setStatus('Davet e-postası gönderildi.');
      else if (response.status === 429) setError(rateError);
      else if (response.status === 404) setError('Bekleyen davet bulunamadı. Profili yeniden aç.');
      else setError('Davet gönderilemedi. Tekrar dener misin?');
    } catch {
      setError('Davet gönderilemedi. Tekrar dener misin?');
    } finally {
      setSending(false);
    }
  }

  async function changeEmail() {
    setSending(true);
    setStatus('');
    setError('');
    try {
      const response = await request('/api/account/invitation', jsonBody('PATCH', { email: email.trim() }));
      if (response.ok) {
        const { email: saved } = await response.json();
        onEmailChanged(saved);
        setEditingEmail(false);
        setStatus('Davet e-postası güncellendi.');
      } else if (response.status === 409) setError(saveErrors['Email already registered']);
      else if (response.status === 400) setError('Farklı ve geçerli bir e-posta adresi yaz.');
      else if (response.status === 429) setError(rateError);
      else setError('Davet e-postası güncellenemedi.');
    } catch {
      setError('Davet e-postası güncellenemedi.');
    } finally {
      setSending(false);
    }
  }

  const icon = partner.role === 'anne' ? '👩' : partner.role === 'baba' ? '👨' : '👤';
  return (
    <Section title="Aile hesabı">
      <Txt weight={800}>{icon} {[partner.firstName, partner.lastName].filter(Boolean).join(' ') || 'Diğer ebeveyn'}</Txt>
      <Txt variant="muted">{partner.email}</Txt>
      {partner.invitationPending && (
        <>
          <Txt variant="muted">E-posta doğrulaması bekleniyor.</Txt>
          {editingEmail ? (
            <>
              <Field label="Yeni e-posta">
                <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="off"
                  maxLength={254} editable={!sending} accessibilityLabel="Yeni e-posta" />
              </Field>
              <Button title="Adresi güncelle ve davet et" disabled={sending || email.trim() === ''} onPress={changeEmail} />
              <LinkButton title="Vazgeç" disabled={sending} onPress={() => { setEditingEmail(false); setError(''); }} />
            </>
          ) : (
            <>
              <Button title={sending ? 'Gönderiliyor…' : 'Daveti yeniden gönder'} variant="ghost" disabled={sending} onPress={resend} />
              <LinkButton title="E-posta adresini düzelt" disabled={sending} onPress={() => { setEditingEmail(true); setError(''); setStatus(''); }} />
            </>
          )}
          {status !== '' && <Status>{status}</Status>}
          {error !== '' && <ErrorText>{error}</ErrorText>}
        </>
      )}
    </Section>
  );
}

export function PartnerForm({ request, role, interests, onAdded }: {
  request: Request; role: string | null; interests: Interest[]; onAdded: (partner: Partner) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ firstName: '', lastName: '', birthDate: '', email: '', interests: [] as number[] });
  const set = (patch: Partial<typeof form>) => { setForm((current) => ({ ...current, ...patch })); setError(''); };
  const noun = role === 'anne' ? 'Baba' : role === 'baba' ? 'Anne' : 'Diğer ebeveyn';

  async function submit() {
    const problem = !okName(form.firstName) || !okName(form.lastName) ? 'Ad ve soyad alanlarını kontrol eder misin?'
      : !form.birthDate ? 'Doğum tarihini seçer misin?'
      : form.email.trim() === '' ? 'E-posta adresini yazar mısın?'
      : parentDateError(form.birthDate, todayIso()) ?? '';
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const response = await request('/api/profile/partner', jsonBody('POST', { ...form, email: form.email.trim() }));
      const data = await response.json();
      if (response.ok) onAdded(data);
      else setError(saveErrors[data.error] ?? (response.status === 400 ? 'Bilgileri kontrol edip tekrar dener misin?' : saveError));
    } catch {
      setError(saveError);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return <Button title={`+ ${noun} davet et`} variant="ghost" onPress={() => setOpen(true)} style={{ marginBottom: 16 }} />;
  return (
    <Section title={`${noun} hesabı`}>
      <Txt variant="small">{noun} e-posta bağlantısından şifresini belirler. Çocukların bilgilerini görmek için giriş yapıp onay verir.</Txt>
      <NameField label="Ad" value={form.firstName} onChange={(firstName) => set({ firstName })} editable={!busy} />
      <NameField label="Soyad" value={form.lastName} onChange={(lastName) => set({ lastName })} editable={!busy} />
      <DateField label="Doğum tarihi" value={form.birthDate} parent disabled={busy} onChange={(birthDate) => set({ birthDate })} />
      <Field label="E-posta">
        <Input value={form.email} onChangeText={(email) => set({ email })} keyboardType="email-address" autoCapitalize="none"
          autoComplete="off" maxLength={254} editable={!busy} accessibilityLabel="E-posta" />
      </Field>
      <IconChips label="İlgi alanları" options={interests} disabled={busy} isSelected={({ id }) => form.interests.includes(id)}
        onToggle={({ id }) => set({ interests: toggled(form.interests, id) })} />
      {error !== '' && <Notice tone="wrong">{error}</Notice>}
      <Button title={busy ? 'Kaydediliyor…' : 'Davet et'} disabled={busy} onPress={submit} />
    </Section>
  );
}
