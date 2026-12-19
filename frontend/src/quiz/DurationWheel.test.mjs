import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('daily duration wheel', async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  });
  t.after(() => vite.close());
  const { default: DurationWheel } = await vite.ssrLoadModule('/src/quiz/DurationWheel.tsx');
  const render = (props) => renderToStaticMarkup(createElement(DurationWheel, { onChange: () => {}, ...props }));

  await t.test('shows the current minute and all minute options', () => {
    const html = render({ label: 'Dakika', max: 59, value: '37' });
    assert.match(html, /role="listbox"[^>]*aria-required="true"/);
    assert.match(html, /aria-selected="true"[^>]*><span>37<\/span>/);
    assert.match(html, /<span>00<\/span>/);
    assert.match(html, /<span>59<\/span>/);
  });

  await t.test('renders only zero when the minute wheel is locked', () => {
    const html = render({ label: 'Dakika', max: 59, value: '0', disabled: true });
    assert.match(html, /role="listbox"[^>]*tabindex="-1"[^>]*aria-disabled="true"/i);
    assert.match(html, /aria-selected="true"[^>]*><span>00<\/span>/);
    assert.equal((html.match(/role="option"/g) ?? []).length, 1);
  });
});
