import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

type Interest = { id: number; name: string; icon: string };
// undefined = not answered yet; null = "gitmiyor" / "yok"
type Child = { name: string; gender?: 'kiz' | 'erkek'; birthDate: string; school?: 'anaokulu' | 'ilkokul' | null; disability?: string | null; interests: number[] };
type Step = { title: string; body: ReactNode; valid: boolean };

const SCHOOLS = [
  { value: null, label: '🏠 Gitmiyor' },
  { value: 'anaokulu', label: '🧸 Anaokulu' },
  { value: 'ilkokul', label: '🎒 İlkokul' },
] as const;
const GENDERS = [
  { value: 'kiz', label: '👧 Kız' },
  { value: 'erkek', label: '👦 Erkek' },
] as const;
// keep in sync with DISABILITIES in backend/src/app.js
const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MAX_CHILDREN = 10;
const errorText: Record<number, string> = {
  400: 'Bilgilerden biri eksik ya da hatalı. Geri dönüp kontrol eder misin?',
  409: 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene?',
};

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const today = new Date().toLocaleDateString('sv'); // local YYYY-MM-DD, not UTC

export default function Register({ onToken, onClose }: { onToken: (t: string) => void; onClose: () => void }) {
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [allMaterials, setAllMaterials] = useState<Interest[]>([]);
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [interests, setInterests] = useState<number[]>([]);
  const [childCount, setChildCount] = useState('');
  const [children, setChildren] = useState<Child[]>([]);
  const [materials, setMaterials] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject()));
    Promise.all([load('/api/interests'), load('/api/materials')])
      .then(([interests, materials]) => {
        setAllInterests(interests);
        setAllMaterials(materials);
      })
      .catch(() => setError('Seçenekler yüklenemedi. Sayfayı yenilemeyi dene.'));
  }, []);

  function pickChildCount(value: string) {
    setChildCount(value);
    const n = Number(value);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_CHILDREN)
      setChildren((cs) => Array.from({ length: n }, (_, i) => cs[i] ?? { name: '', birthDate: '', interests: [] }));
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

  const steps: Step[] = [
    {
      title: 'Adın ve soyadın ne?',
      valid: firstName.trim() !== '' && lastName.trim() !== '',
      body: (
        <>
          <input className="duo-input" aria-label="Ad" placeholder="Adın" autoFocus autoComplete="given-name" maxLength={50}
            value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <input className="duo-input ma-gap" aria-label="Soyad" placeholder="Soyadın" autoComplete="family-name" maxLength={50}
            value={lastName} onChange={(e) => setLastName(e.target.value)} />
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
    ...children.flatMap((c, i): Step[] => {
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
  ];

  const current = steps[Math.min(step, steps.length - 1)];
  const isLast = step >= steps.length - 1;

  async function next(e: FormEvent) {
    e.preventDefault();
    if (!current.valid || busy) return;
    if (!isLast) return setStep(step + 1);
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email, password, firstName, lastName, interests, materials,
          children: children.map((c) => ({ ...c, school: c.school ?? null, disability: c.disability ?? null })),
        }),
      });
      const data = await res.json();
      if (!res.ok) return setError(errorText[res.status] ?? 'Bir şeyler ters gitti. Birazdan tekrar dener misin?');
      onToken(data.token);
    } catch {
      setError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ma-quiz" onSubmit={next}>
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Kapat" onClick={onClose}>✕</button>
        <div className="duo-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step}>
          <div className="duo-progress__fill" style={{ width: `${(step / steps.length) * 100}%` }} />
        </div>
      </div>

      <main className="ma-quiz__body" key={step}>
        <h1 className="duo-title">{current.title}</h1>
        {current.body}
        {error && <p className="duo-error ma-gap" role="alert">{error}</p>}
      </main>

      <footer className="duo-footer">
        <div className="duo-footer__inner">
          <button type="button" className="duo-btn duo-btn--ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Geri
          </button>
          <button type="submit" className="duo-btn duo-btn--primary" disabled={!current.valid || busy}>
            {isLast ? 'Hesap oluştur' : 'Devam'}
          </button>
        </div>
      </footer>
    </form>
  );
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function Calendar({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const now = new Date();
  const start = value ? new Date(`${value}T00:00`) : now;
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const atMax = year === now.getFullYear() && month === now.getMonth();
  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const years = Array.from({ length: 19 }, (_, k) => now.getFullYear() - k);

  return (
    <div className="ma-cal duo-card">
      <div className="ma-cal__head">
        <button type="button" className="duo-btn duo-btn--ghost ma-cal__nav" aria-label="Önceki ay" onClick={() => shift(-1)}>‹</button>
        <div className="ma-cal__title">
          <select className="ma-cal__select" aria-label="Ay" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, k) => (
              <option key={m} value={k} disabled={year === now.getFullYear() && k > now.getMonth()}>{m}</option>
            ))}
          </select>
          <select className="ma-cal__select" aria-label="Yıl" value={year}
            onChange={(e) => { const y = Number(e.target.value); setYear(y); if (y === now.getFullYear()) setMonth((m) => Math.min(m, now.getMonth())); }}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button type="button" className="duo-btn duo-btn--ghost ma-cal__nav" aria-label="Sonraki ay" disabled={atMax} onClick={() => shift(1)}>›</button>
      </div>
      <div className="ma-cal__grid">
        {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => <span key={d} className="ma-cal__dow">{d}</span>)}
        {Array.from({ length: offset }, (_, k) => <span key={`x${k}`} />)}
        {Array.from({ length: days }, (_, k) => {
          const date = iso(year, month, k + 1);
          const selected = date === value;
          return (
            <button key={date} type="button" className={`ma-cal__day${selected ? ' ma-cal__day--selected' : ''}${date === today ? ' ma-cal__day--today' : ''}`}
              aria-pressed={selected} aria-label={`${k + 1} ${MONTHS[month]} ${year}`} disabled={date > today} onClick={() => onChange(date)}>
              {k + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`duo-choice${selected ? ' duo-choice--selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}

// score 0-5: length 8+, length 12+, mixed case, digit, symbol
function passwordStrength(pw: string) {
  const score = [pw.length >= 8, pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  if (score <= 1) return { score, label: 'Zayıf', color: 'var(--duo-red)' };
  if (score <= 3) return { score, label: 'Fena değil', color: 'var(--duo-orange)' };
  return { score, label: 'Güçlü!', color: 'var(--duo-green)' };
}
