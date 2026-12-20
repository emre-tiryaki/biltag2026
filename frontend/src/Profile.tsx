import { useEffect, useState, type FormEvent } from 'react';
import type { apiRequest } from './api';
import AppHeader from './AppHeader';
import { PasswordChange } from './AccountAccess';
import { DISABILITIES, DISABILITY_DETAILS, GENDERS, ROLES, SCHOOLS } from './profileOptions';
import { today } from './quiz/Calendar';
import Choice from './quiz/Choice';
import { okName, parentDateError } from './validation';

export type ChildSummary = {
  id: number;
  name: string | null;
  age: number;
  assessmentCompleted: boolean;
  developmentGoals: string[];
  // finished activities of this child per domain, most first; latest few with the parent's feedback
  learned?: { domain: string; count: number; recent: { title: string; feedback: 'kolay' | 'uygun' | 'zor' }[] }[];
};

type Parent = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  birthDate: string | null;
  role: string | null;
  interests: number[];
};
type Child = {
  id: number;
  name: string | null;
  gender: string | null;
  birthDate: string;
  school: string | null;
  disability: string | null;
  disabilityDetail: string | null;
  interests: number[];
};
type Partner = { email: string; firstName: string | null; lastName: string | null; role: string | null; invitationPending: boolean };
type FamilyProfile = { parent: Parent; partner: Partner | null; children: Child[]; materials: string[] };
type Interest = { id: number; name: string; icon: string };
type Changes = Record<string, string | null | number[]>;

const saveErrors: Record<string, string> = {
  'Parent age out of range': 'Ebeveyn 18 ile 100 yaş arasında olmalı.',
  'Child age out of range': 'Çocuğun yaşı 0 ile 18 arasında olmalı.',
  'Child too close in age to a parent': 'Her ebeveyn çocuktan en az 12 yaş büyük olmalı.',
  'Unknown interest': 'İlgi alanlarından biri artık kullanılamıyor. Sayfayı yeniden açıp dener misin?',
  'Email already registered': 'Bu e-posta zaten kayıtlı. Başka bir e-posta dener misin?',
  'Family already has two parents': 'Ailende zaten iki ebeveyn var.',
};
const saveError = 'Profil kaydedilemedi. Tekrar dener misin?';

export default function Profile({ request, onClose, onChildSaved, onPasswordChanged }: {
  request: typeof apiRequest; onClose: () => void; onChildSaved: (child: ChildSummary) => void; onPasswordChanged: () => void;
}) {
  const [profile, setProfile] = useState<FamilyProfile>();
  const [interests, setInterests] = useState<Interest[]>([]);
  const [materials, setMaterials] = useState<Interest[]>([]);
  const [childId, setChildId] = useState<number>();
  const [loadingError, setLoadingError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async (url: string) => {
      const response = await request(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Profile load failed');
      return response.json();
    };
    Promise.all([load('/api/profile'), load('/api/interests'), load('/api/materials')])
      .then(([data, options, materialOptions]) => {
        setProfile(data);
        setInterests(options);
        setMaterials(materialOptions);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadingError(true);
      });
    return () => controller.abort();
  }, [request, attempt]);

  async function save(person: Parent | Child, changes: Changes) {
    const isChild = 'id' in person;
    setSaving(true);
    try {
      const response = await request(isChild ? `/api/profile/children/${person.id}` : '/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 400) return saveErrors[data.error] ?? 'Profil bilgilerini kontrol edip tekrar dener misin?';
        return saveError;
      }
      if (isChild) {
        onChildSaved(data);
        setProfile((current) => current && ({
          ...current, children: current.children.map((child) => child.id !== person.id ? child : {
            // the server drops the detail when only the disability changes
            ...child, ...('disability' in changes && { disabilityDetail: null }), ...changes,
          }),
        }));
      } else {
        setProfile((current) => current && ({ ...current, parent: data }));
      }
    } catch {
      return saveError;
    } finally {
      setSaving(false);
    }
  }

  const person = profile?.children.find(({ id }) => id === childId) ?? profile?.parent;

  return (
    <>
      <AppHeader action={
        <button type="button" className="duo-btn duo-btn--ghost ma-header__action ma-profile-nav ma-profile-nav--back" disabled={saving} onClick={onClose}>
          <span aria-hidden="true">←</span>
          <span>Ana sayfaya dön</span>
        </button>
      } />
      <main className="ma-main ma-profile">
        <div className="ma-profile-heading">
          <span className="ma-profile-heading__icon" aria-hidden="true">👤</span>
          <h1 className="duo-title">Profil</h1>
        </div>
        {!profile && !loadingError && <p className="duo-card" role="status">Profil yükleniyor…</p>}
        {loadingError && (
          <div className="duo-card">
            <p className="ma-profile-feedback duo-feedback--wrong" role="alert">Profili açamadık. Tekrar dener misin?</p>
            <button type="button" className="duo-btn duo-btn--ghost duo-btn--block" onClick={() => {
              setLoadingError(false);
              setAttempt((value) => value + 1);
            }}>Tekrar dene</button>
          </div>
        )}
        {profile && person && (
          <>
            <fieldset className="ma-profile-picker" disabled={saving}>
              <legend>Düzenlenecek profil</legend>
              <div className="ma-profile-picker__options">
                <Choice selected={childId === undefined} onClick={() => setChildId(undefined)}>
                  <span className="ma-profile-picker__icon" aria-hidden="true">👤</span>
                  <span>Benim profilim</span>
                </Choice>
                {profile.children.map((child, index) => (
                  <Choice key={child.id} selected={childId === child.id} onClick={() => setChildId(child.id)}>
                    <span className="ma-profile-picker__icon" aria-hidden="true">🧒</span>
                    <span>{child.name ?? `Çocuk ${index + 1}`}</span>
                  </Choice>
                ))}
              </div>
            </fieldset>
            <ProfileForm key={childId ?? 'parent'} person={person} interests={interests} saving={saving}
              onSave={(changes) => save(person, changes)} />
            {childId === undefined && (
              <MaterialsForm selected={profile.materials} options={materials} request={request}
                onSaved={(saved) => setProfile((current) => current && ({ ...current, materials: saved }))} />
            )}
            {childId === undefined && (profile.partner
              ? <PartnerCard partner={profile.partner} request={request}
                  onEmailChanged={(email) => setProfile((current) => current?.partner
                    ? { ...current, partner: { ...current.partner, email } } : current)} />
              : <PartnerForm request={request} role={profile.parent.role} interests={interests}
                  onAdded={(partner) => setProfile((current) => current && ({ ...current, partner }))} />)}
            {childId === undefined && <PasswordChange request={request} onPasswordChanged={onPasswordChanged} />}
          </>
        )}
      </main>
    </>
  );
}

function ProfileForm({ person, interests, saving, onSave }: {
  person: Parent | Child; interests: Interest[]; saving: boolean;
  onSave: (changes: Changes) => Promise<string | undefined>;
}) {
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'unchanged' | 'saved'>('idle');
  const isChild = 'id' in person;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setStatus('idle');
    const form = new FormData(event.currentTarget);
    const { interests: currentInterests, ...fields } = person;
    const changes: Changes = {};
    for (const [field, current] of Object.entries(fields)) {
      const value = form.get(field);
      if (typeof value !== 'string') continue;
      const next = value.trim() || null;
      if (next === current) continue;
      if (['firstName', 'lastName', 'name'].includes(field) && (!next || !okName(next))) {
        setError('Ad ve soyad alanlarını kontrol eder misin?');
        return;
      }
      changes[field] = next;
    }
    const selected = form.getAll('interests').map(Number);
    if (selected.length !== currentInterests.length || selected.some((id) => !currentInterests.includes(id))) {
      changes.interests = selected;
    }
    if (Object.keys(changes).length === 0) {
      setStatus('unchanged');
      return;
    }
    const message = await onSave(changes);
    if (message) setError(message);
    else setStatus('saved');
  }

  return (
    <form onSubmit={submit} onChange={() => { setError(''); setStatus('idle'); }}>
      <fieldset className="duo-card ma-profile-fields" disabled={saving}>
        <legend>{isChild ? 'Çocuk bilgileri' : 'Kişisel bilgiler'}</legend>
        {isChild ? (
          <>
            <NameField name="name" label="Ad" value={person.name} />
            <SelectField name="gender" label="Cinsiyet" value={person.gender}
              options={person.gender === null ? [{ value: null, label: 'Belirtilmemiş' }, ...GENDERS] : GENDERS} />
          </>
        ) : (
          <>
            <label className="duo-field">
              <span>E-posta</span>
              <input className="duo-input" type="email" value={person.email} readOnly />
            </label>
            <div className="ma-profile-names">
              <NameField name="firstName" label="Ad" value={person.firstName} />
              <NameField name="lastName" label="Soyad" value={person.lastName} />
            </div>
            <SelectField name="role" label="Ebeveyn rolü" value={person.role}
              options={person.role === null ? [{ value: null, label: 'Belirtilmemiş' }, ...ROLES] : ROLES} />
          </>
        )}
        <label className="duo-field">
          <span>Doğum tarihi</span>
          <input className="duo-input" type="date" name="birthDate" defaultValue={person.birthDate ?? ''} required={person.birthDate !== null} />
        </label>
        {isChild && (
          <>
            <SelectField name="school" label="Okul" value={person.school} options={SCHOOLS} />
            <DisabilityFields disability={person.disability} detail={person.disabilityDetail} />
          </>
        )}
        <fieldset className="ma-profile-interests">
          <legend>İlgi alanları</legend>
          <div className="ma-profile-interests__options">
            {interests.map(({ id, name, icon }) => (
              <label className="duo-choice" key={id}>
                <span className="ma-profile-interests__icon" aria-hidden="true">{icon}</span>
                <span>{name}</span>
                <input type="checkbox" name="interests" value={id} defaultChecked={person.interests.includes(id)} />
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p className="ma-profile-feedback duo-feedback--wrong" role="alert">{error}</p>}
        {status !== 'idle' && (
          <p className={`ma-profile-feedback${status === 'saved' ? ' duo-feedback--correct' : ''}`} role="status">
            {status === 'saved' ? 'Değişiklikler kaydedildi.' : 'Kaydedilecek değişiklik yok.'}
          </p>
        )}
        <button className="duo-btn duo-btn--primary duo-btn--block" type="submit">{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
      </fieldset>
    </form>
  );
}

// Home materials belong to the whole family; activities are only planned with what is at home.
function MaterialsForm({ selected, options, request, onSaved }: {
  selected: string[]; options: Interest[]; request: typeof apiRequest; onSaved: (materials: string[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'unchanged' | 'saved'>('idle');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setStatus('idle');
    const next = new FormData(event.currentTarget).getAll('materials').map(String);
    if (next.length === selected.length && next.every((name) => selected.includes(name))) {
      setStatus('unchanged');
      return;
    }
    setBusy(true);
    try {
      const response = await request('/api/profile/materials', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ materials: next }),
      });
      if (!response.ok) {
        setError(response.status === 400 ? 'Malzemelerden biri artık kullanılamıyor. Sayfayı yeniden açıp dener misin?' : saveError);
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
    <form onSubmit={submit} onChange={() => { setError(''); setStatus('idle'); }}>
      <fieldset className="duo-card ma-profile-fields" disabled={busy}>
        <legend>Evdeki malzemeler</legend>
        <p className="duo-muted ma-profile-hint">Etkinlikleri sadece evinizde olan malzemelerle öneriyoruz. Hiçbiri yoksa boş bırakabilirsin.</p>
        <div className="ma-profile-interests">
          <div className="ma-profile-interests__options">
            {options.map(({ id, name, icon }) => (
              <label className="duo-choice" key={id}>
                <span className="ma-profile-interests__icon" aria-hidden="true">{icon}</span>
                <span>{name}</span>
                <input type="checkbox" name="materials" value={name} defaultChecked={selected.includes(name)} />
              </label>
            ))}
          </div>
        </div>
        {error && <p className="ma-profile-feedback duo-feedback--wrong" role="alert">{error}</p>}
        {status !== 'idle' && (
          <p className={`ma-profile-feedback${status === 'saved' ? ' duo-feedback--correct' : ''}`} role="status">
            {status === 'saved' ? 'Harika! Malzemeler güncellendi.' : 'Kaydedilecek değişiklik yok.'}
          </p>
        )}
        <button className="duo-btn duo-btn--primary duo-btn--block" type="submit">{busy ? 'Kaydediliyor…' : 'Malzemeleri kaydet'}</button>
      </fieldset>
    </form>
  );
}

function PartnerCard({ partner, request, onEmailChanged }: {
  partner: Partner; request: typeof apiRequest; onEmailChanged: (email: string) => void;
}) {
  const [sending, setSending] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function resend() {
    setSending(true);
    setStatus('');
    setError('');
    try {
      const response = await request('/api/account/invitation/resend', { method: 'POST' });
      if (response.ok) setStatus('Davet e-postası gönderildi.');
      else if (response.status === 429) setError('Bir dakika bekleyip tekrar dener misin?');
      else if (response.status === 404) setError('Bekleyen davet bulunamadı. Profili yeniden aç.');
      else setError('Davet gönderilemedi. Tekrar dener misin?');
    } catch {
      setError('Davet gönderilemedi. Tekrar dener misin?');
    } finally {
      setSending(false);
    }
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setStatus('');
    setError('');
    try {
      const response = await request('/api/account/invitation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email') }),
      });
      if (response.ok) {
        const { email } = await response.json();
        onEmailChanged(email);
        setEditingEmail(false);
        setStatus('Davet e-postası güncellendi.');
      } else if (response.status === 409) setError(saveErrors['Email already registered']);
      else if (response.status === 400) setError('Farklı ve geçerli bir e-posta adresi yaz.');
      else if (response.status === 429) setError('Bir dakika bekleyip tekrar dener misin?');
      else setError('Davet e-postası güncellenemedi.');
    } catch {
      setError('Davet e-postası güncellenemedi.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="duo-card ma-profile-partner" aria-labelledby="partner-title">
      <h2 id="partner-title">Aile hesabı</h2>
      <p>
        <span aria-hidden="true">{partner.role === 'anne' ? '👩' : partner.role === 'baba' ? '👨' : '👤'}</span>{' '}
        <strong>{[partner.firstName, partner.lastName].filter(Boolean).join(' ') || 'Diğer ebeveyn'}</strong>
      </p>
      <p className="duo-muted">{partner.email}</p>
      {partner.invitationPending && (
        <>
          <p className="duo-muted">E-posta doğrulaması bekleniyor.</p>
          {editingEmail ? (
            <form className="ma-gap" onSubmit={changeEmail}>
              <fieldset className="ma-quiz__lock" disabled={sending}>
                <label className="duo-field">
                  <span>Yeni e-posta</span>
                  <input className="duo-input" name="email" type="email" required maxLength={254} autoComplete="off" />
                </label>
                <button className="duo-btn duo-btn--primary duo-btn--block">Adresi güncelle ve davet et</button>
                <button type="button" className="duo-link" onClick={() => { setEditingEmail(false); setError(''); }}>Vazgeç</button>
              </fieldset>
            </form>
          ) : (
            <>
              <button type="button" className="duo-btn duo-btn--ghost duo-btn--block" disabled={sending} onClick={resend}>
                {sending ? 'Gönderiliyor…' : 'Daveti yeniden gönder'}
              </button>
              <button type="button" className="duo-link" disabled={sending} onClick={() => {
                setEditingEmail(true); setError(''); setStatus('');
              }}>E-posta adresini düzelt</button>
            </>
          )}
          {status && <p className="duo-muted" role="status">{status}</p>}
          {error && <p className="duo-error" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}

function PartnerForm({ request, role, interests, onAdded }: {
  request: typeof apiRequest; role: string | null; interests: Interest[]; onAdded: (partner: Partner) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const noun = role === 'anne' ? 'Baba' : role === 'baba' ? 'Anne' : 'Diğer ebeveyn';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (field: string) => String(form.get(field) ?? '');
    const [firstName, lastName, birthDate] = ['firstName', 'lastName', 'birthDate'].map(text);
    const problem = !okName(firstName) || !okName(lastName) ? 'Ad ve soyad alanlarını kontrol eder misin?'
      : parentDateError(birthDate, today) ?? '';
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const response = await request('/api/profile/partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: text('email'), firstName, lastName, birthDate, interests: form.getAll('interests').map(Number) }),
      });
      const data = await response.json();
      if (response.ok) onAdded(data);
      else setError(saveErrors[data.error] ?? (response.status === 400 ? 'Bilgileri kontrol edip tekrar dener misin?' : saveError));
    } catch {
      setError(saveError);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="duo-btn duo-btn--ghost duo-btn--block" onClick={() => setOpen(true)}>
        + {noun} davet et
      </button>
    );
  }
  return (
    <form onSubmit={submit} onChange={() => setError('')}>
      <fieldset className="duo-card ma-profile-fields" disabled={busy}>
        <legend>{noun} hesabı</legend>
        <p className="duo-muted ma-profile-hint">{noun} e-posta bağlantısından şifresini belirler. Çocukların bilgilerini görmek için giriş yapıp onay verir.</p>
        <div className="ma-profile-names">
          <NameField name="firstName" label="Ad" value="" />
          <NameField name="lastName" label="Soyad" value="" />
        </div>
        <label className="duo-field">
          <span>Doğum tarihi</span>
          <input className="duo-input" type="date" name="birthDate" required />
        </label>
        <label className="duo-field">
          <span>E-posta</span>
          <input className="duo-input" type="email" name="email" required maxLength={254} autoComplete="off" />
        </label>
        <fieldset className="ma-profile-interests">
          <legend>İlgi alanları</legend>
          <div className="ma-profile-interests__options">
            {interests.map(({ id, name, icon }) => (
              <label className="duo-choice" key={id}>
                <span className="ma-profile-interests__icon" aria-hidden="true">{icon}</span>
                <span>{name}</span>
                <input type="checkbox" name="interests" value={id} />
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p className="ma-profile-feedback duo-feedback--wrong" role="alert">{error}</p>}
        <button className="duo-btn duo-btn--primary duo-btn--block" type="submit">{busy ? 'Kaydediliyor…' : 'Davet et'}</button>
      </fieldset>
    </form>
  );
}

function NameField({ name, label, value }: { name: string; label: string; value: string | null }) {
  return (
    <label className="duo-field">
      <span>{label}</span>
      <input className="duo-input" name={name} defaultValue={value ?? ''} maxLength={50} required={value !== null} />
    </label>
  );
}

// The detail choices follow the disability selected in the form; a new disability starts without a detail.
function DisabilityFields({ disability, detail }: { disability: string | null; detail: string | null }) {
  const [selected, setSelected] = useState(disability);
  const details = selected ? DISABILITY_DETAILS[selected] : undefined;
  return (
    <>
      <SelectField name="disability" label="Engel durumu" value={disability} onChange={setSelected}
        options={[
          { value: null, label: 'Yok' },
          ...DISABILITIES.map((value) => ({ value, label: value })),
          ...(disability && !DISABILITIES.includes(disability) ? [{ value: disability, label: disability }] : []),
        ]} />
      {selected && details && (
        <SelectField key={selected} name="disabilityDetail" label="Engel detayı" value={selected === disability ? detail : null}
          options={[{ value: null, label: 'Emin değilim' }, ...details.map((value) => ({ value, label: value }))]} />
      )}
    </>
  );
}

function SelectField({ name, label, value, options, onChange }: {
  name: string; label: string; value: string | null; options: readonly { value: string | null; label: string }[];
  onChange?: (value: string | null) => void;
}) {
  return (
    <label className="duo-field">
      <span>{label}</span>
      <select className="duo-input" name={name} defaultValue={value ?? ''} onChange={onChange && ((e) => onChange(e.target.value || null))}>
        {options.map((option) => <option key={option.value ?? ''} value={option.value ?? ''}>{option.label}</option>)}
      </select>
    </label>
  );
}
