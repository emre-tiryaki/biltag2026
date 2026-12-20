import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerErrorTarget, type RegisterErrorContext } from '../src/registerErrors.ts';

const ctx: RegisterErrorContext = { family: false, partnerNoun: 'Baba', badParent: 'parent' };
const target = (status: number, error?: string, message?: string, extra: Partial<RegisterErrorContext> = {}) =>
  registerErrorTarget(status, error, message, { ...ctx, ...extra });

test('a taken e-mail opens the account step, naming the partner in a family account', () => {
  assert.equal(target(409)?.step, 'account');
  assert.match(target(409, undefined, undefined, { family: true })!.message, /baba e-postası/);
});

test('service errors point at the step that holds the value', () => {
  assert.equal(target(400, 'Partner email must differ')?.step, 'partner-email');
  assert.equal(target(400, 'Password must be at most 72 bytes')?.step, 'account');
  assert.equal(target(400, 'Unknown material')?.step, 'materials');
  assert.equal(target(400, 'Unknown interest')?.step, 'interests');
  assert.equal(target(400, 'Explicit consent and terms acceptance are required')?.step, 'consent');
  assert.equal(target(400, 'Disability detail does not match disability', undefined, { detailChild: 1 })?.step, 'child-1-detail');
});

test('date errors go to the person the client rules blame, with their message', () => {
  assert.deepEqual(target(400, 'Parent age out of range', undefined, { badParent: 'partner', parentDateMessage: 'Yaş!' }),
    { step: 'partner-birth', message: 'Yaş!' });
  assert.equal(target(400, 'Parent age out of range')?.step, 'parent-birth');
  assert.deepEqual(target(400, 'Child too close in age to a parent', undefined, { badChildBirth: { index: 2, message: 'Fark!' } }),
    { step: 'child-2-birth', message: 'Fark!' });
  assert.equal(target(400, 'Child age out of range')?.step, 'child-0-birth');
});

test('schema errors are routed by their body path', () => {
  const schema = (path: string) => target(400, 'Bad Request', `body/${path} must match pattern "x"`)?.step;
  assert.equal(schema('email'), 'account');
  assert.equal(schema('lastName'), 'parent-name');
  assert.equal(schema('partner/firstName'), 'partner-name');
  assert.equal(schema('partner/birthDate'), 'partner-birth');
  assert.equal(schema('children/1/name'), 'child-1-name');
  assert.equal(schema('children/0/gender'), 'child-0-name');
  assert.equal(schema('children/3/developmentGoals/0'), 'child-3-goals');
  assert.equal(schema('consentVersion'), 'consent');
});

test('errors with no step to point at are left to the general message', () => {
  assert.equal(target(429), undefined);
  assert.equal(target(500), undefined);
  assert.equal(target(400, 'Something new'), undefined);
  assert.equal(target(400, 'Bad Request', 'body must have required property "x"'), undefined);
});
