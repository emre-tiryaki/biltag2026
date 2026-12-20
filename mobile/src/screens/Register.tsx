import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { apiRequest, jsonBody } from '../api';
import { todayIso } from '../dates';
import Calendar from '../quiz/Calendar';
import QuizShell from '../quiz/QuizShell';
import { useQuiz, type QuizStep } from '../quiz/useQuiz';
import { badName, childDateError, DISABILITIES, DISABILITY_DETAILS, GENDERS, MAX_PARENT_AGE, okName, parentDateError, ROLES, SCHOOLS } from '../shared';
import { useTheme } from '../theme';
import { Choice, Choices, IconLabel } from '../ui/Choice';
import { Input, Progress } from '../ui/Form';
import { ErrorText, Txt } from '../ui/Text';
import ConsentFields, { documentsChanged, useConsent } from './Consent';
import { assessmentSteps, type AssessmentDraft } from './DevelopmentAssessment';

type Interest = { id: number; name: string; icon: string };
// undefined = not answered yet; null = "gitmiyor" / "yok"
type Child = { name: string; gender?: 'kiz' | 'erkek'; birthDate: string; school?: 'anaokulu' | 'ilkokul' | null; disability?: string | null; disabilityDetail?: string | null; interests: number[]; assessment?: AssessmentDraft };

const MAX_CHILDREN = 10;
const errorText: Record<number, string> = {
  400: 'Bilgilerden biri eksik ya da hatalı. Geri dönüp kontrol eder misin?',
  409: 'Bu e-posta (ya da eşinin e-postası) zaten kayıtlı. Başka bir adres dener misin?',
  429: 'Çok fazla kayıt denemesi yaptın. Bir dakika bekleyip tekrar dene.',
};
const nameError = 'İsimde sadece harf kullanabilirsin.';

const errorLine = (message?: string) => message ? <ErrorText>{message}</ErrorText> : null;
const hint = (text: string) => <Txt variant="muted" style={styles.hint}>{text}</Txt>;
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export default function Register({ onSignedIn, onClose }: { onSignedIn: (email: string) => void; onClose: () => void }) {
  const { colors } = useTheme();
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [allMaterials, setAllMaterials] = useState<Interest[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<'anne' | 'baba'>();
  const [interests, setInterests] = useState<number[]>([]);
  const [childCount, setChildCount] = useState('');
  const [children, setChildren] = useState<Child[]>([]);
  const [materials, setMaterials] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const consent = useConsent();
  // undefined = not answered yet
  const [family, setFamily] = useState<boolean>();
  const [birthDate, setBirthDate] = useState('');
  const [partner, setPartnerState] = useState({ firstName: '', lastName: '', birthDate: '', interests: [] as number[], email: '' });
  const setPartner = (patch: Partial<typeof partner>) => setPartnerState((p) => ({ ...p, ...patch }));
  const today = todayIso();

  function pickChildCount(value: string) {
    const digits = value.replace(/\D/g, '');
    setChildCount(digits);
    const n = Number(digits);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_CHILDREN)
      setChildren((cs) => Array.from({ length: n }, (_, i) => cs[i] ?? { name: '', birthDate: '', interests: [] }));
  }
  const countValid = children.length > 0 && Number(childCount) === children.length;
  const setChild = (i: number, patch: Partial<Child>) =>
    setChildren((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const iconChoices = (options: Interest[], isSelected: (it: Interest) => boolean, onToggle: (it: Interest) => void) => (
    <Choices>
      {options.map((it) => (
        <Choice key={it.id} selected={isSelected(it)} onPress={() => onToggle(it)} accessibilityLabel={it.name}>
          <IconLabel icon={it.icon} label={it.name} selected={isSelected(it)} />
        </Choice>
      ))}
    </Choices>
  );
  const interestChoices = (selected: number[], onToggle: (id: number) => void) =>
    iconChoices(allInterests, (it) => selected.includes(it.id), (it) => onToggle(it.id));

  const strength = passwordStrength(password, colors);
  const mismatch = confirm !== '' && password !== confirm;
  // the second parent always has the other role (see backend)
  const [partnerNoun, partnerOf, partnerAcc] = role === 'baba' ? ['Anne', 'Annenin', 'Anneyi'] : ['Baba', 'Babanın', 'Babayı'];
  const partnerWho = partner.firstName.trim() || partnerNoun;
  const parentDates = family ? [birthDate, partner.birthDate] : [birthDate];
  const sameEmail = partner.email !== '' && partner.email.trim().toLowerCase() === email.trim().toLowerCase();

  const steps: QuizStep[] = [
    {
      title: 'Seni tanıyalım',
      valid: okName(firstName) && okName(lastName) && role !== undefined,
      body: (
        <>
          <Input accessibilityLabel="Ad" placeholder="Adın" autoFocus autoComplete="given-name" maxLength={50}
            value={firstName} onChangeText={setFirstName} />
          <Input accessibilityLabel="Soyad" placeholder="Soyadın" autoComplete="family-name" maxLength={50}
            value={lastName} onChangeText={setLastName} />
          {(badName(firstName) || badName(lastName)) && errorLine(nameError)}
          <Choices>
            {ROLES.map((r) => <Choice key={r.value} selected={role === r.value} onPress={() => setRole(r.value)}>{r.label}</Choice>)}
          </Choices>
        </>
      ),
    },
    {
      title: 'Ne zaman doğdun?',
      valid: birthDate !== '' && !parentDateError(birthDate, today),
      body: (
        <>
          <Calendar value={birthDate} onChange={setBirthDate} years={MAX_PARENT_AGE + 2} />
          {birthDate !== '' && errorLine(parentDateError(birthDate, today))}
        </>
      ),
    },
    {
      title: 'Nelerden hoşlanırsın?',
      valid: interests.length > 0,
      body: interestChoices(interests, (id) => setInterests((l) => toggle(l, id))),
    },
    {
      title: 'Aile hesabı açmak ister misin?',
      valid: family !== undefined,
      body: (
        <>
          {hint(`${partnerNoun} kendi hesabına giriş yapıp onay verdikten sonra çocukların bilgilerini görebilir.`)}
          <Choices>
            <Choice selected={family === false} onPress={() => setFamily(false)}>👤 Sadece ben</Choice>
            <Choice selected={family === true} onPress={() => setFamily(true)}>👨‍👩‍👧 Aile hesabı</Choice>
          </Choices>
        </>
      ),
    },
    ...(family
      ? [
          {
            title: `${partnerAcc} tanıyalım: adı ne?`,
            valid: okName(partner.firstName) && okName(partner.lastName),
            body: (
              <>
                <Input accessibilityLabel={`${partnerOf} adı`} placeholder="Adı" autoFocus maxLength={50}
                  value={partner.firstName} onChangeText={(v) => setPartner({ firstName: v })} />
                <Input accessibilityLabel={`${partnerOf} soyadı`} placeholder="Soyadı" maxLength={50}
                  value={partner.lastName} onChangeText={(v) => setPartner({ lastName: v })} />
                {(badName(partner.firstName) || badName(partner.lastName)) && errorLine(nameError)}
              </>
            ),
          },
          {
            title: `${partnerWho} ne zaman doğdu?`,
            valid: partner.birthDate !== '' && !parentDateError(partner.birthDate, today),
            body: (
              <>
                <Calendar value={partner.birthDate} onChange={(d) => setPartner({ birthDate: d })} years={MAX_PARENT_AGE + 2} />
                {partner.birthDate !== '' && errorLine(parentDateError(partner.birthDate, today))}
              </>
            ),
          },
          {
            title: `${partnerWho} nelerden hoşlanır?`,
            valid: partner.interests.length > 0,
            body: interestChoices(partner.interests, (id) => setPartner({ interests: toggle(partner.interests, id) })),
          },
        ]
      : []),
    {
      title: family ? 'Kaç çocuğunuz var?' : 'Kaç çocuğun var?',
      valid: countValid,
      body: (
        <>
          <Input error={!!childCount && !countValid} keyboardType="number-pad" accessibilityLabel="Çocuk sayısı" placeholder="Örn. 2"
            autoFocus maxLength={2} value={childCount} onChangeText={pickChildCount} />
          {childCount !== '' && !countValid && errorLine(`1 ile ${MAX_CHILDREN} arasında bir sayı yazar mısın?`)}
        </>
      ),
    },
    ...children.flatMap((c, i): QuizStep[] => {
      const label = `${children.length > 1 ? `${i + 1}. ç` : 'Ç'}ocuğ${family ? 'unuzu' : 'unu'}`;
      const who = c.name.trim();
      return [
        {
          title: `${label} tanıyalım: adı ne?`,
          valid: okName(c.name) && c.gender !== undefined,
          body: (
            <>
              <Input accessibilityLabel="Çocuğun adı" placeholder="Adı" autoFocus maxLength={50}
                value={c.name} onChangeText={(name) => setChild(i, { name })} />
              {badName(c.name) && errorLine(nameError)}
              <Choices>
                {GENDERS.map((g) => (
                  <Choice key={g.value} selected={c.gender === g.value} onPress={() => setChild(i, { gender: g.value })}>{g.label}</Choice>
                ))}
              </Choices>
            </>
          ),
        },
        {
          title: `${who} ne zaman doğdu?`,
          valid: c.birthDate !== '' && !childDateError(c.birthDate, parentDates, today),
          body: (
            <>
              <Calendar value={c.birthDate} onChange={(birthDate) => {
                if (birthDate !== c.birthDate) setChild(i, { birthDate });
              }} />
              {c.birthDate !== '' && errorLine(childDateError(c.birthDate, parentDates, today))}
            </>
          ),
        },
        {
          title: `${who} nelerden hoşlanır?`,
          valid: c.interests.length > 0,
          body: interestChoices(c.interests, (id) => setChild(i, { interests: toggle(c.interests, id) })),
        },
        {
          title: `${who} okula gidiyor mu?`,
          valid: c.school !== undefined,
          body: (
            <Choices>
              {SCHOOLS.map((s) => (
                <Choice key={s.label} selected={c.school === s.value} onPress={() => setChild(i, { school: s.value })}>{s.label}</Choice>
              ))}
            </Choices>
          ),
        },
        {
          title: `${who} için bir engel durumu var mı?`,
          valid: c.disability !== undefined,
          body: (
            <Choices>
              {[null, ...DISABILITIES].map((d) => (
                <Choice key={d ?? 'yok'} selected={c.disability === d}
                  onPress={() => setChild(i, { disability: d, ...(d !== c.disability && { disabilityDetail: undefined }) })}>
                  {d ?? 'Yok'}
                </Choice>
              ))}
            </Choices>
          ),
        },
        ...(c.disability && DISABILITY_DETAILS[c.disability]
          ? [{
              title: `${who} için hangisi daha yakın?`,
              valid: c.disabilityDetail !== undefined,
              body: (
                <>
                  {hint('Etkinlik önerilerini buna göre seçeceğiz.')}
                  <Choices>
                    {[...DISABILITY_DETAILS[c.disability], null].map((d) => (
                      <Choice key={d ?? 'emin-degilim'} selected={c.disabilityDetail === d} onPress={() => setChild(i, { disabilityDetail: d })}>
                        {d ?? 'Emin değilim'}
                      </Choice>
                    ))}
                  </Choices>
                </>
              ),
            }]
          : []),
        ...assessmentSteps(
          who,
          c.assessment ?? { answers: [], goals: [] },
          (assessment) => setChild(i, { assessment }),
          { family },
        ),
      ];
    }),
    {
      title: 'Evde hangi materyaller var?',
      valid: true,
      body: (
        <>
          {hint('Hiçbiri yoksa boş bırakabilirsin.')}
          {iconChoices(allMaterials, (m) => materials.includes(m.name), (m) => setMaterials((l) => toggle(l, m.name)))}
        </>
      ),
    },
    {
      title: 'Hesap bilgilerin',
      valid: email !== '' && password.length >= 8 && password === confirm,
      body: (
        <>
          <Input keyboardType="email-address" autoCapitalize="none" accessibilityLabel="E-posta" placeholder="E-posta" autoFocus
            autoComplete="email" textContentType="emailAddress" value={email} onChangeText={setEmail} />
          <Input secureTextEntry accessibilityLabel="Şifre" placeholder="Şifre (en az 8 karakter)" maxLength={72}
            autoComplete="new-password" textContentType="newPassword" value={password} onChangeText={setPassword} />
          {password !== '' && (
            <View style={styles.strength} accessibilityLiveRegion="polite">
              <Progress value={strength.score} total={5} label="Şifre gücü" color={strength.color} />
              <Txt weight={800} style={{ color: strength.color }}>{strength.label}</Txt>
            </View>
          )}
          <Input error={mismatch} secureTextEntry accessibilityLabel="Şifreyi doğrula" placeholder="Şifreyi doğrula"
            autoComplete="new-password" textContentType="newPassword" value={confirm} onChangeText={setConfirm} />
          {mismatch && errorLine('Şifreler eşleşmiyor.')}
        </>
      ),
    },
    ...(family
      ? [{
          title: `${partnerOf} e-postası`,
          valid: partner.email !== '' && !sameEmail,
          body: (
            <>
              {hint(`${partnerNoun} davet bağlantısından e-postasını doğrular ve şifresini belirler.`)}
              <Input error={sameEmail} keyboardType="email-address" autoCapitalize="none" accessibilityLabel={`${partnerOf} e-postası`}
                placeholder={`${partnerOf} e-postası`} autoFocus autoComplete="off" value={partner.email}
                onChangeText={(v) => setPartner({ email: v })} />
              {sameEmail && errorLine(`${partnerNoun} için farklı bir e-posta yazar mısın?`)}
            </>
          ),
        }]
      : []),
    {
      title: 'Kayıt onayı',
      valid: !!consent.payload,
      body: <ConsentFields form={consent} />,
    },
  ];

  async function finish() {
    if (!consent.payload) return 'Hesap oluşturmadan önce onayları tamamla.';
    const res = await apiRequest('/api/register', jsonBody('POST', {
      email: email.trim(), password, firstName, lastName, role, birthDate, interests, materials,
      ...consent.payload,
      ...(family && { partner: { email: partner.email.trim(), firstName: partner.firstName,
        lastName: partner.lastName, birthDate: partner.birthDate, interests: partner.interests } }),
      children: children.map(({ assessment, ...c }) => ({
        ...c, school: c.school ?? null, disability: c.disability ?? null, disabilityDetail: c.disabilityDetail ?? null,
        developmentAnswers: assessment?.answers,
        developmentGoals: assessment?.goals ?? [],
      })),
    }));
    if (res.status === 412) {
      consent.reload();
      return documentsChanged;
    }
    if (!res.ok) return errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?';
    const data = await res.json();
    onSignedIn(data.email);
  }

  const quiz = useQuiz(steps, finish);
  const showError = quiz.setError;

  useEffect(() => {
    const load = (url: string) => apiRequest(url).then((r) => (r.ok ? r.json() : Promise.reject()));
    Promise.all([load('/api/interests'), load('/api/materials')])
      .then(([interests, materials]) => {
        setAllInterests(interests);
        setAllMaterials(materials);
      })
      .catch(() => showError('Seçenekler yüklenemedi. Uygulamayı yeniden açmayı dene.'));
  }, [showError]);

  return <QuizShell quiz={quiz} onClose={onClose} finishLabel="Hesap oluştur" />;
}

// score 0-5: length 8+, length 12+, mixed case, digit, symbol
function passwordStrength(pw: string, colors: ReturnType<typeof useTheme>['colors']) {
  const score = [pw.length >= 8, pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  if (score <= 1) return { score, label: 'Zayıf', color: colors.red };
  if (score <= 3) return { score, label: 'Fena değil', color: colors.orange };
  return { score, label: 'Güçlü!', color: colors.green };
}

const styles = StyleSheet.create({
  hint: { marginBottom: 16 },
  strength: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
});
