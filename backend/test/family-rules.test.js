import { test } from 'node:test';
import assert from 'node:assert/strict';
import { implausibleDates } from '../src/shared/family-rules.js';

test('implausibleDates edges', () => {
  const today = '2026-06-15';
  const body = (parent, kid, partner) => ({ birthDate: parent, partner, children: [{ birthDate: kid }] });
  assert.equal(implausibleDates(body('2008-06-15', '2024-01-01'), today), undefined); // turns 18 today, 16 years older
  assert.equal(implausibleDates(body('2008-06-16', '2024-01-01'), today), 'Parent age out of range');
  assert.equal(implausibleDates(body('1926-06-16', '2020-01-01'), today), undefined); // 99 years old
  assert.equal(implausibleDates(body('1925-06-15', '2020-01-01'), today), 'Parent age out of range'); // 101
  assert.equal(implausibleDates(body('1990-01-01', '2026-06-15'), today), undefined); // born today
  assert.equal(implausibleDates(body('1990-01-01', '2026-06-16'), today), 'Child age out of range');
  assert.equal(implausibleDates(body('1990-01-01', '2007-06-16'), today), undefined); // 18 years old
  assert.equal(implausibleDates(body('1980-01-01', '2007-06-15'), today), 'Child age out of range'); // 19
  assert.equal(implausibleDates(body('2000-01-01', '2012-01-01'), today), undefined); // exactly 12 years older
  assert.equal(implausibleDates(body('2000-01-01', '2011-12-31'), today), 'Child too close in age to a parent');
  assert.equal(implausibleDates(body('1990-01-01', '2010-01-01', { birthDate: '2000-01-01' }), today), 'Child too close in age to a parent');
});
