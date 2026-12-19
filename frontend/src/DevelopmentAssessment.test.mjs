import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('onboarding continues after the development goals screen without a program step', async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  });
  t.after(() => vite.close());
  const { assessmentSteps } = await vite.ssrLoadModule('/src/DevelopmentAssessment.tsx');
  const { default: QuizShell } = await vite.ssrLoadModule('/src/quiz/QuizShell.tsx');
  const draft = { answers: [], goals: [] };
  const setDraft = () => {};
  const steps = assessmentSteps('Deniz', draft, setDraft, {});
  const html = renderToStaticMarkup(createElement(QuizShell, {
    quiz: { current: steps[0], index: 0, count: steps.length, canBack: true },
    onClose: () => {},
    finishLabel: 'Devam',
  }));
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.match(main, /Deniz için gelişim hedeflerin neler\?/);
  assert.match(main, /<button type="submit"[^>]*>Teste başla<\/button>/);
  assert.equal((html.match(/Teste başla/g) ?? []).length, 1);
  assert.match(html.slice(html.indexOf('<footer')), />Geri<\/button>/);
  assert.deepEqual(steps.slice(1, 13).map((step) => step.progress.value), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(steps[13].title, 'Deniz için önerilen gelişim hedefleri');
  const familySteps = assessmentSteps('Deniz', draft, setDraft, { family: true });
  assert.equal(familySteps[0].title, 'Deniz için gelişim hedefleriniz neler?');
  assert.deepEqual(familySteps.slice(1, 13).map((step) => step.title), steps.slice(1, 13).map((step) => step.title));
  assert.equal(steps.length, 14);
  assert.equal(familySteps.length, 14);
  assert.equal(steps[13].prepare, undefined);
  assert.equal(assessmentSteps('Deniz', draft, setDraft).length, 13);
});
