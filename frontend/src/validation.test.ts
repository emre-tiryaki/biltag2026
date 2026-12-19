import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badName, childDateError, okName, parentDateError } from './validation.ts';

const today = '2026-06-15';

test('names: letters only, Turkish letters, apostrophes and hyphens ok', () => {
  for (const n of ['Ayşe', ' Ömer Çağrı ', "O'Neil-Şahin", 'M.', 'S\u0327ule']) assert.equal(okName(n), true, n);
  for (const n of ['123', '!!!', 'Ali3', '-Ali', '<b>', '😀', ' ']) assert.equal(okName(n), false, n);
  assert.equal(badName(''), false);
  assert.equal(badName('42'), true);
});

test('parent age 18 to 100', () => {
  assert.equal(parentDateError('2008-06-15', today), undefined);
  assert.match(parentDateError('2008-06-16', today)!, /18/);
  assert.match(parentDateError('2099-01-01', today)!, /18/);
  assert.equal(parentDateError('1926-06-16', today), undefined);
  assert.match(parentDateError('1925-06-15', today)!, /eski/);
});

test('child: not in the future, at most 18, 12+ years younger than each parent', () => {
  assert.equal(childDateError('2026-06-15', ['1990-01-01'], today), undefined);
  assert.match(childDateError('2026-06-16', ['1990-01-01'], today)!, /gelecekte/);
  assert.equal(childDateError('2007-06-16', ['1980-01-01'], today), undefined);
  assert.match(childDateError('2007-06-15', ['1980-01-01'], today)!, /18/);
  assert.equal(childDateError('2012-01-01', ['2000-01-01'], today), undefined);
  assert.match(childDateError('2011-12-31', ['1980-01-01', '2000-01-01'], today)!, /12/);
  assert.equal(childDateError('2015-01-01', ['1990-01-01', ''], today), undefined); // partner date not given yet
});
