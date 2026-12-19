import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('onboarding shows the same assessment in the development goals screen from birth to age 18', async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  });
  t.after(() => vite.close());
  const { assessmentSteps, childAge } = await vite.ssrLoadModule('/src/DevelopmentAssessment.tsx');
  const { default: QuizShell } = await vite.ssrLoadModule('/src/quiz/QuizShell.tsx');
  const draft = { answers: [], goals: [] };
  const setDraft = () => {};
  const steps = assessmentSteps('Deniz', draft, setDraft, { age: childAge('2026-12-19', '2026-12-19') });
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
  const teenSteps = assessmentSteps('Deniz', draft, setDraft, { age: childAge('2008-12-19', '2026-12-19'), family: true });
  assert.equal(teenSteps[0].title, 'Deniz için gelişim hedefleriniz neler?');
  assert.deepEqual(teenSteps.slice(1, 13).map((step) => step.title), steps.slice(1, 13).map((step) => step.title));
  assert.equal(typeof steps[13].prepare, 'function');
  assert.equal(typeof teenSteps[13].prepare, 'function');
  assert.equal(assessmentSteps('Deniz', draft, setDraft).length, 13);
});
