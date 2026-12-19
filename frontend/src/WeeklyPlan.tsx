import { useEffect, useState } from 'react';
import { DEVELOPMENT_GOALS } from './DevelopmentAssessment';
import Choice from './quiz/Choice';
import QuizShell from './quiz/QuizShell';
import { useQuiz, type QuizStep } from './quiz/useQuiz';

type Feedback = 'kolay' | 'uygun' | 'zor';
type Activity = { id: number; title: string; instructions: string; materials: string[]; adaptationNote: string | null };
type PlanDay = { date: string; domain: string; difficulty: number; reason: string; feedback: Feedback | null; activity: Activity | null };
type Plan = { id: number; startDate: string; days: PlanDay[] };
type CheckIn = { energy?: string; preference?: string; challenge?: string };

// keep values in sync with CHECK_IN in backend/src/modules/plans/schemas.js
const CHECK_IN_QUESTIONS: { key: keyof CheckIn; title: (name: string) => string; options: { value: string; label: string; icon: string }[] }[] = [
  {
    key: 'energy',
    title: (name) => `${name} bu aralar nasıl?`,
    options: [
      { value: 'sakin', label: 'Sakin', icon: '😌' },
      { value: 'dengeli', label: 'Dengeli', icon: '🙂' },
      { value: 'hareketli', label: 'Çok hareketli', icon: '🤸' },
    ],
  },
  {
    key: 'preference',
    title: (name) => `${name} en çok hangi etkinlikleri seviyor?`,
    options: [
      { value: 'hareketli', label: 'Hareketli oyunlar', icon: '⚽' },
      { value: 'masa başı', label: 'Masa başı', icon: '🧩' },
      { value: 'sohbet ve hikâye', label: 'Sohbet ve hikâye', icon: '📚' },
      { value: 'karışık', label: 'Hepsinden biraz', icon: '🎲' },
    ],
  },
  {
    key: 'challenge',
    title: () => 'Bu hafta nasıl ilerleyelim?',
    options: [
      { value: 'kolay', label: 'Kolay başlayalım', icon: '🐢' },
      { value: 'dengeli', label: 'Dengeli', icon: '⚖️' },
      { value: 'zorlayıcı', label: 'Biraz zorlayalım', icon: '🚀' },
    ],
  },
];

const FEEDBACK_OPTIONS: { value: Feedback; label: string; icon: string }[] = [
  { value: 'kolay', label: 'Kolay geldi', icon: '😎' },
  { value: 'uygun', label: 'Tam kararında', icon: '👍' },
  { value: 'zor', label: 'Zor geldi', icon: '😅' },
];

// zigzag offsets of the day nodes, like a winding path
const PATH_OFFSETS = [0, 56, 84, 56, 0, -56, -84];
const iconOf = (domain: string) => DEVELOPMENT_GOALS.find((goal) => goal.name === domain)?.icon ?? '⭐';
const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('tr-TR', { weekday: 'long' });
const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
// shortcut: browser-local date; backend's "today" decides, a mismatch near midnight shows its error
const todayIso = () => new Date().toLocaleDateString('sv-SE');

export default function WeeklyPlan({ token, childId, name, onClose }: {
  token: string; childId: number; name: string; onClose: () => void;
}) {
  const [plan, setPlan] = useState<Plan | null>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [openDate, setOpenDate] = useState<string>();
  const headers = { Authorization: `Bearer ${token}` };
  const url = `/api/children/${childId}/weekly-plan`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { headers, signal: controller.signal })
      .then((response) => {
        if (response.status === 404) return null;
        return response.ok ? response.json() : Promise.reject();
      })
      .then(setPlan)
      .catch(() => {
        if (!controller.signal.aborted) setError('Planı getiremedik. Bağlantını kontrol edip tekrar dener misin?');
      });
    return () => controller.abort();
  }, [url, token, attempt]);

  if (error && plan === undefined) return (
    <main className="ma-main">
      <p className="duo-error" role="alert">{error}</p>
      <button className="duo-btn duo-btn--ghost duo-btn--block" onClick={() => { setError(''); setAttempt((n) => n + 1); }}>
        Tekrar dene
      </button>
      <button className="duo-link" onClick={onClose}>Geri dön</button>
    </main>
  );
  if (plan === undefined) return <main className="ma-main"><p className="duo-muted" role="status">Plan yükleniyor…</p></main>;
  if (plan === null) return <CheckInQuiz name={name} onClose={onClose} create={async (checkIn) => {
    const response = await fetch(url, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ checkIn }),
    });
    if (!response.ok) return response.status === 422
      ? `${name} için uygun etkinlik bulamadık. Etkinliklerimiz şimdilik 3–6 yaş için; evdeki malzemeleri de kontrol edebilirsin.`
      : 'Plan hazırlanamadı. Birazdan tekrar dener misin?';
    setPlan(await response.json());
  }} />;

  const replaceDay = (day: PlanDay) => setPlan({ ...plan, days: plan.days.map((d) => d.date === day.date ? day : d) });
  const openDay = plan.days.find((day) => day.date === openDate);
  if (openDay?.activity) return <DayDetail day={openDay} onBack={() => setOpenDate(undefined)} rate={async (feedback) => {
    const response = await fetch(`${url}/days/${openDay.date}/feedback`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ feedback }),
    });
    if (!response.ok) return false;
    replaceDay(await response.json());
    setOpenDate(undefined);
    return true;
  }} />;

  const today = todayIso();
  const done = plan.days.filter((day) => day.feedback).length;

  async function start(day: PlanDay) {
    setError('');
    if (day.activity) return setOpenDate(day.date);
    const response = await fetch(`${url}/days/${day.date}/activity`, { method: 'POST', headers }).catch(() => undefined);
    if (!response?.ok) return setError('Bu günün etkinliği açılamadı. Tekrar dener misin?');
    replaceDay(await response.json());
    setOpenDate(day.date);
  }

  return (
    <div className="ma-plan">
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Kapat" onClick={onClose}>✕</button>
        <div className="duo-progress" role="progressbar" aria-label="Haftalık plan ilerlemesi"
          aria-valuemin={0} aria-valuemax={plan.days.length} aria-valuenow={done}>
          <div className="duo-progress__fill" style={{ width: `${(done / plan.days.length) * 100}%` }} />
        </div>
        <span className="duo-chip duo-chip--streak" aria-label={`${done} gün tamamlandı`}>🔥 {done}</span>
      </div>

      <main className="ma-plan__body">
        <section className="ma-plan__banner">
          <h1>{name} için haftalık plan</h1>
          <p>{shortDate(plan.days[0].date)} – {shortDate(plan.days.at(-1)!.date)}</p>
        </section>
        {error && <p className="duo-error" role="alert">{error}</p>}

        <ol className="ma-path">
          {plan.days.map((day, i) => {
            const locked = day.date > today;
            const isToday = day.date === today;
            const state = day.feedback ? 'done' : locked ? 'locked' : 'open';
            return (
              <li key={day.date} className="ma-path__step" style={{ transform: `translateX(${PATH_OFFSETS[i % PATH_OFFSETS.length]}px)` }}>
                {isToday && !day.feedback && <span className="ma-path__bubble">Başla!</span>}
                <button type="button" className={`ma-path__node ma-path__node--${state}`} disabled={locked}
                  aria-label={`${weekday(day.date)}, ${day.domain}${locked ? ', kilitli' : day.feedback ? ', tamamlandı' : ''}`}
                  onClick={() => start(day)}>
                  <span aria-hidden="true">{state === 'done' ? '✓' : locked ? '🔒' : iconOf(day.domain)}</span>
                </button>
                <span className={`ma-path__label${isToday ? ' ma-path__label--today' : ''}`}>
                  {isToday ? 'Bugün' : weekday(day.date)}
                  <small>{day.domain}</small>
                </span>
              </li>
            );
          })}
        </ol>
      </main>
    </div>
  );
}

function CheckInQuiz({ name, onClose, create }: {
  name: string; onClose: () => void; create: (checkIn: CheckIn) => Promise<string | void>;
}) {
  const [checkIn, setCheckIn] = useState<CheckIn>({});
  const steps: QuizStep[] = CHECK_IN_QUESTIONS.map(({ key, title, options }, index) => ({
    title: title(name),
    valid: !!checkIn[key],
    progress: { value: index + 1, total: CHECK_IN_QUESTIONS.length, label: 'Ön test ilerlemesi' },
    body: (
      <>
        {index === 0 && (
          <p className="duo-muted ma-hint">Planı {name} için en uygun hâle getirmek üzere 3 kısa soru soracağız.</p>
        )}
        <div className="ma-choices" role="group" aria-label="Cevap seçenekleri">
          {options.map((option) => (
            <Choice key={option.value} selected={checkIn[key] === option.value}
              onClick={() => setCheckIn({ ...checkIn, [key]: option.value })}>
              <span className="ma-interest">
                <span className="ma-interest__icon" aria-hidden="true">{option.icon}</span>
                {option.label}
              </span>
            </Choice>
          ))}
        </div>
      </>
    ),
  }));
  const quiz = useQuiz(steps, () => create(checkIn));
  return <QuizShell quiz={quiz} onClose={onClose} finishLabel={quiz.busy ? 'Plan hazırlanıyor…' : 'Planımı oluştur'} />;
}

function DayDetail({ day, onBack, rate }: { day: PlanDay; onBack: () => void; rate: (feedback: Feedback) => Promise<boolean> }) {
  const [feedback, setFeedback] = useState(day.feedback);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activity = day.activity!;

  async function save() {
    if (!feedback) return;
    setBusy(true);
    setError('');
    const ok = await rate(feedback).catch(() => false);
    setBusy(false);
    if (!ok) setError('Geri bildirimin kaydedilemedi. Tekrar dener misin?');
  }

  return (
    <div className="ma-quiz">
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Plana dön" onClick={onBack}>✕</button>
        <span className="ma-day__chip">{iconOf(day.domain)} {day.domain}</span>
      </div>
      <main className="ma-quiz__body ma-day">
        <p className="ma-section-label">{weekday(day.date)} · {shortDate(day.date)}</p>
        <h1 className="duo-title">{activity.title}</h1>
        <p className="duo-card ma-day__reason">💡 {day.reason}</p>
        <section className="duo-card ma-day__card">
          <h2 className="ma-section-label">Nasıl yapılır?</h2>
          <p>{activity.instructions}</p>
          {activity.materials.length > 0 && (
            <>
              <h2 className="ma-section-label">Malzemeler</h2>
              <ul className="ma-goal-list">{activity.materials.map((m) => <li key={m}>{m}</li>)}</ul>
            </>
          )}
          {activity.adaptationNote && <p className="ma-day__note">🤝 {activity.adaptationNote}</p>}
        </section>
        <h2 className="ma-section-label">Etkinlik nasıl geçti?</h2>
        <div className="ma-choices" role="group" aria-label="Geri bildirim">
          {FEEDBACK_OPTIONS.map((option) => (
            <Choice key={option.value} selected={feedback === option.value} onClick={() => setFeedback(option.value)}>
              <span className="ma-interest">
                <span className="ma-interest__icon" aria-hidden="true">{option.icon}</span>
                {option.label}
              </span>
            </Choice>
          ))}
        </div>
        {error && <p className="duo-error ma-gap" role="alert">{error}</p>}
      </main>
      <footer className="duo-footer">
        <div className="duo-footer__inner">
          <button type="button" className="duo-btn duo-btn--ghost" onClick={onBack}>Plana dön</button>
          <button type="button" className="duo-btn duo-btn--primary" disabled={!feedback || busy} onClick={save}>
            {busy ? 'Kaydediliyor…' : 'Tamamla'}
          </button>
        </div>
      </footer>
    </div>
  );
}
