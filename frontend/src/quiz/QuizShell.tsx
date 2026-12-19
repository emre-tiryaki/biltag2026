import type { Quiz } from './useQuiz';

export default function QuizShell({ quiz, onClose, finishLabel }: { quiz: Quiz; onClose: () => void; finishLabel: string }) {
  const { current, index, count, isLast, feedback, canBack, back, submit, busy, error } = quiz;
  const label = current.check && !feedback ? 'Kontrol et' : isLast ? finishLabel : 'Devam';

  return (
    <form className="ma-quiz" onSubmit={submit}>
      <div className="ma-quiz__top">
        <button type="button" className="ma-close" aria-label="Kapat" onClick={onClose}>✕</button>
        <div className="duo-progress" role="progressbar" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index}>
          <div className="duo-progress__fill" style={{ width: `${(index / count) * 100}%` }} />
        </div>
      </div>

      <main className="ma-quiz__body" key={index}>
        <h1 className="duo-title">{current.title}</h1>
        <fieldset className="ma-quiz__lock" disabled={!!feedback}>{current.body}</fieldset>
        {error && <p className="duo-error ma-gap" role="alert">{error}</p>}
      </main>

      <footer className={`duo-footer${feedback ? ` duo-feedback--${feedback}` : ''}`}>
        <div className="duo-footer__inner">
          {feedback ? (
            <p className="duo-feedback__title" role="status">{feedback === 'correct' ? '✓ Harika!' : '✕ Neredeyse oldu!'}</p>
          ) : (
            <button type="button" className="duo-btn duo-btn--ghost" disabled={!canBack} onClick={back}>Geri</button>
          )}
          <button type="submit" className={`duo-btn ${feedback === 'wrong' ? 'duo-btn--danger' : 'duo-btn--primary'}`}
            disabled={!current.valid || busy}>
            {label}
          </button>
        </div>
      </footer>
    </form>
  );
}
