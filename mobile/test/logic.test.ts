import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseAccountLink } from '../src/accountLink.ts';
import { shortDate, weekday } from '../src/dates.ts';
import { SCENE_SVGS } from '../src/scenes/scenes.generated.ts';
import { printableHtml, sheetSvg } from '../src/worksheets/sheetSvg.ts';

test('account links come from the e-mail fragment or a query', () => {
  assert.deepEqual(parseAccountLink('https://app.example/#account=invite&token=abc'), { purpose: 'invite', token: 'abc' });
  assert.deepEqual(parseAccountLink('minikadim://?account=reset&token=t1'), { purpose: 'reset', token: 't1' });
  assert.deepEqual(parseAccountLink('minikadim://#account=reset'), { purpose: 'reset', token: '' });
  assert.equal(parseAccountLink('minikadim://#account=other&token=x'), null);
  assert.equal(parseAccountLink('minikadim://'), null);
  assert.equal(parseAccountLink(null), null);
});

test('dates are spelled in Turkish without locale data', () => {
  assert.equal(weekday('2026-12-21'), 'Pazartesi');
  assert.equal(shortDate('2026-12-20'), '20 Aralık');
  assert.equal(shortDate('2026-01-05T22:10:00.000Z'), '5 Ocak');
});

test('every scene the seeded steps name is in the generated scenes', async () => {
  const sql = await readFile(new URL('../../backend/src/db/migrations/010_activity_steps.sql', import.meta.url), 'utf8');
  const used = new Set([...sql.matchAll(/"scene": "([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(used.size > 0);
  assert.deepEqual([...used].filter((key) => !SCENE_SVGS[key]), []);
  assert.ok(SCENE_SVGS.guess, 'the fallback scene exists');
  for (const [key, svg] of Object.entries(SCENE_SVGS)) assert.match(svg, new RegExp(`^<svg class="scene scene--${key}"`), key);
});

test('a dot worksheet numbers every dot and escapes the title', () => {
  const svg = sheetSvg({ kind: 'nokta-birlestir', title: 'Ev & <bahçe>', note: '', dots: [[0, 0], [1, 0], [0.5, 1]] });
  assert.match(svg, /Ev &amp; &lt;bahçe&gt;/);
  assert.equal(svg.match(/<circle /g)?.length, 3);
  for (const n of ['1', '2', '3']) assert.match(svg, new RegExp(`>${n}</text>`));
});

test('a maze worksheet draws its walls, start and end', () => {
  const sheet = { kind: 'labirent' as const, title: 'Labirent', note: '', maze: { size: 2, walls: [[0, 0, 2, 0], [0, 2, 2, 2]] as [number, number, number, number][], start: '🐭', end: '🧀' } };
  const svg = sheetSvg(sheet);
  assert.equal(svg.match(/<line /g)?.length, 2);
  assert.match(svg, /🐭/);
  assert.match(svg, /🧀/);
  assert.match(printableHtml(sheet), /@page\{size:A4/);
});
