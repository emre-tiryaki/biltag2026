import { useEffect, useState } from 'react';
import { apiRequest } from './api';
import ConsentFields, { documentsChanged, useConsent } from './Consent';
import Calendar, { today } from './quiz/Calendar';
import Choice from './quiz/Choice';
import DurationWheel from './quiz/DurationWheel';
import QuizShell from './quiz/QuizShell';
import { useQuiz, type QuizStep } from './quiz/useQuiz';
import { badName, childDateError, MAX_PARENT_AGE, okName, parentDateError } from './validation';
import { assessmentSteps, type AssessmentDraft } from './DevelopmentAssessment';
import { DISABILITIES, DISABILITY_DETAILS, GENDERS, ROLES, SCHOOLS } from './profileOptions';

type Interest = { id: number; name: string; icon: string };
// undefined = not answered yet; null = "gitmiyor" / "yok"
type Child = { name: string; gender?: 'kiz' | 'erkek'; birthDate: string; school?: 'anaokulu' | 'ilkokul' | null; disability?: string | null; disabilityDetail?: string | null; interests: number[]; assessment?: AssessmentDraft };

const MAX_CHILDREN = 10;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const errorText: Record<number, string> = {
  400: 'Bilgilerden biri eksik ya da hatalı. Geri dönüp kontrol eder misin?',
  409: 'Bu e-posta (ya da eşinin e-postası) zaten kayıtlı. Başka bir adres dener misin?',
  429: 'Çok fazla kayıt denemesi yaptın. Bir dakika bekleyip tekrar dene.',
};

const errorLine = (message?: string) => message && <span className="duo-error">{message}</span>;
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export default function Register({ onSignedIn, onClose }: { onSignedIn: (email: string) => void; onClose: () => void }) {
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [allMaterials, setAllMaterials] = useState<Interest[]>([]);
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<'anne' | 'baba'>();
  const [interests, setInterests] = useState<number[]>([]);
  const [childCount, setChildCount] = useState('');
  const [children, setChildren] = useState<Child[]>([]);
  const [timeHours, setTimeHours] = useState('');
  const [timeMinutes, setTimeMinutes] = useState('');
  const [materials, setMaterials] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const consent = useConsent();
  // undefined = not answered yet
  const [family, setFamily] = useState<boolean>();
  const [birthDate, setBirthDate] = useState('');
  const [partner, setPartnerState] = useState({ firstName: '', lastName: '', birthDate: '', interests: [] as number[], email: '', password: '', confirm: '' });
  const setPartner = (patch: Partial<typeof partner>) => setPartnerState((p) => ({ ...p, ...patch }));

  useEffect(() => {
    const load = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject()));
    Promise.all([load('/api/interests'), load('/api/materials')])
      .then(([interests, materials]) => {
        setAllInterests(interests);
        setAllMaterials(materials);
      })
      .catch(() => quiz.setError('Seçenekler yüklenemedi. Sayfayı yenilemeyi dene.'));
  }, []);

  function pickChildCount(value: string) {
    setChildCount(value);
    const n = Number(value);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_CHILDREN)
      setChildren((cs) => Array.from({ length: n }, (_, i) => cs[i] ?? { name: '', birthDate: '', interests: [] }));
  }
  const countValid = children.length > 0 && Number(childCount) === children.length;
  const fullDay = timeHours === String(HOURS_PER_DAY);
  const selectedMinutes = fullDay ? '0' : timeMinutes;
  const dailyMinutes = timeHours !== '' && selectedMinutes !== ''
    ? Number(timeHours) * MINUTES_PER_HOUR + Number(selectedMinutes)
    : undefined;
  const setChild = (i: number, patch: Partial<Child>) =>
    setChildren((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const iconChoices = (options: Interest[], isSelected: (it: Interest) => boolean, onToggle: (it: Interest) => void) => (
    <div className="ma-choices">
      {options.map((it) => (
        <Choice key={it.id} selected={isSelected(it)} onClick={() => onToggle(it)}>
          <span className="ma-interest">
            <span className="ma-interest__icon" aria-hidden="true">{it.icon}</span>
            {it.name}
          </span>
        </Choice>
      ))}
    </div>
  );
  const interestChoices = (selected: number[], onToggle: (id: number) => void) =>
    iconChoices(allInterests, (it) => selected.includes(it.id), (it) => onToggle(it.id));

  const strength = passwordStrength(password);
  const mismatch = confirm !== '' && password !== confirm;
  const partnerMismatch = partner.confirm !== '' && partner.password !== partner.confirm;
  // the second parent always has the other role (see backend)
  const [partnerNoun, partnerOf, partnerAcc] = role === 'baba' ? ['Anne', 'Annenin', 'Anneyi'] : ['Baba', 'Babanın', 'Babayı'];
  const partnerWho = partner.firstName.trim() || partnerNoun;
  const parentDates = family ? [birthDate, partner.birthDate] : [birthDate];
  // family account: questions are asked to both parents ("siz")
  const sameEmail = partner.email !== '' && partner.email.trim().toLowerCase() === email.trim().toLowerCase();

  const steps: QuizStep[] = [
    {
      title: 'Seni tanıyalım',
      valid: okName(firstName) && okName(lastName) && role !== undefined,
      body: (
        <>
          <input className="duo-input" aria-label="Ad" placeholder="Adın" autoFocus autoComplete="given-name" maxLength={50}
            value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <input className="duo-input ma-gap" aria-label="Soyad" placeholder="Soyadın" autoComplete="family-name" maxLength={50}
            value={lastName} onChange={(e) => setLastName(e.target.value)} />
          {(badName(firstName) || badName(lastName)) && <span className="duo-error">İsimde sadece harf kullanabilirsin.</span>}
          <div className="ma-choices ma-gap" role="group" aria-label="Anne mi, baba mı?">
            {ROLES.map((r) => (
              <Choice key={r.value} selected={role === r.value} onClick={() => setRole(r.value)}>{r.label}</Choice>
            ))}
          </div>
        </>
      ),
    },
    {
      title: 'Ne zaman doğdun?',
      valid: birthDate !== '' && !parentDateError(birthDate, today),
      body: (
        <>
          <Calendar value={birthDate} onChange={setBirthDate} years={MAX_PARENT_AGE + 2} />
          {birthDate && errorLine(parentDateError(birthDate, today))}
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
          <p className="duo-muted ma-hint">{partnerNoun} kendi hesabına giriş yapıp onay verdikten sonra çocukların bilgilerini görebilir.</p>
          <div className="ma-choices" role="group" aria-label="Hesap türü">
            <Choice selected={family === false} onClick={() => setFamily(false)}>👤 Sadece ben</Choice>
            <Choice selected={family === true} onClick={() => setFamily(true)}>👨‍👩‍👧 Aile hesabı</Choice>
          </div>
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
                <input className="duo-input" aria-label={`${partnerOf} adı`} placeholder="Adı" autoFocus maxLength={50}
                  value={partner.firstName} onChange={(e) => setPartner({ firstName: e.target.value })} />
                <input className="duo-input ma-gap" aria-label={`${partnerOf} soyadı`} placeholder="Soyadı" maxLength={50}
                  value={partner.lastName} onChange={(e) => setPartner({ lastName: e.target.value })} />
                {(badName(partner.firstName) || badName(partner.lastName)) && <span className="duo-error">İsimde sadece harf kullanabilirsin.</span>}
              </>
            ),
          },
          {
            title: `${partnerWho} ne zaman doğdu?`,
            valid: partner.birthDate !== '' && !parentDateError(partner.birthDate, today),
            body: (
              <>
                <Calendar value={partner.birthDate} onChange={(d) => setPartner({ birthDate: d })} years={MAX_PARENT_AGE + 2} />
                {partner.birthDate && errorLine(parentDateError(partner.birthDate, today))}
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
          <input className={`duo-input${childCount && !countValid ? ' duo-input--error' : ''}`} type="number" inputMode="numeric"
            aria-label="Çocuk sayısı" placeholder="Örn. 2" min={1} max={MAX_CHILDREN} step={1} autoFocus
            aria-invalid={!!childCount && !countValid} value={childCount}
            onKeyDown={(e) => ['-', '+', '.', ',', 'e', 'E'].includes(e.key) && e.preventDefault()}
            onChange={(e) => pickChildCount(e.target.value)} />
          {childCount && !countValid && <span className="duo-error">1 ile {MAX_CHILDREN} arasında bir sayı yazar mısın?</span>}
        </>
      ),
    },
    {
      title: children.length === 1
        ? 'Çocuğunuza günde toplam ne kadar vakit ayırabilirsiniz?'
        : `Çocuklara günde toplam ne kadar vakit ${family ? 'ayırabilirsiniz' : 'ayırabilirsin'}?`,
      valid: dailyMinutes !== undefined,
      body: (
        <div className="ma-duration">
          <DurationWheel label="Saat" max={HOURS_PER_DAY} value={timeHours} onChange={setTimeHours} autoFocus />
          <DurationWheel label="Dakika" max={MINUTES_PER_HOUR - 1} value={selectedMinutes}
            onChange={setTimeMinutes} disabled={fullDay} />
        </div>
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
              <input className="duo-input" aria-label="Çocuğun adı" placeholder="Adı" autoFocus maxLength={50}
                value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} />
              {badName(c.name) && <span className="duo-error">İsimde sadece harf kullanabilirsin.</span>}
              <div className="ma-choices ma-gap" role="group" aria-label="Cinsiyet">
                {GENDERS.map((g) => (
                  <Choice key={g.value} selected={c.gender === g.value} onClick={() => setChild(i, { gender: g.value })}>
                    {g.label}
                  </Choice>
                ))}
              </div>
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
              {c.birthDate && errorLine(childDateError(c.birthDate, parentDates, today))}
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
            <div className="ma-choices">
              {SCHOOLS.map((s) => (
                <Choice key={s.label} selected={c.school === s.value} onClick={() => setChild(i, { school: s.value })}>
                  {s.label}
                </Choice>
              ))}
            </div>
          ),
        },
        {
          title: `${who} için bir engel durumu var mı?`,
          valid: c.disability !== undefined,
          body: (
            <div className="ma-choices">
              {[null, ...DISABILITIES].map((d) => (
                <Choice key={d ?? 'yok'} selected={c.disability === d}
                  onClick={() => setChild(i, { disability: d, ...(d !== c.disability && { disabilityDetail: undefined }) })}>
                  {d ?? 'Yok'}
                </Choice>
              ))}
            </div>
          ),
        },
        ...(c.disability && DISABILITY_DETAILS[c.disability]
          ? [{
              title: `${who} için hangisi daha yakın?`,
              valid: c.disabilityDetail !== undefined,
              body: (
                <>
                  <p className="duo-muted ma-hint">Etkinlik önerilerini buna göre seçeceğiz.</p>
                  <div className="ma-choices">
                    {[...DISABILITY_DETAILS[c.disability], null].map((d) => (
                      <Choice key={d ?? 'emin-degilim'} selected={c.disabilityDetail === d} onClick={() => setChild(i, { disabilityDetail: d })}>
                        {d ?? 'Emin değilim'}
                      </Choice>
                    ))}
                  </div>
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
          <p className="duo-muted ma-hint">Hiçbiri yoksa boş bırakabilirsin.</p>
          {iconChoices(allMaterials, (m) => materials.includes(m.name), (m) => setMaterials((l) => toggle(l, m.name)))}
        </>
      ),
    },
    {
      title: 'Hesap bilgilerin',
      valid: email !== '' && password.length >= 8 && password === confirm,
      body: (
        <>
          <input className="duo-input ma-gap" type="email" aria-label="E-posta" placeholder="E-posta" required autoFocus
            autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="duo-input ma-gap" type="password" aria-label="Şifre" placeholder="Şifre (en az 8 karakter)" required
            minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {password && (
            <div className="ma-strength" aria-live="polite">
              <div className="duo-progress">
                <div className="duo-progress__fill" style={{ width: `${(strength.score / 5) * 100}%`, background: strength.color }} />
              </div>
              <span style={{ color: strength.color }}>{strength.label}</span>
            </div>
          )}
          <input className={`duo-input ma-gap${mismatch ? ' duo-input--error' : ''}`} type="password" aria-label="Şifreyi doğrula"
            placeholder="Şifreyi doğrula" required autoComplete="new-password" aria-invalid={mismatch}
            value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {mismatch && <span className="duo-error">Şifreler eşleşmiyor.</span>}
        </>
      ),
    },
    ...(family
      ? [{
          title: `${partnerOf} hesap bilgileri`,
          valid: partner.email !== '' && !sameEmail && partner.password.length >= 8 && partner.password === partner.confirm,
          body: (
            <>
              <p className="duo-muted ma-hint">{partnerNoun} şifresini kendisi belirler, giriş yaptıktan sonra kendi onayını verir.</p>
              <input className={`duo-input ma-gap${sameEmail ? ' duo-input--error' : ''}`} type="email" aria-label={`${partnerOf} e-postası`}
                placeholder={`${partnerOf} e-postası`} required autoFocus autoComplete="off" aria-invalid={sameEmail}
                value={partner.email} onChange={(e) => setPartner({ email: e.target.value })} />
              {sameEmail && <span className="duo-error">{partnerNoun} için farklı bir e-posta yazar mısın?</span>}
              <input className="duo-input ma-gap" type="password" aria-label={`${partnerOf} şifresi`} placeholder={`${partnerOf} şifresi (en az 8 karakter)`}
                required minLength={8} maxLength={72} autoComplete="new-password"
                value={partner.password} onChange={(e) => setPartner({ password: e.target.value })} />
              <input className={`duo-input ma-gap${partnerMismatch ? ' duo-input--error' : ''}`} type="password"
                aria-label={`${partnerOf} şifresini doğrula`} placeholder={`${partnerOf} şifresini doğrula`} required autoComplete="new-password"
                aria-invalid={partnerMismatch} value={partner.confirm} onChange={(e) => setPartner({ confirm: e.target.value })} />
              {partnerMismatch && <span className="duo-error">Şifreler eşleşmiyor.</span>}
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
    const res = await apiRequest('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email, password, firstName, lastName, role, birthDate, interests, materials, dailyMinutes,
        ...consent.payload,
        ...(family && { partner: { email: partner.email, password: partner.password, firstName: partner.firstName,
          lastName: partner.lastName, birthDate: partner.birthDate, interests: partner.interests } }),
        children: children.map(({ assessment, ...c }) => ({
          ...c, school: c.school ?? null, disability: c.disability ?? null, disabilityDetail: c.disabilityDetail ?? null,
          developmentAnswers: assessment?.answers,
          developmentGoals: assessment?.goals ?? [],
        })),
      }),
    });
    if (res.status === 412) {
      consent.reload();
      return documentsChanged;
    }
    if (!res.ok) return errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?';
    const data = await res.json();
    onSignedIn(data.email);
  }

  const quiz = useQuiz(steps, finish);
  return <QuizShell quiz={quiz} onClose={onClose} finishLabel="Hesap oluştur" />;
}

// score 0-5: length 8+, length 12+, mixed case, digit, symbol
function passwordStrength(pw: string) {
  const score = [pw.length >= 8, pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  if (score <= 1) return { score, label: 'Zayıf', color: 'var(--duo-red)' };
  if (score <= 3) return { score, label: 'Fena değil', color: 'var(--duo-orange)' };
  return { score, label: 'Güçlü!', color: 'var(--duo-green)' };
}
