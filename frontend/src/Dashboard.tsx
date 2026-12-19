import { useEffect, useState } from 'react';
import type { apiRequest } from './api';
import AppHeader from './AppHeader';
import { assessmentSteps, type AssessmentDraft } from './DevelopmentAssessment';
import QuizShell from './quiz/QuizShell';
import { useQuiz } from './quiz/useQuiz';
import WeeklyPlan from './WeeklyPlan';
import Profile, { type ChildSummary } from './Profile';

const childName = (child: ChildSummary) => child.name ?? 'Çocuğunuz';

export default function Dashboard({ request, email, onLogout, logoutPending, logoutError }: {
  request: typeof apiRequest; email: string; onLogout: () => void; logoutPending: boolean; logoutError: string;
}) {
  const [children, setChildren] = useState<ChildSummary[]>();
  const [activeChild, setActiveChild] = useState<ChildSummary>();
  const [planChild, setPlanChild] = useState<ChildSummary>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request('/api/children', {
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(setChildren)
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [request, attempt]);

  function updateChild(saved: ChildSummary) {
    setChildren((profiles) => profiles?.map((child) => child.id === saved.id ? { ...child, ...saved } : child));
  }

  if (profileOpen) return (
    <Profile request={request} onChildSaved={updateChild} onClose={() => {
      setProfileOpen(false);
      setLoadError(false);
      setAttempt((value) => value + 1);
    }} />
  );

  if (planChild) return (
    <WeeklyPlan request={request} childId={planChild.id} name={childName(planChild)} onClose={() => {
      setPlanChild(undefined);
      setAttempt((value) => value + 1);
    }} />
  );

  if (activeChild) return (
    <Retake request={request} child={activeChild} onClose={() => setActiveChild(undefined)} onSaved={(saved) => {
      updateChild(saved);
      setActiveChild(undefined);
    }} />
  );

  return (
    <>
      <AppHeader action={
        <button type="button" className="duo-btn duo-btn--ghost ma-header__action ma-profile-nav" onClick={() => setProfileOpen(true)}>
          <span aria-hidden="true">👤</span>
          Profil
        </button>
      } />
      <main className="ma-main">
        <img className="ma-hero" src="/logo.svg" alt="" />
        <h1 className="duo-title">Hoş geldin!</h1>
        <p className="duo-muted">{email} olarak giriş yaptın. Bugün yeni bir minik adım atalım mı?</p>
        {!children && !loadError && <p className="duo-muted" role="status">Çocuk profilleri yükleniyor…</p>}
        {loadError && (
          <>
            <p className="duo-error" role="alert">Çocuk profillerini getiremedik. Bağlantını kontrol edip tekrar dener misin?</p>
            <button className="duo-btn duo-btn--ghost duo-btn--block" onClick={() => {
              setLoadError(false);
              setAttempt((value) => value + 1);
            }}>Tekrar dene</button>
          </>
        )}
        {children?.map((child) => (
          <section className="duo-card ma-child-profile" key={child.id}>
            <div className="ma-child-profile__head">
              <span className="ma-child-profile__avatar" aria-hidden="true">🧒</span>
              <div>
                <h2>{childName(child)}</h2>
                <span className="duo-muted">{child.age} yaş</span>
              </div>
            </div>
            <h3 className="ma-section-label">Gelişim hedefleri</h3>
            {child.developmentGoals.length > 0 ? (
              <ul className="ma-goal-list">
                {child.developmentGoals.map((goal) => <li key={goal}>{goal}</li>)}
              </ul>
            ) : (
              <p className="duo-muted ma-goal-empty">
                {child.assessmentCompleted ? 'Henüz hedef seçilmedi.' : 'Testi çöz, hedefleri birlikte belirleyelim!'}
              </p>
            )}
            {child.weekProgress && (
              <>
                <h3 className="ma-section-label">Bu hafta</h3>
                <div className="ma-child-progress">
                  <div className="duo-progress" role="progressbar" aria-label={`${childName(child)} haftalık plan ilerlemesi`}
                    aria-valuemin={0} aria-valuemax={child.weekProgress.total} aria-valuenow={child.weekProgress.done}>
                    <div className="duo-progress__fill" style={{ width: `${(child.weekProgress.done / child.weekProgress.total) * 100}%` }} />
                  </div>
                  <span className="duo-chip duo-chip--streak">🔥 {child.weekProgress.done}/{child.weekProgress.total} gün</span>
                </div>
              </>
            )}
            {child.assessmentCompleted && (
              <button className="duo-btn duo-btn--primary duo-btn--block" onClick={() => setPlanChild(child)}>
                Haftalık plan
              </button>
            )}
            <button className={`duo-btn duo-btn--block ${child.assessmentCompleted ? 'duo-btn--ghost' : 'duo-btn--primary'}`}
              onClick={() => setActiveChild(child)}>
              {child.assessmentCompleted ? 'Testi yeniden çöz' : 'Gelişim testini çöz'}
            </button>
          </section>
        ))}
        {logoutError && <p className="duo-error" role="alert">{logoutError}</p>}
        <button className="duo-btn duo-btn--ghost duo-btn--block" onClick={onLogout} disabled={logoutPending}>Çıkış yap</button>
      </main>
    </>
  );
}

function Retake({ request, child, onClose, onSaved }: {
  request: typeof apiRequest; child: ChildSummary; onClose: () => void; onSaved: (child: ChildSummary) => void;
}) {
  const [draft, setDraft] = useState<AssessmentDraft>({ answers: [], goals: [] });
  const quiz = useQuiz(assessmentSteps(childName(child), draft, setDraft), async () => {
    const response = await request(`/api/children/${child.id}/development-assessment`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: draft.answers, developmentGoals: draft.goals }),
    });
    if (!response.ok) return 'Gelişim hedefleri kaydedilemedi. Tekrar dener misiniz?';
    onSaved(await response.json());
  });

  return <QuizShell quiz={quiz} onClose={onClose} finishLabel="Devam" />;
}
