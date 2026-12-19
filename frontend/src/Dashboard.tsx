import { useEffect, useState, type ReactNode } from 'react';
import ActivityProgram, { type Activity } from './ActivityProgram';
import { assessmentSteps, type AssessmentDraft } from './DevelopmentAssessment';
import QuizShell from './quiz/QuizShell';
import { useQuiz } from './quiz/useQuiz';

type ChildProfile = {
  id: number;
  name: string | null;
  age: number;
  assessmentCompleted: boolean;
  developmentGoals: string[];
  program: Activity[];
};

const childName = (child: ChildProfile) => child.name ?? 'Çocuğunuz';

export default function Dashboard({ token, email, onLogout, header }: {
  token: string; email: string; onLogout: () => void; header: ReactNode;
}) {
  const [children, setChildren] = useState<ChildProfile[]>();
  const [activeChild, setActiveChild] = useState<ChildProfile>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/children', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(setChildren)
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [token, attempt]);

  if (activeChild) return (
    <Retake token={token} child={activeChild} onClose={() => setActiveChild(undefined)} onSaved={(saved) => {
      setChildren((profiles) => profiles?.map((child) => child.id === saved.id ? saved : child));
      setActiveChild(undefined);
    }} />
  );

  return (
    <>
      {header}
      <main className="ma-main">
        <img className="ma-hero" src="/logo.svg" alt="" />
        <h1 className="duo-title">Hoş geldin!</h1>
        <p className="duo-muted">{email} olarak giriş yaptın. Bugün yeni bir minik adım atalım mı?</p>
        {!children && !loadError && <p role="status">Çocuk profilleri yükleniyor…</p>}
        {loadError && (
          <>
            <p className="duo-error" role="alert">Çocuk profilleri yüklenemedi.</p>
            <button className="duo-btn duo-btn--ghost" onClick={() => {
              setLoadError(false);
              setAttempt((value) => value + 1);
            }}>Tekrar dene</button>
          </>
        )}
        {children?.map((child) => (
          <section className="ma-child-profile" key={child.id}>
            <h2>{childName(child)}</h2>
            <h3>Gelişim hedefleri</h3>
            <button className="duo-btn duo-btn--primary duo-btn--block" onClick={() => setActiveChild(child)}>
              {child.assessmentCompleted ? 'Testi yeniden çöz' : 'Gelişim testini çöz'}
            </button>
            <h3>Etkinlik programı</h3>
            <ActivityProgram activities={child.program} general={child.developmentGoals.length === 0} />
          </section>
        ))}
        <button className="duo-btn duo-btn--ghost duo-btn--block" onClick={onLogout}>Çıkış yap</button>
      </main>
    </>
  );
}

function Retake({ token, child, onClose, onSaved }: {
  token: string; child: ChildProfile; onClose: () => void; onSaved: (child: ChildProfile) => void;
}) {
  const [draft, setDraft] = useState<AssessmentDraft>({ answers: [], goals: [] });
  const quiz = useQuiz(assessmentSteps(childName(child), draft, setDraft), async () => {
    const response = await fetch(`/api/children/${child.id}/development-assessment`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: draft.answers, developmentGoals: draft.goals }),
    });
    if (!response.ok) return 'Gelişim hedefleri kaydedilemedi. Tekrar dener misiniz?';
    onSaved(await response.json());
  });

  return <QuizShell quiz={quiz} onClose={onClose} finishLabel="Devam" />;
}
