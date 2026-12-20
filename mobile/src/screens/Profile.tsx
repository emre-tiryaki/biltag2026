import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { jsonBody, type Request } from '../api';
import { DISABILITIES, DISABILITY_DETAILS, GENDERS, okName, ROLES, SCHOOLS } from '../shared';
import { Button } from '../ui/Button';
import { Choice, Choices, IconLabel } from '../ui/Choice';
import { Card, Field, Input, Notice, Section } from '../ui/Form';
import { AppHeader, HeaderAction, Screen, useBackHandler } from '../ui/Screen';
import { Status, Txt } from '../ui/Text';
import { PasswordChange } from './AccountAccess';
import { DateField, IconChips, NameField, SelectField, type Interest, type Option } from './profile/fields';
import { MaterialsForm, PartnerCard, PartnerForm, saveError, saveErrors, type Partner } from './profile/family';

export type ChildSummary = {
  id: number;
  name: string | null;
  age: number;
  assessmentCompleted: boolean;
  developmentGoals: string[];
  // finished activities of this child per domain, most first; latest few with the parent's feedback
  learned?: { domain: string; count: number; recent: { title: string; feedback: 'kolay' | 'uygun' | 'zor' }[] }[];
};

type Parent = { email: string; firstName: string | null; lastName: string | null; birthDate: string | null; role: string | null; interests: number[] };
type Child = {
  id: number; name: string | null; gender: string | null; birthDate: string; school: string | null;
  disability: string | null; disabilityDetail: string | null; interests: number[];
};
type FamilyProfile = { parent: Parent; partner: Partner | null; children: Child[]; materials: string[] };
type Changes = Record<string, string | null | number[]>;

export default function Profile({ request, onClose, onChildSaved, onPasswordChanged }: {
  request: Request; onClose: () => void; onChildSaved: (child: ChildSummary) => void; onPasswordChanged: () => void;
}) {
  const [profile, setProfile] = useState<FamilyProfile>();
  const [interests, setInterests] = useState<Interest[]>([]);
  const [materials, setMaterials] = useState<Interest[]>([]);
  const [childId, setChildId] = useState<number>();
  const [loadingError, setLoadingError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  useBackHandler(saving ? () => {} : onClose);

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
      const response = await request(isChild ? `/api/profile/children/${person.id}` : '/api/profile', jsonBody('PATCH', changes));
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
          } as Child),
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
    <Screen header={<AppHeader actions={<HeaderAction icon="🏠" label="Ana sayfaya dön" disabled={saving} onPress={onClose} />} />}>
      <Txt variant="title" style={styles.title}>👤 Profil</Txt>
      {!profile && !loadingError && <Card><Status>Profil yükleniyor…</Status></Card>}
      {loadingError && (
        <Card style={styles.gap}>
          <Notice tone="wrong">Profili açamadık. Tekrar dener misin?</Notice>
          <Button title="Tekrar dene" variant="ghost" onPress={() => { setLoadingError(false); setAttempt((value) => value + 1); }} />
        </Card>
      )}
      {profile && person && (
        <>
          <Txt variant="label" style={styles.legend}>Düzenlenecek profil</Txt>
          <Choices>
            <Choice selected={childId === undefined} disabled={saving} onPress={() => setChildId(undefined)}>
              <IconLabel icon="👤" label="Benim profilim" selected={childId === undefined} />
            </Choice>
            {profile.children.map((child, index) => (
              <Choice key={child.id} selected={childId === child.id} disabled={saving} onPress={() => setChildId(child.id)}>
                <IconLabel icon="🧒" label={child.name ?? `Çocuk ${index + 1}`} selected={childId === child.id} />
              </Choice>
            ))}
          </Choices>
          <View style={styles.spacer} />
          <ProfileForm key={childId ?? 'parent'} person={person} interests={interests} saving={saving}
            onSave={(changes) => save(person, changes)} />
          {childId === undefined && (
            <>
              <MaterialsForm selected={profile.materials} options={materials} request={request}
                onSaved={(saved) => setProfile((current) => current && ({ ...current, materials: saved }))} />
              {profile.partner
                ? <PartnerCard partner={profile.partner} request={request}
                    onEmailChanged={(email) => setProfile((current) => current?.partner
                      ? { ...current, partner: { ...current.partner, email } } : current)} />
                : <PartnerForm request={request} role={profile.parent.role} interests={interests}
                    onAdded={(partner) => setProfile((current) => current && ({ ...current, partner }))} />}
              <PasswordChange request={request} onPasswordChanged={onPasswordChanged} />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const withUnset = (value: string | null, options: readonly Option[]): readonly Option[] =>
  value === null ? [{ value: null, label: 'Belirtilmemiş' }, ...options] : options;

// Text values as the form holds them; the web form sends trimmed text, empty meaning null.
type Draft = Record<string, string>;
const draftOf = (person: Parent | Child): Draft => Object.fromEntries(
  Object.entries(person).filter(([key]) => key !== 'interests' && key !== 'id' && key !== 'email').map(([key, value]) => [key, String(value ?? '')]),
);

function ProfileForm({ person, interests, saving, onSave }: {
  person: Parent | Child; interests: Interest[]; saving: boolean;
  onSave: (changes: Changes) => Promise<string | undefined>;
}) {
  const [draft, setDraft] = useState(() => draftOf(person));
  const [selected, setSelected] = useState(person.interests);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'unchanged' | 'saved'>('idle');
  const isChild = 'id' in person;
  const set = (patch: Draft) => {
    setDraft((current) => ({ ...current, ...patch }));
    setError('');
    setStatus('idle');
  };

  async function submit() {
    setError('');
    setStatus('idle');
    const { interests: currentInterests, ...fields } = person;
    const details = isChild && draft.disability ? DISABILITY_DETAILS[draft.disability] : undefined;
    const changes: Changes = {};
    for (const [field, current] of Object.entries(fields)) {
      if (!(field in draft)) continue;
      // like the web form: the detail is only sent while its choices are shown
      if (field === 'disabilityDetail' && !details) continue;
      const next = draft[field].trim() || null;
      if (next === current) continue;
      if (['firstName', 'lastName', 'name'].includes(field) && (!next || !okName(next))) {
        setError('Ad ve soyad alanlarını kontrol eder misin?');
        return;
      }
      if (field === 'birthDate' && !next) continue;
      changes[field] = next;
    }
    if (selected.length !== currentInterests.length || selected.some((id) => !currentInterests.includes(id))) {
      changes.interests = selected;
    }
    if (Object.keys(changes).length === 0) return setStatus('unchanged');
    const message = await onSave(changes);
    if (message) setError(message);
    else setStatus('saved');
  }

  const editable = !saving;
  return (
    <Section title={isChild ? 'Çocuk bilgileri' : 'Kişisel bilgiler'}>
      {isChild ? (
        <>
          <NameField label="Ad" value={draft.name} onChange={(name) => set({ name })} editable={editable} />
          <SelectField label="Cinsiyet" value={draft.gender || null} disabled={saving}
            options={withUnset(person.gender, GENDERS)} onChange={(gender) => set({ gender: gender ?? '' })} />
        </>
      ) : (
        <>
          <Field label="E-posta"><Input value={person.email} editable={false} accessibilityLabel="E-posta" /></Field>
          <NameField label="Ad" value={draft.firstName} onChange={(firstName) => set({ firstName })} editable={editable} />
          <NameField label="Soyad" value={draft.lastName} onChange={(lastName) => set({ lastName })} editable={editable} />
          <SelectField label="Ebeveyn rolü" value={draft.role || null} disabled={saving}
            options={withUnset(person.role, ROLES)} onChange={(role) => set({ role: role ?? '' })} />
        </>
      )}
      <DateField label="Doğum tarihi" value={draft.birthDate} parent={!isChild} disabled={saving} onChange={(birthDate) => set({ birthDate })} />
      {isChild && <ChildExtras person={person} draft={draft} set={set} disabled={saving} />}
      <IconChips label="İlgi alanları" options={interests} disabled={saving} isSelected={({ id }) => selected.includes(id)}
        onToggle={({ id }) => { setSelected((list) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id]); setStatus('idle'); }} />
      {error !== '' && <Notice tone="wrong">{error}</Notice>}
      {status !== 'idle' && <Notice tone={status === 'saved' ? 'correct' : 'neutral'}>
        {status === 'saved' ? 'Değişiklikler kaydedildi.' : 'Kaydedilecek değişiklik yok.'}
      </Notice>}
      <Button title={saving ? 'Kaydediliyor…' : 'Kaydet'} disabled={saving} onPress={submit} />
    </Section>
  );
}

// School and disability; the detail choices follow the selected disability, a new one starts without a detail.
function ChildExtras({ person, draft, set, disabled }: { person: Child; draft: Draft; set: (patch: Draft) => void; disabled: boolean }) {
  const details = draft.disability ? DISABILITY_DETAILS[draft.disability] : undefined;
  const disabilityOptions: Option[] = [
    { value: null, label: 'Yok' },
    ...DISABILITIES.map((value) => ({ value, label: value })),
    ...(person.disability && !DISABILITIES.includes(person.disability) ? [{ value: person.disability, label: person.disability }] : []),
  ];
  return (
    <>
      <SelectField label="Okul" value={draft.school || null} options={SCHOOLS} disabled={disabled} onChange={(school) => set({ school: school ?? '' })} />
      <SelectField label="Engel durumu" value={draft.disability || null} options={disabilityOptions} disabled={disabled}
        onChange={(disability) => set({
          disability: disability ?? '',
          disabilityDetail: disability === person.disability ? person.disabilityDetail ?? '' : '',
        })} />
      {details && (
        <SelectField label="Engel detayı" value={draft.disabilityDetail || null} disabled={disabled}
          options={[{ value: null, label: 'Emin değilim' }, ...details.map((value) => ({ value, label: value }))]}
          onChange={(detail) => set({ disabilityDetail: detail ?? '' })} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 20 },
  gap: { gap: 12 },
  legend: { marginBottom: 8 },
  spacer: { height: 16 },
});
