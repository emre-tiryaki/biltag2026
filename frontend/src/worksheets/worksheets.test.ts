import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SAVED, withSaved, type SavedWorksheet } from './worksheets.ts';

const entry = (id: string): SavedWorksheet => ({
  id, childId: 1, activityId: 2, difficulty: 2, createdAt: '2026-12-20', sheet: { kind: 'labirent', title: id, note: '' },
});

test('withSaved puts the newest first and replaces an entry with the same id', () => {
  const list = withSaved(withSaved([], entry('a')), entry('b'));
  assert.deepEqual(list.map((e) => e.id), ['b', 'a']);
  const changed = { ...entry('a'), sheet: { ...entry('a').sheet, title: 'yeni' } };
  assert.deepEqual(withSaved(list, changed).map((e) => [e.id, e.sheet.title]), [['a', 'yeni'], ['b', 'b']]);
});

test('withSaved keeps at most MAX_SAVED, dropping the oldest', () => {
  let list: SavedWorksheet[] = [];
  for (let i = 0; i <= MAX_SAVED; i += 1) list = withSaved(list, entry(String(i)));
  assert.equal(list.length, MAX_SAVED);
  assert.equal(list[0].id, String(MAX_SAVED));
  assert.ok(!list.some((e) => e.id === '0'));
});
