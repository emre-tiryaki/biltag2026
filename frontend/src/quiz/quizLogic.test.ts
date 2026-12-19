import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, canGoBack, clampIndex, initialQuiz, type QuizStep } from './quizLogic.ts';

const plain = (valid = true): QuizStep => ({ title: '', body: null, valid });
const quiz = (answer: boolean): QuizStep => ({ title: '', body: null, valid: true, check: () => answer });

test('plain steps move forward and finish on the last one', () => {
  const steps = [plain(), plain()];
  const one = advance(initialQuiz, steps);
  assert.deepEqual(one, { state: { index: 1, feedback: null, results: [] }, finish: false });
  assert.equal(advance(one.state, steps).finish, true);
});

test('invalid step does not move', () => {
  assert.deepEqual(advance(initialQuiz, [plain(false), plain()]), { state: initialQuiz, finish: false });
});

test('checked step shows feedback first, then moves on', () => {
  const steps = [quiz(true), quiz(false), plain()];
  let r = advance(initialQuiz, steps);
  assert.deepEqual(r.state, { index: 0, feedback: 'correct', results: [{ index: 0, correct: true }] });
  assert.equal(canGoBack(r.state, steps), false);
  r = advance(r.state, steps);
  assert.deepEqual(r.state, { index: 1, feedback: null, results: [{ index: 0, correct: true }] });
  assert.equal(canGoBack(r.state, steps), false); // previous step was checked
  r = advance(r.state, steps);
  assert.equal(r.state.feedback, 'wrong');
  r = advance(advance(r.state, steps).state, steps);
  assert.equal(r.finish, true);
  assert.deepEqual(r.state.results, [{ index: 0, correct: true }, { index: 1, correct: false }]);
});

test('checked last step finishes only after feedback', () => {
  const r = advance(initialQuiz, [quiz(true)]);
  assert.equal(r.finish, false);
  assert.equal(advance(r.state, [quiz(true)]).finish, true);
});

test('index is clamped when steps shrink', () => {
  assert.equal(clampIndex({ ...initialQuiz, index: 5 }, [plain(), plain()]).index, 1);
  assert.equal(canGoBack({ ...initialQuiz, index: 1 }, [plain(), plain()]), true);
});
