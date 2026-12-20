import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAZE_THEMES, SHAPES } from '../src/modules/worksheets/catalog.js';
import { buildPrompt, carveMaze, dotsFor, draftWorksheet, fallbackChoice, mazeWalls } from '../src/modules/worksheets/generator.js';

const silentLog = () => {
  const warnings = [];
  return { warnings, warn: (obj, msg) => warnings.push({ obj, msg }) };
};
const input = { age: 5, interests: ['Hayvanlar'], difficulty: 2 };
const reply = (choice) => async () => JSON.stringify(choice);

test('every shape keeps all corners on the easiest sheet', () => {
  for (const shape of SHAPES) {
    assert.ok(shape.outline.length <= 10, shape.name);
    assert.ok(shape.outline.flat().every((n) => n >= 0 && n <= 1), shape.name);
  }
});

test('dotsFor returns exactly the asked number of dots, corners first on each edge', () => {
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const count of [10, 20, 30]) assert.equal(dotsFor(square, count).length, count);
  const dots = dotsFor(square, 8);
  for (const corner of square) assert.ok(dots.some(([x, y]) => x === corner[0] && y === corner[1]));
  // fewer dots than corners: the corners only
  assert.deepEqual(dotsFor(square, 2), square);
});

test('carveMaze connects every cell by exactly one path', () => {
  for (const size of [5, 8, 12]) {
    const open = carveMaze(size, 42);
    assert.equal(open.size, size * size - 1); // a tree: cells - 1 passages
    const links = new Map();
    for (const p of open) {
      const [a, b] = p.split('-').map(Number);
      links.set(a, [...(links.get(a) ?? []), b]);
      links.set(b, [...(links.get(b) ?? []), a]);
    }
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length) for (const next of links.get(queue.shift()) ?? []) if (!seen.has(next)) { seen.add(next); queue.push(next); }
    assert.equal(seen.size, size * size);
  }
});

test('the same seed gives the same maze, another seed another one', () => {
  assert.deepEqual([...carveMaze(8, 7)], [...carveMaze(8, 7)]);
  assert.notDeepEqual([...carveMaze(8, 7)], [...carveMaze(8, 8)]);
});

test('mazeWalls draws the border and a wall wherever no passage is open', () => {
  const size = 5;
  const walls = mazeWalls(size, carveMaze(size, 1));
  // top and left walls of every cell (2n²) minus the n²-1 open passages, plus 2 border lines
  assert.equal(walls.length, 2 * size * size - (size * size - 1) + 2);
  assert.ok(walls.every((w) => w.every((n) => n >= 0 && n <= size)));
});

test('buildPrompt sends only age, interests and difficulty', () => {
  const prompt = buildPrompt({ ...input, parentInterests: ['Müzik'] });
  assert.match(prompt, /Çocuğun yaşı: 5/);
  assert.match(prompt, /Çocuğun ilgi alanları \(öncelikli\): \["Hayvanlar"\]/);
  assert.match(prompt, /Ebeveynlerin ilgi alanları: \["Müzik"\]/);
  for (const shape of SHAPES) assert.ok(prompt.includes(`"${shape.name}"`));
  for (const theme of MAZE_THEMES) assert.ok(prompt.includes(`"${theme.name}"`));
});

test('draftWorksheet draws the dot sheet Gemini picked', async () => {
  const log = silentLog();
  const sheet = await draftWorksheet({
    ask: reply({ kind: 'nokta-birlestir', shape: 'kedi', title: ' Bakalım ne çıkacak? ', note: 'Birlikte sayın.' }),
    input, seed: 1, log,
  });
  assert.deepEqual(Object.keys(sheet), ['kind', 'title', 'note', 'dots']);
  assert.equal(sheet.title, 'Bakalım ne çıkacak?');
  assert.equal(sheet.dots.length, 20);
  assert.equal(log.warnings.length, 0);
});

test('draftWorksheet draws the maze Gemini picked, sized by difficulty', async () => {
  const sheet = await draftWorksheet({
    ask: reply({ kind: 'labirent', shape: 'arı', title: 'Arıyı çiçeğe götür', note: 'Parmağıyla denesin.' }),
    input: { ...input, difficulty: 3 }, seed: 1, log: silentLog(),
  });
  assert.equal(sheet.maze.size, 12);
  assert.equal(sheet.maze.start, '🐝');
  assert.equal(sheet.maze.end, '🌸');
});

test('draftWorksheet falls back when Gemini fails, is late or answers badly', async () => {
  const good = { kind: 'labirent', shape: 'arı', title: 'Başlık', note: 'Not' };
  const bad = {
    'an error': async () => { throw new Error('down'); },
    'no JSON': async () => 'üzgünüm',
    'an unknown kind': reply({ ...good, kind: 'boyama' }),
    'a shape of the other kind': reply({ ...good, shape: 'kalp' }),
    'an empty title': reply({ ...good, title: ' ' }),
    'a too long note': reply({ ...good, note: 'x'.repeat(201) }),
    'no answer in time': () => new Promise(() => {}),
  };
  for (const [name, ask] of Object.entries(bad)) {
    const log = silentLog();
    const sheet = await draftWorksheet({ ask, input, seed: 1, log, timeoutMs: 5 });
    assert.deepEqual(sheet.kind, 'labirent', name);
    assert.equal(sheet.maze.start, '🐰', name); // first theme tagged Hayvanlar
    assert.equal(log.warnings.length, 1, name);
  }
});

test('fallbackChoice gives young children dots and matches interests', () => {
  assert.deepEqual(fallbackChoice({ age: 4, interests: ['Müzik'] }).shape, 'nota');
  assert.equal(fallbackChoice({ age: 3, interests: [] }).kind, 'nokta-birlestir');
  assert.equal(fallbackChoice({ age: 3, interests: [] }).shape, SHAPES[0].name);
  assert.equal(fallbackChoice({ age: 6, interests: ['Spor'] }).shape, 'top');
  assert.equal(fallbackChoice({ age: 6, interests: ['Spor'] }).kind, 'labirent');
  assert.equal(fallbackChoice({ age: 4, interests: [], parentInterests: ['Müzik'] }).shape, 'nota', 'parent interests when the child has none');
  assert.equal(fallbackChoice({ age: 6, interests: ['Spor'], parentInterests: ['Müzik'] }).shape, 'top', 'the child comes first');
});

test('an activity that fixes the kind gets only that kind, from Gemini or the fallback', async () => {
  const fixed = { ...input, age: 3, kind: 'labirent' };
  const prompt = buildPrompt(fixed);
  assert.match(prompt, /"labirent"/);
  assert.ok(!prompt.includes('Şekiller'), 'no dot shapes offered');
  const log = silentLog();
  const dots = reply({ kind: 'nokta-birlestir', shape: 'kedi', title: 'Başlık', note: 'Not' });
  assert.equal((await draftWorksheet({ ask: dots, input: fixed, seed: 1, log })).kind, 'labirent', 'the other kind is rejected');
  assert.equal(log.warnings.length, 1);
  assert.equal(fallbackChoice(fixed).kind, 'labirent', 'even for a young child');
});
