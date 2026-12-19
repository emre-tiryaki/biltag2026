import { useEffect, useState } from 'react';
import Calendar, { today } from './quiz/Calendar';
import Choice from './quiz/Choice';
import QuizShell from './quiz/QuizShell';
import { useQuiz, type QuizStep } from './quiz/useQuiz';

type Interest = { id: number; name: string; icon: string };
// undefined = not answered yet; null = "gitmiyor" / "yok"
type Child = { name: string; gender?: 'kiz' | 'erkek'; birthDate: string; school?: 'anaokulu' | 'ilkokul' | null; disability?: string | null; interests: number[]; developmentGoals: string[] };

const SCHOOLS = [
  { value: null, label: '🏠 Gitmiyor' },
  { value: 'anaokulu', label: '🧸 Anaokulu' },
  { value: 'ilkokul', label: '🎒 İlkokul' },
] as const;
const ROLES = [
  { value: 'anne', label: '👩 Anne' },
  { value: 'baba', label: '👨 Baba' },
] as const;
const GENDERS = [
  { value: 'kiz', label: '👧 Kız' },
  { value: 'erkek', label: '👦 Erkek' },
] as const;
// keep in sync with DISABILITIES in backend/src/app.js
const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];
// keep in sync with DEVELOPMENT_GOALS in backend/src/app.js
const DEVELOPMENT_GOALS = [
  { id: 1, name: 'Bilişsel Gelişim', icon: '🧠' },
  { id: 2, name: 'Dil Gelişimi', icon: '💬' },
  { id: 3, name: 'İnce Motor Gelişimi', icon: '✂️' },
  { id: 4, name: 'Kaba Motor Gelişimi', icon: '⚽' },
  { id: 5, name: 'Sosyal ve Duygusal Gelişim', icon: '🤝' },
  { id: 6, name: 'Öz Bakım Becerileri', icon: '🪥' },
];
const MAX_CHILDREN = 10;
const errorText: Record<number, string> = {
  400: 'Bilgilerden biri eksik ya da hatalı. Geri dönüp kontrol eder misin?',
  409: 'Bu e-posta (ya da eşinin e-postası) zaten kayıtlı. Başka bir adres dener misin?',
};

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export default function Register({ onToken, onClose }: { onToken: (t: string) => void; onClose: () => void }) {
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [allMaterials, setAllMaterials] = useState<Interest[]>([]);
  const [step, setStep] = useState(0);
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
  // undefined = not answered yet
  const [family, setFamily] = useState<boolean>();
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPassword, setPartnerPassword] = useState('');
  const [partnerConfirm, setPartnerConfirm] = useState('');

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
      setChildren((cs) => Array.from({ length: n }, (_, i) => cs[i] ?? { name: '', birthDate: '', interests: [], developmentGoals: [] }));
  }
  const countValid = children.length > 0 && Number(childCount) === children.length;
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
  const partnerMismatch = partnerConfirm !== '' && partnerPassword !== partnerConfirm;
  const partnerLabel = role === 'baba' ? 'Annenin' : 'Babanın';
  const sameEmail = partnerEmail !== '' && partnerEmail.trim().toLowerCase() === email.trim().toLowerCase();

  const steps: QuizStep[] = [
    {
      title: 'Seni tanıyalım',
      valid: firstName.trim() !== '' && lastName.trim() !== '' && role !== undefined,
      body: (
        <>
          <input className="duo-input" aria-label="Ad" placeholder="Adın" autoFocus autoComplete="given-name" maxLength={50}
            value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <input className="duo-input ma-gap" aria-label="Soyad" placeholder="Soyadın" autoComplete="family-name" maxLength={50}
            value={lastName} onChange={(e) => setLastName(e.target.value)} />
          <div className="ma-choices ma-gap" role="group" aria-label="Anne mi, baba mı?">
            {ROLES.map((r) => (
              <Choice key={r.value} selected={role === r.value} onClick={() => setRole(r.value)}>{r.label}</Choice>
            ))}
          </div>
        </>
      ),
    },
    {
      title: 'Nelerden hoşlanırsın?',
      valid: interests.length > 0,
      body: interestChoices(interests, (id) => setInterests((l) => toggle(l, id))),
    },
    {
      title: 'Kaç çocuğun var?',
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
    ...children.flatMap((c, i): QuizStep[] => {
      const label = children.length > 1 ? `${i + 1}. çocuğunu` : 'Çocuğunu';
      const who = c.name.trim();
      return [
        {
          title: `${label} tanıyalım: adı ne?`,
          valid: who !== '' && c.gender !== undefined,
          body: (
            <>
              <input className="duo-input" aria-label="Çocuğun adı" placeholder="Adı" autoFocus maxLength={50}
                value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} />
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
          valid: c.birthDate !== '' && c.birthDate <= today,
          body: <Calendar value={c.birthDate} onChange={(birthDate) => setChild(i, { birthDate })} />,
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
                <Choice key={d ?? 'yok'} selected={c.disability === d} onClick={() => setChild(i, { disability: d })}>
                  {d ?? 'Yok'}
                </Choice>
              ))}
            </div>
          ),
        },
        {
          title: `${who} için gelişim hedeflerin neler?`,
          valid: true,
          body: iconChoices(DEVELOPMENT_GOALS, (goal) => c.developmentGoals.includes(goal.name),
            (goal) => setChild(i, { developmentGoals: toggle(c.developmentGoals, goal.name) })),
        },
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
      title: 'Son adım: hesabını oluştur',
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
    {
      title: 'Aile hesabı açmak ister misin?',
      valid: family === false || (family === true && partnerEmail !== '' && !sameEmail && partnerPassword.length >= 8 && partnerPassword === partnerConfirm),
      body: (
        <>
          <p className="duo-muted ma-hint">{partnerLabel.slice(0, -2)} kendi e-postasıyla giriş yapar, aynı çocukları ve verileri görür.</p>
          <div className="ma-choices" role="group" aria-label="Hesap türü">
            <Choice selected={family === false} onClick={() => setFamily(false)}>👤 Sadece ben</Choice>
            <Choice selected={family === true} onClick={() => setFamily(true)}>👨‍👩‍👧 Aile hesabı</Choice>
          </div>
          {family && (
            <>
              <input className={`duo-input ma-gap${sameEmail ? ' duo-input--error' : ''}`} type="email" aria-label={`${partnerLabel} e-postası`}
                placeholder={`${partnerLabel} e-postası`} required autoComplete="off" aria-invalid={sameEmail}
                value={partnerEmail} onChange={(e) => setPartnerEmail(e.target.value)} />
              {sameEmail && <span className="duo-error">{partnerLabel.slice(0, -2)} için farklı bir e-posta yazar mısın?</span>}
              <input className="duo-input ma-gap" type="password" aria-label={`${partnerLabel} şifresi`} placeholder={`${partnerLabel} şifresi (en az 8 karakter)`}
                required minLength={8} maxLength={72} autoComplete="new-password"
                value={partnerPassword} onChange={(e) => setPartnerPassword(e.target.value)} />
              <input className={`duo-input ma-gap${partnerMismatch ? ' duo-input--error' : ''}`} type="password"
                aria-label={`${partnerLabel} şifresini doğrula`} placeholder={`${partnerLabel} şifresini doğrula`} required autoComplete="new-password"
                aria-invalid={partnerMismatch} value={partnerConfirm} onChange={(e) => setPartnerConfirm(e.target.value)} />
              {partnerMismatch && <span className="duo-error">Şifreler eşleşmiyor.</span>}
            </>
          )}
        </>
      ),
    },
  ];

  async function finish() {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email, password, firstName, lastName, role, interests, materials,
        ...(family && { partner: { email: partnerEmail, password: partnerPassword } }),
        children: children.map((c) => ({ ...c, school: c.school ?? null, disability: c.disability ?? null })),
      }),
    });
    const data = await res.json();
    if (!res.ok) return errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?';
    onToken(data.token);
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
