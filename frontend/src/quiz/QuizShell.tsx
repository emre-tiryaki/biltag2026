import type { Quiz } from './useQuiz';

export default function QuizShell({ quiz, onClose, finishLabel }: { quiz: Quiz; onClose: () => void; finishLabel: string }) {
  const { current, index, count, isLast, feedback, canBack, back, submit, busy, error } = quiz;
  const label = current.check && !feedback ? 'Kontrol et' : isLast ? finishLabel : 'Devam';
  const progress = current.progress ?? { value: index, total: count, label: 'İlerleme' };
  const continueButton = (
    <button type="submit" className={`duo-btn ${feedback === 'wrong' ? 'duo-btn--danger' : 'duo-btn--primary'}`}
      disabled={!current.valid || busy}>
      {current.inlineContinueLabel ?? label}
    </button>
  );

  return (
    <form className="ma-quiz" onSubmit={submit}>
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Kapat" disabled={busy} onClick={onClose}>✕</button>
        <div className="duo-progress" role="progressbar" aria-label={progress.label}
          aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.value}>
          <div className="duo-progress__fill" style={{ width: `${(progress.value / progress.total) * 100}%` }} />
        </div>
      </div>

      <main className="ma-quiz__body" key={index}>
        <h1 className="duo-title">{current.title}</h1>
        <fieldset className="ma-quiz__lock" disabled={!!feedback || busy}>{current.body}</fieldset>
        {error && <p className="duo-error ma-gap" role="alert">{error}</p>}
        {current.inlineContinueLabel && <div className="ma-gap ma-inline-continue">{continueButton}</div>}
      </main>

      <footer className={`duo-footer${feedback ? ` duo-feedback--${feedback}` : ''}`}>
        <div className="duo-footer__inner">
          {feedback ? (
            <p className="duo-feedback__title" role="status">{feedback === 'correct' ? '✓ Harika!' : '✕ Neredeyse oldu!'}</p>
          ) : (
            <button type="button" className="duo-btn duo-btn--ghost" disabled={!canBack} onClick={back}>Geri</button>
          )}
          {!current.inlineContinueLabel && continueButton}
        </div>
      </footer>
    </form>
  );
}
