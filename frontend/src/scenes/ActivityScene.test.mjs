import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const MIGRATION = new URL('../../../backend/src/db/migrations/010_activity_steps.sql', import.meta.url);

test('activity step scenes', async (t) => {
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom' });
  t.after(() => vite.close());
  const { default: ActivityScene, SCENE_KEYS } = await vite.ssrLoadModule('/src/scenes/ActivityScene.tsx');

  await t.test('every scene the seeded steps name is drawn', async () => {
    const sql = await readFile(MIGRATION, 'utf8');
    const used = new Set([...sql.matchAll(/"scene": "([a-z]+)"/g)].map((m) => m[1]));
    assert.ok(used.size > 0);
    assert.deepEqual([...used].filter((key) => !SCENE_KEYS.includes(key)), []);
  });

  await t.test('each scene renders a labelled svg', () => {
    for (const scene of SCENE_KEYS) {
      const html = renderToStaticMarkup(createElement(ActivityScene, { scene, label: 'Adım 1', paused: false }));
      assert.match(html, new RegExp(`^<svg class="scene scene--${scene}"[^>]*role="img" aria-label="Adım 1"`), scene);
    }
  });

  await t.test('an unknown scene falls back instead of rendering nothing', () => {
    const html = renderToStaticMarkup(createElement(ActivityScene, { scene: 'yok', label: 'x', paused: true }));
    assert.match(html, /class="scene scene--guess is-paused"/);
  });
});
