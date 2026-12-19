import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

type Interest = { id: number; name: string };
// undefined = not answered yet; null = "gitmiyor" / "yok"
type Child = { birthDate: string; school?: 'anaokulu' | 'ilkokul' | null; disability?: string | null; interests: number[] };
type Step = { title: string; body: ReactNode; valid: boolean };

const MATERIALS = [
  'Boya kalemleri', 'Oyun hamuru', 'Lego / bloklar', 'Yapboz', 'Kitaplar', 'Müzik aleti',
  'Top', 'Makas ve yapıştırıcı', 'Renkli kağıt', 'Tablet',
];
const SCHOOLS = [
  { value: null, label: '🏠 Gitmiyor' },
  { value: 'anaokulu', label: '🧸 Anaokulu' },
  { value: 'ilkokul', label: '🎒 İlkokul' },
] as const;
const errorText: Record<number, string> = {
  400: 'Bilgilerden biri eksik ya da hatalı. Geri dönüp kontrol eder misin?',
  409: 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene?',
};

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const today = new Date().toISOString().slice(0, 10);

export default function Register({ onToken, onClose }: { onToken: (t: string) => void; onClose: () => void }) {
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [interests, setInterests] = useState<number[]>([]);
  const [childCount, setChildCount] = useState<number>();
  const [children, setChildren] = useState<Child[]>([]);
  const [materials, setMaterials] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/interests')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setAllInterests)
      .catch(() => setError('İlgi alanları yüklenemedi. Sayfayı yenilemeyi dene.'));
  }, []);

  function pickChildCount(n: number) {
    setChildCount(n);
    setChildren((cs) => Array.from({ length: n }, (_, i) => cs[i] ?? { birthDate: '', interests: [] }));
  }
  const setChild = (i: number, patch: Partial<Child>) =>
    setChildren((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const interestChoices = (selected: number[], onToggle: (id: number) => void) => (
    <div className="ma-choices">
      {allInterests.map((it) => (
        <Choice key={it.id} selected={selected.includes(it.id)} onClick={() => onToggle(it.id)}>
          {it.name}
        </Choice>
      ))}
    </div>
  );

  const strength = passwordStrength(password);
  const mismatch = confirm !== '' && password !== confirm;

  const steps: Step[] = [
    {
      title: 'Adın ne?',
      valid: firstName.trim() !== '',
      body: (
        <input className="duo-input" aria-label="Ad" placeholder="Adın" autoFocus autoComplete="given-name" maxLength={50}
          value={firstName} onChange={(e) => setFirstName(e.target.value)} />
      ),
    },
    {
      title: `Memnun olduk ${firstName.trim()}! Soyadın ne?`,
      valid: lastName.trim() !== '',
      body: (
        <input className="duo-input" aria-label="Soyad" placeholder="Soyadın" autoFocus autoComplete="family-name" maxLength={50}
          value={lastName} onChange={(e) => setLastName(e.target.value)} />
      ),
    },
    {
      title: 'Nelerden hoşlanırsın?',
      valid: interests.length > 0,
      body: interestChoices(interests, (id) => setInterests((l) => toggle(l, id))),
    },
    {
      title: 'Kaç çocuğun var?',
      valid: childCount !== undefined,
      body: (
        <div className="ma-choices">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <Choice key={n} selected={childCount === n} onClick={() => pickChildCount(n)}>
              {n === 0 ? 'Henüz yok' : n}
            </Choice>
          ))}
        </div>
      ),
    },
    ...children.flatMap((c, i): Step[] => {
      const who = children.length > 1 ? `${i + 1}. çocuğun` : 'Çocuğun';
      return [
        {
          title: `${who} doğum tarihi ne?`,
          valid: c.birthDate !== '' && c.birthDate <= today,
          body: (
            <input className="duo-input" type="date" aria-label="Doğum tarihi" max={today} autoFocus
              value={c.birthDate} onChange={(e) => setChild(i, { birthDate: e.target.value })} />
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
          title: `${who} bir engel durumu var mı?`,
          valid: c.disability === null || !!c.disability?.trim(),
          body: (
            <>
              <div className="ma-choices">
                <Choice selected={c.disability === null} onClick={() => setChild(i, { disability: null })}>Yok</Choice>
                <Choice selected={typeof c.disability === 'string'} onClick={() => setChild(i, { disability: c.disability ?? '' })}>
                  Var
                </Choice>
              </div>
              {typeof c.disability === 'string' && (
                <input className="duo-input ma-gap" aria-label="Engel durumu" placeholder="Kısaca yazar mısın? (ör. işitme)" autoFocus
                  maxLength={200} value={c.disability} onChange={(e) => setChild(i, { disability: e.target.value })} />
              )}
            </>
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
          <div className="ma-choices">
            {MATERIALS.map((m) => (
              <Choice key={m} selected={materials.includes(m)} onClick={() => setMaterials((l) => toggle(l, m))}>
                {m}
              </Choice>
            ))}
          </div>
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
