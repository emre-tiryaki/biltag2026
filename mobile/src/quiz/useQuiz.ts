import { useState } from 'react';
import { advance, canGoBack, clampIndex, initialQuiz, type QuizResult, type QuizStep } from '../shared';

export type { QuizResult, QuizStep };

// Port of frontend/src/quiz/useQuiz.ts without the form event.
// What finishing can ask for: an error message here, the same on another step, or nothing on success.
export type FinishResult = string | { index: number; message: string } | void;

export function useQuiz(steps: QuizStep[], onFinish: (results: QuizResult[]) => Promise<FinishResult>) {
  const [raw, setState] = useState(initialQuiz);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = clampIndex(raw, steps);

  async function submit() {
    if (busy) return;
    const next = advance(state, steps);
    const prepare = steps[state.index]?.prepare;
    if (next.state.index !== state.index && prepare) {
      setError('');
      setBusy(true);
      try {
        await prepare();
      } catch {
        setError('Bu adım tamamlanamadı. Tekrar dener misiniz?');
        return;
      } finally {
        setBusy(false);
      }
    }
    setState(next.state);
    // an error belongs to the step it was shown on
    if (next.state.index !== state.index) setError('');
    if (!next.finish) return;
    setError('');
    setBusy(true);
    try {
      const result = await onFinish(next.state.results);
      if (typeof result === 'object') {
        // open the step that holds the problem, with its message
        setState({ ...next.state, index: result.index, feedback: null });
        setError(result.message);
      } else if (result) setError(result);
    } catch {
      setError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  return {
    current: steps[state.index],
    index: state.index,
    count: steps.length,
    isLast: state.index === steps.length - 1,
    feedback: state.feedback,
    canBack: !busy && canGoBack(state, steps),
    back: () => {
      setError('');
      setState({ ...state, index: state.index - 1 });
    },
    submit,
    busy,
    error,
    setError,
  };
}

export type Quiz = ReturnType<typeof useQuiz>;
