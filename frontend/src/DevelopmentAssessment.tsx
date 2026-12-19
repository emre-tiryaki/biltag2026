import Choice from './quiz/Choice';
import type { QuizStep } from './quiz/useQuiz';
import ActivityProgram, { type Activity } from './ActivityProgram';

// keep in sync with DEVELOPMENT_GOALS in backend/src/development.js
export const DEVELOPMENT_GOALS = [
  { id: 1, name: 'Bilişsel Gelişim', icon: '🧠' },
  { id: 2, name: 'Dil Gelişimi', icon: '💬' },
  { id: 3, name: 'İnce Motor Gelişimi', icon: '✂️' },
  { id: 4, name: 'Kaba Motor Gelişimi', icon: '⚽' },
  { id: 5, name: 'Sosyal ve Duygusal Gelişim', icon: '🤝' },
  { id: 6, name: 'Öz Bakım Becerileri', icon: '🪥' },
];

const QUESTIONS = [
  'Oyun veya etkinlik sırasında dikkatini sürdürmekte zorlanıyor mu?',
  'Duygu, düşünce ve ihtiyaçlarını sözcüklerle ifade etmekte zorlanıyor mu?',
  'Kalem kullanma, boyama veya çizim yaparken zorlanıyor mu?',
  'Koşma ve zıplama gibi hareketlerde zorlanıyor mu?',
  'Diğer çocuklarla birlikte oyun oynamakta zorlanıyor mu?',
  'Kıyafetlerini giyip çıkarmakta zorlanıyor mu?',
  'Yapboz veya eşleştirme gibi basit problemleri çözmekte zorlanıyor mu?',
  'Basit sözlü yönergeleri anlamakta zorlanıyor mu?',
  'El ve parmak becerisi gerektiren etkinliklerde zorlanıyor mu?',
  'Hareketli oyunlarda dengesini korumakta zorlanıyor mu?',
  'Öfkelendiğinde veya üzüldüğünde yetişkin desteğiyle sakinleşmekte zorlanıyor mu?',
  'Kişisel temizlik becerilerini yerine getirmekte zorlanıyor mu?',
];

const OPTIONS = [
  { value: 0, label: 'Genellikle zorlanmıyor' },
  { value: 1, label: 'Bazen zorlanıyor' },
  { value: 2, label: 'Sık sık zorlanıyor' },
  { value: null, label: 'Henüz gözlemlemedim' },
] as const;

type Answer = typeof OPTIONS[number]['value'];
type Recommendation = 'priority' | 'recommended' | 'provisional' | 'observe';
type Recommendations = Partial<Record<string, Recommendation>>;
export type AssessmentDraft = {
  answers: (Answer | undefined)[];
  goals: string[];
  recommendations?: Recommendations;
  program?: Activity[];
};

export function childAge(birthDate: string, date: string) {
  return Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4))
    - Number(date.slice(5) < birthDate.slice(5));
}

export function assessmentSteps(
  name: string, draft: AssessmentDraft, setDraft: (draft: AssessmentDraft) => void,
  onboarding?: { age: number; family?: boolean },
): QuizStep[] {
  const { answers, goals, recommendations } = draft;
  const questions = QUESTIONS.map((question, index): QuizStep => ({
    title: question,
    valid: answers[index] !== undefined,
    progress: { value: index + 1, total: QUESTIONS.length, label: 'Gelişim testi ilerlemesi' },
    prepare: index === QUESTIONS.length - 1 && !recommendations ? async () => {
      const response = await fetch('/api/development-assessment/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (!response.ok) throw new Error('Preview unavailable');
      const { recommendations }: { recommendations: Recommendations } = await response.json();
      const goals = DEVELOPMENT_GOALS.filter(({ name }) =>
        recommendations[name] && recommendations[name] !== 'observe').map(({ name }) => name);
      setDraft({ answers, goals, recommendations });
    } : undefined,
    body: (
      <>
        <p className="duo-muted ma-hint">
          {name} için soru {index + 1}/{QUESTIONS.length}. Yanıtlarken çocuğunuzun yaşına uygun günlük etkinliklerini düşünün.
        </p>
        <div className="ma-assessment-options" role="group" aria-label="Cevap seçenekleri">
          {OPTIONS.map(({ value, label }) => (
            <Choice key={label} selected={answers[index] === value} onClick={() => {
              if (answers[index] === value) return;
              const next = [...answers];
              next[index] = value;
              setDraft({ answers: next, goals: [] });
            }}>
              {label}
            </Choice>
          ))}
        </div>
      </>
    ),
  }));

  const results: QuizStep = {
    title: `${name} için önerilen gelişim hedefleri`,
    valid: !!recommendations,
    progress: { value: QUESTIONS.length, total: QUESTIONS.length, label: 'Gelişim testi ilerlemesi' },
    prepare: onboarding && !draft.program ? async () => {
      const response = await fetch('/api/development-program/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ age: onboarding.age, developmentGoals: goals }),
      });
      if (!response.ok) throw new Error('Program unavailable');
      const { program }: { program: Activity[] } = await response.json();
      setDraft({ ...draft, program });
    } : undefined,
    body: (
      <>
        <p className="duo-muted ma-hint">
          Verdiğiniz cevaplara göre çocuğunuz için gelişim hedefleri önerdik. Dilerseniz bu hedefleri düzenleyebilirsiniz.
        </p>
        <div className="ma-choices" role="group" aria-label="Gelişim hedefleri">
          {DEVELOPMENT_GOALS.map(({ id, name, icon }) => {
            const status = recommendations?.[name];
            const selected = goals.includes(name);
            return (
              <Choice key={id} selected={selected} goal onClick={() => setDraft({
                ...draft, program: undefined, goals: selected ? goals.filter((goal) => goal !== name) : [...goals, name],
              })}>
                <span className="ma-interest">
                  <span className="ma-interest__icon" aria-hidden="true">{icon}</span>
                  {name}
                  {selected && <span className="ma-goal-check" aria-hidden="true">✓</span>}
                  {status && status !== 'observe' && <span className="ma-goal-tag">Önerilen</span>}
                  {status === 'priority' && <span className="ma-goal-detail ma-goal-detail--priority">🔥 Öncelikli</span>}
                  {status === 'provisional' && <span className="ma-goal-detail">Geçici öneri</span>}
                  {status === 'observe' && <span className="ma-goal-detail">👀 Gözlem gerekli</span>}
                </span>
              </Choice>
            );
          })}
        </div>
        <p className="duo-muted ma-gap ma-disclaimer">Bu test klinik bir değerlendirme değildir. Gelişimi destekleyen etkinlikler önermek için kullanılır.</p>
      </>
    ),
  };
  if (!onboarding) return [...questions, results];
  return [{
    title: `${name} için gelişim hedefler${onboarding.family ? 'iniz' : 'in'} neler?`,
    valid: true,
    inlineContinueLabel: answers.length > 0 ? 'Teste dön' : 'Teste başla',
    body: (
      <div className="duo-card ma-assessment-intro">
        <span className="ma-assessment-intro__icon" aria-hidden="true">📝</span>
        <h2>Gelişim testi</h2>
        <p className="duo-muted">
          Çocuğunuzun yaşına uygun günlük etkinliklerini düşünerek 12 soruyu yanıtlayın. Henüz gözlemleyemediğiniz beceriler için
          “Henüz gözlemlemedim” seçeneğini kullanabilirsiniz. Önerilen hedefleri testin sonunda düzenleyebilirsiniz.
        </p>
      </div>
    ),
  }, ...questions, results, {
    title: `${name} için etkinlik programı`,
    valid: !!draft.program,
    body: <ActivityProgram activities={draft.program ?? []} general={goals.length === 0} />,
  }];
}
