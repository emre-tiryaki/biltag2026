import { useEffect, useState } from 'react';
import type { apiRequest } from './api';
import { DEVELOPMENT_GOALS } from './DevelopmentAssessment';
import Choice from './quiz/Choice';
import QuizShell from './quiz/QuizShell';
import ActivityScene from './scenes/ActivityScene';
import { useQuiz, type QuizStep } from './quiz/useQuiz';
import { WorksheetView } from './worksheets/WorksheetSheet';
import { loadWorksheets, requestWorksheet, storeWorksheets, withSaved, type Worksheet } from './worksheets/worksheets';

type Feedback = 'kolay' | 'uygun' | 'zor';
type ActivityStep = { text: string; scene: string };
type Activity = { id: number; title: string; instructions: string; steps: ActivityStep[]; materials: string[]; adaptationNote: string | null;
  // the family has a printer and this activity comes with a worksheet
  worksheet: boolean;
};
type PlanDay = {
  date: string; domain: string; difficulty: number; reason: string; feedback: Feedback | null; activity: Activity | null;
  earlier: { id: number; title: string; feedback: Feedback }[];
};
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
// branches drawn per day node; more finished activities only fill it up to here
const MAX_BRANCHES = 8;
const finishedCount = (day: PlanDay) => day.earlier.length + (day.feedback ? 1 : 0);
const iconOf = (domain: string) => DEVELOPMENT_GOALS.find((goal) => goal.name === domain)?.icon ?? '⭐';
const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('tr-TR', { weekday: 'long' });
const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
// shortcut: browser-local date; backend's "today" decides, a mismatch near midnight shows its error
const todayIso = () => new Date().toLocaleDateString('sv-SE');

export default function WeeklyPlan({ request, childId, name, onClose }: {
  request: typeof apiRequest; childId: number; name: string; onClose: () => void;
}) {
  const [plan, setPlan] = useState<Plan | null>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [openDate, setOpenDate] = useState<string>();
  const url = `/api/children/${childId}/weekly-plan`;

  useEffect(() => {
    const controller = new AbortController();
    request(url, { signal: controller.signal })
      .then((response) => {
        if (response.status === 404) return null;
        return response.ok ? response.json() : Promise.reject();
      })
      .then(setPlan)
      .catch(() => {
        if (!controller.signal.aborted) setError('Planı getiremedik. Bağlantını kontrol edip tekrar dener misin?');
      });
    return () => controller.abort();
  }, [url, request, attempt]);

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
    const response = await request(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkIn }),
    });
    if (!response.ok) return response.status === 422
      ? `${name} için uygun etkinlik bulamadık. Evdeki malzemeleri kontrol edip tekrar dener misin?`
      : 'Plan hazırlanamadı. Birazdan tekrar dener misin?';
    setPlan(await response.json());
  }} />;

  const replaceDay = (day: PlanDay) => setPlan({ ...plan, days: plan.days.map((d) => d.date === day.date ? day : d) });
  const openDay = plan.days.find((day) => day.date === openDate);
  if (openDay?.activity) return <DayDetail day={openDay} onBack={() => setOpenDate(undefined)} rate={async (feedback) => {
    const response = await request(`${url}/days/${openDay.date}/feedback`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feedback }),
    });
    if (!response.ok) return false;
    const rated: PlanDay = await response.json();
    const days = plan.days.map((d) => d.date === rated.date ? rated : d);
    // every day done: the backend starts the next plan, after a new check-in
    setPlan(days.every((d) => finishedCount(d) > 0) ? null : { ...plan, days });
    setOpenDate(undefined);
    return true;
  }} makeWorksheet={async () => {
    const activityId = openDay.activity!.id;
    const sheet = await requestWorksheet(request, childId, activityId, openDay.difficulty);
    if (typeof sheet === 'string') return sheet;
    const entry = { id: `${Date.now()}-${Math.random()}`, childId, activityId, difficulty: openDay.difficulty, sheet, createdAt: new Date().toISOString() };
    return { sheet, saved: storeWorksheets(withSaved(loadWorksheets(), entry)) };
  }} plain={async () => {
    const response = await request(`${url}/days/${openDay.date}/plain-activity`, { method: 'POST' }).catch(() => undefined);
    if (response?.status === 422) return 'Bu alanda kağıtsız bir etkinlik bulamadık.';
    if (!response?.ok) return 'Başka bir etkinlik açılamadı. Tekrar dener misin?';
    replaceDay(await response.json());
  }} />;

  const today = todayIso();
  const done = plan.days.filter((day) => day.feedback).length;

  async function start(day: PlanDay) {
    setError('');
    if (day.activity) return setOpenDate(day.date);
    const response = await request(`${url}/days/${day.date}/activity`, { method: 'POST' }).catch(() => undefined);
    if (!response?.ok) return setError('Bu günün etkinliği açılamadı. Tekrar dener misin?');
    replaceDay(await response.json());
    setOpenDate(day.date);
  }

  async function more(day: PlanDay) {
    setError('');
    const response = await request(`${url}/days/${day.date}/next-activity`, { method: 'POST' }).catch(() => undefined);
    if (response?.status === 422) return setError(`Bu alanda bugünlük yeni etkinlik kalmadı. Harika iş çıkardınız! 🌳`);
    if (!response?.ok) return setError('Yeni etkinlik açılamadı. Tekrar dener misin?');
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
      </div>

      <main className="ma-plan__body">
        <section className="ma-plan__banner">
          <h1>{name} için haftalık plan</h1>
          <p>{shortDate(plan.days[0].date)} – {shortDate(plan.days.at(-1)!.date)}</p>
        </section>
        {error && <p className="duo-error" role="alert">{error}</p>}

        <ol className="ma-path">
          {plan.days.map((day, i) => {
            // a future day opens once the day before it is finished (keep in sync with openDay in the backend)
            const locked = day.date > today && !day.activity && i > 0 && finishedCount(plan.days[i - 1]) === 0;
            const isToday = day.date === today;
            const state = day.feedback ? 'done' : locked ? 'locked' : 'open';
            const finished = finishedCount(day);
            return (
              <li key={day.date} className="ma-path__step" style={{ transform: `translateX(${PATH_OFFSETS[i % PATH_OFFSETS.length]}px)` }}>
                {isToday && !day.feedback && <span className="ma-path__bubble">Başla!</span>}
                <div className="ma-path__tree">
                  {Array.from({ length: Math.min(finished, MAX_BRANCHES) }, (_, k) => (
                    <span key={k} className={`ma-branch ma-branch--${k % 2 ? 'right' : 'left'}`}
                      style={{ '--level': Math.floor(k / 2) } as React.CSSProperties} aria-hidden="true" />
                  ))}
                  <button type="button" className={`ma-path__node ma-path__node--${state}`} disabled={locked}
                    aria-label={`${weekday(day.date)}, ${day.domain}${locked ? ', kilitli' : day.feedback ? ', tamamlandı' : ''}${finished ? `, ${finished} etkinlik bitti` : ''}`}
                    onClick={() => start(day)}>
                    <span aria-hidden="true">{state === 'done' ? '✓' : locked ? '🔒' : iconOf(day.domain)}</span>
                  </button>
                </div>
                <span className={`ma-path__label${isToday ? ' ma-path__label--today' : ''}`}>
                  {isToday ? 'Bugün' : weekday(day.date)}
                  <small>{day.domain}</small>
                </span>
                {day.feedback && (
                  <button type="button" className="duo-btn duo-btn--ghost ma-path__more" onClick={() => more(day)}>
                    + Bir etkinlik daha
                  </button>
                )}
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

// Older activities without steps fall back to one step per sentence of the summary.
const stepsOf = (activity: Activity): ActivityStep[] => activity.steps.length > 0
  ? activity.steps
  : activity.instructions.split(/(?<=[.!?])\s+/).filter(Boolean).map((text) => ({ text, scene: 'guess' }));

// Lesson-style walkthrough: overview, then one step per screen with its animation, then feedback.
function DayDetail({ day, onBack, rate, makeWorksheet, plain }: {
  day: PlanDay; onBack: () => void; rate: (feedback: Feedback) => Promise<boolean>;
  makeWorksheet: () => Promise<{ sheet: Worksheet; saved: boolean } | string>; plain: () => Promise<string | void>;
}) {
  const [feedback, setFeedback] = useState(day.feedback);
  const [sheet, setSheet] = useState<{ sheet: Worksheet; saved: boolean }>();
  const [showSheet, setShowSheet] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const activity = day.activity!;
  const steps = stepsOf(activity);
  const pages = steps.length + 2; // overview, steps, feedback
  const step = page >= 1 && page <= steps.length ? steps[page - 1] : undefined;
  const isFeedback = page === pages - 1;

  async function save() {
    if (!feedback) return;
    setBusy(true);
    setError('');
    const ok = await rate(feedback).catch(() => false);
    setBusy(false);
    if (!ok) setError('Geri bildirimin kaydedilemedi. Tekrar dener misin?');
  }

  async function prepareSheet() {
    if (sheet) return setShowSheet(true);
    setSheetBusy(true);
    setSheetError('');
    const made = await makeWorksheet();
    setSheetBusy(false);
    if (typeof made === 'string') return setSheetError(made);
    setSheet(made);
    setShowSheet(true);
  }

  async function swapForPlain() {
    setSheetBusy(true);
    setSheetError('');
    const problem = await plain();
    setSheetBusy(false);
    if (problem) setSheetError(problem);
  }

  const next = () => setPage((p) => Math.min(p + 1, pages - 1));
  const back = () => (page === 0 ? onBack() : setPage((p) => p - 1));
  const nextLabel = page === 0 ? 'Başlayalım' : page === steps.length ? 'Bitirdik!' : 'Devam';

  if (sheet && showSheet) return <WorksheetView sheet={sheet.sheet} onClose={() => setShowSheet(false)} />;

  return (
    <div className="ma-quiz">
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Plana dön" onClick={onBack}>✕</button>
        <div className="duo-progress" role="progressbar" aria-label="Etkinlik ilerlemesi"
          aria-valuemin={0} aria-valuemax={pages - 1} aria-valuenow={page}>
          <div className="duo-progress__fill" style={{ width: `${(page / (pages - 1)) * 100}%` }} />
        </div>
        <span className="ma-day__chip" title={day.domain}><span aria-hidden="true">{iconOf(day.domain)}</span><span className="ma-day__chip-text"> {day.domain}</span></span>
      </div>

      <main className="ma-quiz__body ma-day" key={page}>
        {page === 0 && (
          <>
            <p className="ma-section-label">{weekday(day.date)} · {shortDate(day.date)}</p>
            <h1 className="duo-title">{activity.title}</h1>
            <p className="duo-card ma-day__reason">💡 {day.reason}</p>
            <section className="duo-card ma-day__card">
              <h2 className="ma-section-label">Neler yapacağız?</h2>
              <ol className="ma-steps-preview">
                {steps.map((s, i) => <li key={i}><span className="ma-steps-preview__num">{i + 1}</span>{s.text}</li>)}
              </ol>
              {activity.materials.length > 0 && (
                <>
                  <h2 className="ma-section-label">Malzemeler</h2>
                  <ul className="ma-goal-list">{activity.materials.map((m) => <li key={m}>{m}</li>)}</ul>
                </>
              )}
              {activity.adaptationNote && <p className="ma-day__note">🤝 {activity.adaptationNote}</p>}
            </section>
            {activity.worksheet && !day.feedback && (
              <section className="duo-card ma-day__card">
                <h2 className="ma-section-label">🖨️ Çalışma kağıdı</h2>
                <p>Bu etkinliğin kağıdını çocuğuna göre biz hazırlayabiliriz. Yazdırıp vermen yeterli.</p>
                {sheet && <p className="ma-day__note">{sheet.saved ? '✓ Kağıt Kaynaklar’a kaydedildi.' : 'Kağıt hazır ama tarayıcı kaydedemedi; şimdi yazdırmayı unutma.'}</p>}
                {sheetError && <p className="duo-error ma-gap" role="alert">{sheetError}</p>}
                <div className="ws-card__actions">
                  <button type="button" className="duo-btn duo-btn--primary" disabled={sheetBusy} onClick={prepareSheet}>
                    {sheet ? 'Kağıdı göster' : sheetBusy ? 'Hazırlanıyor…' : 'Kağıdı hazırla'}
                  </button>
                  {!sheet && (
                    <button type="button" className="duo-btn duo-btn--ghost" disabled={sheetBusy} onClick={swapForPlain}>Kağıtsız bir etkinlik ver</button>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {step && (
          <section className="ma-step" aria-labelledby="ma-step-text">
            <p className="ma-step__count">Adım {page} / {steps.length}</p>
            <div className="ma-step__stage">
              <ActivityScene scene={step.scene} label={`Adım ${page} canlandırması`} paused={paused} />
              <button type="button" className="ma-step__pause" onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Animasyonu oynat' : 'Animasyonu durdur'}>
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  {paused ? <path d="M4 2.5 L13 8 L4 13.5Z" /> : <><rect x="3" y="2.5" width="3.5" height="11" rx="1.2" /><rect x="9.5" y="2.5" width="3.5" height="11" rx="1.2" /></>}
                </svg>
              </button>
            </div>
            <p className="ma-step__text" id="ma-step-text">{step.text}</p>
            {page === 1 && activity.adaptationNote && <p className="ma-day__note">🤝 {activity.adaptationNote}</p>}
            <ol className="ma-step__dots" aria-hidden="true">
              {steps.map((_, i) => <li key={i} className={i < page - 1 ? 'is-done' : i === page - 1 ? 'is-current' : ''} />)}
            </ol>
          </section>
        )}

        {isFeedback && (
          <>
            <div className="ma-step__done" aria-hidden="true">🎉</div>
            <h1 className="duo-title">Harika, bitirdiniz!</h1>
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
          </>
        )}
      </main>
      <footer className="duo-footer">
        <div className="duo-footer__inner">
          <button type="button" className="duo-btn duo-btn--ghost" onClick={back}>{page === 0 ? 'Plana dön' : 'Geri'}</button>
          {isFeedback ? (
            <button type="button" className="duo-btn duo-btn--primary" disabled={!feedback || busy} onClick={save}>
              {busy ? 'Kaydediliyor…' : 'Tamamla'}
            </button>
          ) : (
            <button type="button" className="duo-btn duo-btn--primary" onClick={next}>{nextLabel}</button>
          )}
        </div>
      </footer>
    </div>
  );
}
