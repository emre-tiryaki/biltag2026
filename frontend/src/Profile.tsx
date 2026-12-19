import { useEffect, useState, type FormEvent } from 'react';
import AppHeader from './AppHeader';
import { DISABILITIES, GENDERS, ROLES, SCHOOLS } from './profileOptions';
import Choice from './quiz/Choice';
import { okName } from './validation';

export type ChildSummary = {
  id: number;
  name: string | null;
  age: number;
  assessmentCompleted: boolean;
  developmentGoals: string[];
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
  interests: number[];
};
type FamilyProfile = { parent: Parent; children: Child[] };
type Interest = { id: number; name: string; icon: string };
type Changes = Record<string, string | null | number[]>;

const saveErrors: Record<string, string> = {
  'Parent age out of range': 'Ebeveyn 18 ile 100 yaş arasında olmalı.',
  'Child age out of range': 'Çocuğun yaşı 0 ile 18 arasında olmalı.',
  'Child too close in age to a parent': 'Her ebeveyn çocuktan en az 12 yaş büyük olmalı.',
  'Unknown interest': 'İlgi alanlarından biri artık kullanılamıyor. Sayfayı yeniden açıp dener misin?',
};
const saveError = 'Profil kaydedilemedi. Tekrar dener misin?';

export default function Profile({ token, onClose, onChildSaved }: {
  token: string; onClose: () => void; onChildSaved: (child: ChildSummary) => void;
}) {
  const [profile, setProfile] = useState<FamilyProfile>();
  const [interests, setInterests] = useState<Interest[]>([]);
  const [childId, setChildId] = useState<number>();
  const [loadingError, setLoadingError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async (url: string) => {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
      });
      if (!response.ok) throw new Error('Profile load failed');
      return response.json();
    };
    Promise.all([load('/api/profile'), load('/api/interests')])
      .then(([data, options]) => {
        setProfile(data);
        setInterests(options);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadingError(true);
      });
    return () => controller.abort();
  }, [token, attempt]);

  async function save(person: Parent | Child, changes: Changes) {
    const isChild = 'id' in person;
    setSaving(true);
    try {
      const response = await fetch(isChild ? `/api/profile/children/${person.id}` : '/api/profile', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 400) return saveErrors[data.error] ?? 'Profil bilgilerini kontrol edip tekrar dener misin?';
        if (response.status === 401) return 'Oturumun sona erdi. Yeniden giriş yap.';
        return saveError;
      }
      if (isChild) {
        onChildSaved(data);
        setProfile((current) => current && ({
          ...current, children: current.children.map((child) => child.id === person.id ? { ...child, ...changes } : child),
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
            <SelectField name="disability" label="Engel durumu" value={person.disability}
              options={[
                { value: null, label: 'Yok' },
                ...DISABILITIES.map((value) => ({ value, label: value })),
                ...(person.disability && !DISABILITIES.includes(person.disability) ? [{ value: person.disability, label: person.disability }] : []),
              ]} />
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

function NameField({ name, label, value }: { name: string; label: string; value: string | null }) {
  return (
    <label className="duo-field">
      <span>{label}</span>
      <input className="duo-input" name={name} defaultValue={value ?? ''} maxLength={50} required={value !== null} />
    </label>
  );
}

function SelectField({ name, label, value, options }: {
  name: string; label: string; value: string | null; options: readonly { value: string | null; label: string }[];
}) {
  return (
    <label className="duo-field">
      <span>{label}</span>
      <select className="duo-input" name={name} defaultValue={value ?? ''}>
        {options.map((option) => <option key={option.value ?? ''} value={option.value ?? ''}>{option.label}</option>)}
      </select>
    </label>
  );
}
