import type { ReactNode } from 'react';

export type QuizStep = {
  title: string;
  body: ReactNode;
  valid: boolean;
  check?: () => boolean;
  prepare?: () => Promise<void>;
  inlineContinueLabel?: string;
  progress?: { value: number; total: number; label: string };
};
export type QuizResult = { index: number; correct: boolean };
export type QuizState = { index: number; feedback: 'correct' | 'wrong' | null; results: QuizResult[] };

export const initialQuiz: QuizState = { index: 0, feedback: null, results: [] };

// Steps can shrink while answering (e.g. child count), so keep the index in range.
export const clampIndex = (s: QuizState, steps: QuizStep[]): QuizState =>
  s.index < steps.length ? s : { ...s, index: Math.max(steps.length - 1, 0) };

// One press of the footer's main button: check the answer, move on, or finish.
export function advance(state: QuizState, steps: QuizStep[]): { state: QuizState; finish: boolean } {
  const s = clampIndex(state, steps);
  const step = steps[s.index];
  if (!step?.valid) return { state: s, finish: false };
  if (step.check && !s.feedback) {
    const correct = step.check();
    return { state: { ...s, feedback: correct ? 'correct' : 'wrong', results: [...s.results, { index: s.index, correct }] }, finish: false };
  }
  if (s.index >= steps.length - 1) return { state: s, finish: true };
  return { state: { ...s, index: s.index + 1, feedback: null }, finish: false };
}

// A checked answer is final: no going back to it or past it.
export const canGoBack = (s: QuizState, steps: QuizStep[]) => s.index > 0 && !s.feedback && !steps[s.index - 1]?.check;
