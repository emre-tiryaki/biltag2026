import { test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { fakeDb } from './support/fake-db.js';

const consent = { consent: true, termsAccepted: true, consentVersion: 'dev-1' };
const signup = {
  ...consent,
  email: 'A@b.com',
  password: 'password123',
  firstName: ' Ayşe ',
  lastName: 'Yılmaz',
  role: 'anne',
  birthDate: '1990-03-15',
  interests: [1],
  materials: ['Oyun hamuru'],
  children: [
    { name: ' Can ', gender: 'erkek', birthDate: '2020-05-01', school: 'anaokulu', disability: null, interests: [1, 2] },
    { name: 'Ela', gender: 'kiz', birthDate: '2017-09-10', school: null, disability: 'İşitme', disabilityDetail: 'İleri düzey', interests: [] },
  ],
};

const apiHeaders = { 'x-biltag-request': '1' };
const sessionCookie = (response) => response.headers['set-cookie'].split(';')[0];
const sessionHeaders = (response) => ({ ...apiHeaders, cookie: sessionCookie(response) });
const acceptConsent = (app, headers, payload = consent) =>
  app.inject({ method: 'POST', url: '/api/consent', headers, payload });

function captureAccountMail() {
  const messages = [];
  return { messages, sendAccountMail: async (message) => { messages.push(message); } };
}

test('partner must set a password using an emailed invitation before logging in', async (t) => {
  const db = fakeDb();
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db, jwtSecret: 'test-secret', sendAccountMail });
  t.after(() => app.close());
  const post = (route, payload) => app.inject({ method: 'POST', url: `/api/${route}`, headers: apiHeaders, payload });
  const registered = await post('register', { ...signup, partner: baba });
  assert.equal(registered.statusCode, 201, registered.body);
  const password = 'partner-password';
  const login = () => post('login', { email: baba.email, password });
  assert.equal((await login()).statusCode, 401);
  assert.equal(db.tables.users[1].password_hash, null);
  assert.equal(messages.length, 1);
  const [{ email, purpose, token }] = messages;
  assert.equal(email, baba.email.toLowerCase());
  assert.equal(purpose, 'invite');
  assert.equal((await post('account/password/reset', { token, password })).statusCode, 400);
  assert.equal((await post('account/invitation/accept', { token, password })).statusCode, 204);
  assert.equal((await post('account/invitation/accept', { token, password })).statusCode, 400);
  const signedIn = await login();
  assert.equal(signedIn.statusCode, 200);
  const headers = sessionHeaders(signedIn);
  assert.equal((await app.inject({ url: '/api/children', headers })).statusCode, 403);
  assert.equal((await acceptConsent(app, headers)).statusCode, 204);
  assert.equal((await app.inject({ url: '/api/children', headers })).statusCode, 200);
});

test('password reset and change revoke sessions and preserve generic recovery responses', async (t) => {
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret', sendAccountMail });
  t.after(() => app.close());
  const post = (route, payload, headers = apiHeaders) =>
    app.inject({ method: 'POST', url: `/api/${route}`, headers, payload });
  const registered = await post('register', signup);
  const login = (password) => post('login', { email: signup.email, password });
  const second = await login(signup.password);
  const me = (response) => app.inject({ url: '/api/me', headers: sessionHeaders(response) });
  const unknown = await post('account/password/forgot', { email: 'unknown@example.com' });
  const known = await post('account/password/forgot', { email: signup.email });
  assert.equal(known.statusCode, 202);
  assert.equal(unknown.statusCode, known.statusCode);
  assert.equal(unknown.body, known.body);
  await new Promise(setImmediate);
  assert.equal(messages.length, 1);
  const [{ token, purpose }] = messages;
  assert.equal(purpose, 'reset');
  const newPassword = 'recovered-password';
  assert.equal((await post('account/password/reset', { token, password: newPassword })).statusCode, 204);
  assert.equal((await me(registered)).statusCode, 401);
  assert.equal((await me(second)).statusCode, 401);
  assert.equal((await login(signup.password)).statusCode, 401);
  const recovered = await login(newPassword);
  assert.equal(recovered.statusCode, 200);
  const change = (currentPassword) => post('account/password/change', {
    currentPassword, password: 'changed-password',
  }, sessionHeaders(recovered));
  assert.equal((await change(signup.password)).statusCode, 400);
  assert.equal((await me(recovered)).statusCode, 200);
  assert.equal((await change(newPassword)).statusCode, 204);
  assert.equal((await me(recovered)).statusCode, 401);
  assert.equal((await login('changed-password')).statusCode, 200);
});

test('an SMTP failure while resending preserves the previous invitation', async (t) => {
  const db = fakeDb();
  const messages = [];
  const app = buildApp({
    db, jwtSecret: 'test-secret', sendAccountMail: async (message) => {
      if (messages.length) throw new Error('SMTP unavailable');
      messages.push(message);
    },
  });
  t.after(() => app.close());
  const registered = await registrationRequests(app)({ ...signup, partner: baba });
  assert.equal(registered.statusCode, 201);
  db.tables.accountLinks[0].issuedAt = Date.now() - 120000;
  const resend = await app.inject({
    method: 'POST', url: '/api/account/invitation/resend', headers: sessionHeaders(registered),
  });
  assert.equal(resend.statusCode, 503);
  await acceptInvitation(app, messages[0].token);
});

test('cookie sessions expire, use current database identity and are revoked by logout', async (t) => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret', secureCookies: true });
  t.after(() => app.close());
  const register = () => app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: signup });
  const login = () => app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders,
    payload: { email: signup.email, password: signup.password } });
  const registered = await register();
  const signedIn = await login();
  assert.equal(registered.statusCode, 201);
  assert.equal(signedIn.statusCode, 200);
  const [cookie] = signedIn.cookies;
  assert.deepEqual(signedIn.json(), { email: 'a@b.com' });
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, 'Strict');
  assert.equal(cookie.secure, true);
  assert.equal(cookie.path, '/api');
  assert.equal(cookie.maxAge, 86400);
  const claims = app.jwt.decode(cookie.value);
  assert.equal(claims.exp - claims.iat, 86400);
  assert.equal(claims.familyId, undefined);

  const headers = { cookie: `${cookie.name}=${cookie.value}` };
  const me = (headers) => app.inject({ url: '/api/me', headers });
  assert.equal((await me({ authorization: `Bearer ${cookie.value}` })).statusCode, 401);
  const old = app.jwt.sign({ id: 1, email: 'a@b.com', familyId: 1 });
  assert.equal((await me({ cookie: `${cookie.name}=${old}` })).statusCode, 401);
  const expired = app.jwt.sign({ jti: claims.jti }, { expiresIn: -1 });
  assert.equal((await me({ cookie: `${cookie.name}=${expired}` })).statusCode, 401);

  db.tables.users[0].email = 'new@example.com';
  assert.deepEqual((await me(headers)).json(), { email: 'new@example.com', familyId: 1 });
  const logout = (headers) => app.inject({ method: 'POST', url: '/api/logout', headers });
  assert.equal((await logout(headers)).statusCode, 403);
  assert.equal((await me(headers)).statusCode, 200);
  const signedOut = await logout({ ...headers, ...apiHeaders });
  assert.equal(signedOut.statusCode, 204);
  assert.equal(signedOut.cookies[0].maxAge, 0);
  assert.equal((await me(headers)).statusCode, 401);

  const ownerHeaders = sessionHeaders(registered);
  assert.equal((await me(ownerHeaders)).statusCode, 200);
  db.tables.users.pop();
  assert.equal((await me(ownerHeaders)).statusCode, 401);
  assert.equal((await app.inject({ url: '/api/children', headers: ownerHeaders })).statusCode, 401);
});

function registrationRequests(app) {
  let client = 0;
  return (payload) => app.inject({
    method: 'POST',
    url: '/api/register',
    headers: apiHeaders,
    remoteAddress: `127.0.0.${++client}`,
    payload,
  });
}

test('auth requests are limited per route and client IP before validation', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const proxyIp = '192.0.2.10';
  const clientIp = '198.51.100.1';
  const otherIp = '198.51.100.2';
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret', trustProxy: proxyIp });
  t.after(() => app.close());

  const post = (route, remoteAddress, forwardedFor) => app.inject({
    method: 'POST',
    url: `/api/${route}`,
    remoteAddress,
    headers: { ...apiHeaders, 'x-forwarded-for': forwardedFor },
    payload: {},
  });
  const routes = ['login', 'register'];
  for (const route of routes) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal((await post(route, proxyIp, clientIp)).statusCode, 400);
    }
    const limited = await post(route, proxyIp, clientIp);
    assert.equal(limited.statusCode, 429);
    assert.equal(limited.headers['retry-after'], '60');
    assert.equal(limited.headers['cache-control'], 'no-store');
    assert.equal((await post(route, proxyIp, otherIp)).statusCode, 400);
    assert.equal((await post(route, clientIp, otherIp)).statusCode, 429);
  }

  t.mock.timers.tick(60_000);
  for (const route of routes) {
    assert.equal((await post(route, proxyIp, clientIp)).statusCode, 400);
  }

  const me = await app.inject({ url: '/api/me', remoteAddress: clientIp });
  assert.equal(me.statusCode, 401);
  assert.equal(me.headers['x-ratelimit-limit'], undefined);
});

test('login runs bcrypt for unknown emails too', async (t) => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  const compare = t.mock.method(bcrypt, 'compare');
  const res = await app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, payload: { email: 'nobody@b.com', password: 'password123' } });
  assert.equal(res.statusCode, 401);
  assert.equal(compare.mock.callCount(), 1);
});

test('register, login, me', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const body = { email: 'A@b.com', password: 'password123' };

  const reg = await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: signup });
  assert.equal(reg.statusCode, 201);
  assert.equal(db.tables.users[0].first_name, 'Ayşe');
  assert.equal(db.tables.users[0].role, 'anne');
  assert.equal(db.tables.users[0].birth_date, '1990-03-15');
  assert.deepEqual(db.tables.children.map((child) => child.development_goals), [[], []]);
  assert.deepEqual(db.tables.children.map((child) => child.assessment_completed), [false, false]);
  assert.equal(db.tables.users[0].daily_minutes, null);
  assert.ok(db.tables.users[0].consent_at instanceof Date);
  assert.equal(db.tables.users[0].consent_version, consent.consentVersion);
  assert.equal(db.tables.children.length, 2);
  assert.equal(db.tables.children[1].disability, 'İşitme');
  assert.equal(db.tables.children[1].disability_detail, 'İleri düzey');
  assert.equal(db.tables.children[0].disability_detail, null);
  assert.equal(db.tables.children[0].name, 'Can');
  assert.equal(db.tables.children[1].gender, 'kiz');
  assert.equal(db.tables.childInterests.length, 2);

  const dup = await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: { ...signup, email: 'a@b.com' } });
  assert.equal(dup.statusCode, 409);

  const bad = await app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, payload: { ...body, password: 'wrongpass1' } });
  assert.equal(bad.statusCode, 401);

  const short = await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: { ...signup, email: 'x@y.com', password: '123' } });
  assert.equal(short.statusCode, 400);

  const login = await app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, payload: body });
  assert.equal(login.statusCode, 200);

  const me = await app.inject({ url: '/api/me', headers: sessionHeaders(login) });
  assert.deepEqual(me.json(), { email: 'a@b.com', familyId: 1 });

  assert.equal((await app.inject({ url: '/api/me' })).statusCode, 401);
});

test('registration rolls back the family if the session cannot be saved', async (t) => {
  const db = fakeDb();
  const query = db.query;
  db.query = async (sql, params) => {
    if (sql.includes('INSERT INTO auth_sessions')) throw new Error('Session storage unavailable');
    return query(sql, params);
  };
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  t.after(() => app.close());
  const response = await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: signup });
  assert.equal(response.statusCode, 500);
  assert.equal(response.headers['set-cookie'], undefined);
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);
});

test('registration requires explicit acceptance and the version of the displayed documents', async (t) => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret', consentController: { version: 'test-2' } });
  t.after(() => app.close());
  const documents = await app.inject('/api/consent');
  assert.equal(documents.statusCode, 200);
  assert.equal(documents.json().version, 'test-2');
  const register = registrationRequests(app);

  for (const field of ['consent', 'termsAccepted']) {
    for (const invalid of [undefined, false, 'true', 1]) {
      assert.equal((await register({ ...signup, consentVersion: 'test-2', [field]: invalid })).statusCode, 400);
    }
  }
  assert.equal((await register({ ...signup, consentVersion: undefined })).statusCode, 400);
  assert.equal((await register(signup)).statusCode, 412);
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);
  assert.equal(db.tables.sessions.length, 0);
  assert.equal((await register({ ...signup, consentVersion: 'test-2' })).statusCode, 201);
  assert.equal(db.tables.users[0].consent_version, 'test-2');
});

test('register validates and stores development goals for each child', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (firstGoals, secondGoals) => app.inject({
    method: 'POST', url: '/api/register', headers: apiHeaders, payload: {
      ...signup,
      children: [
        { ...signup.children[0], developmentGoals: firstGoals },
        { ...signup.children[1], developmentGoals: secondGoals },
      ],
    },
  });

  assert.equal((await post(['Geçersiz hedef'])).statusCode, 400);
  assert.equal((await post([], ['Dil Gelişimi', 'Dil Gelişimi'])).statusCode, 400);
  assert.equal(db.tables.users.length, 0);

  const firstGoals = ['Bilişsel Gelişim', 'Dil Gelişimi', 'İnce Motor Gelişimi'];
  const secondGoals = ['Kaba Motor Gelişimi', 'Sosyal ve Duygusal Gelişim', 'Öz Bakım Becerileri'];
  assert.equal((await post(firstGoals, secondGoals)).statusCode, 201);
  assert.deepEqual(db.tables.children.map((child) => child.development_goals), [firstGoals, secondGoals]);
});

test('register accepts omitted family daily duration and validates legacy values', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const register = registrationRequests(app);
  const post = (dailyMinutes, patch = {}) => register({ ...signup, dailyMinutes, ...patch });

  for (const invalid of [null, false, true, '25', -1, 1.5, 1441]) {
    assert.equal((await post(invalid)).statusCode, 400, String(invalid));
  }
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);

  assert.equal((await post(0)).statusCode, 201);
  assert.equal((await post(1440, { email: 'family@example.com', partner: baba })).statusCode, 201);
  assert.equal((await register({ ...signup, email: 'new-family@example.com', partner: { ...baba, email: 'new-partner@example.com' } })).statusCode, 201);
  assert.deepEqual(db.tables.users.map((user) => user.daily_minutes), [0, 1440, null, null, null]);
  assert.equal(db.tables.children.length, 6);
});

test('register rejects bad onboarding data and rolls back', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = registrationRequests(app);

  assert.equal((await post({ ...signup, firstName: '   ' })).statusCode, 400);
  assert.equal((await post({ ...signup, role: undefined })).statusCode, 400);
  assert.equal((await post({ ...signup, role: 'teyze' })).statusCode, 400);
  assert.equal((await post({ ...signup, birthDate: undefined })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], school: 'lise' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], birthDate: '2020-02-30' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], disability: 'serbest metin' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[1], disabilityDetail: 'serbest metin' }] })).statusCode, 400);
  // a detail of another disability, or with no disability
  assert.equal((await post({ ...signup, children: [{ ...signup.children[1], disabilityDetail: 'Hiç görmüyor' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], disabilityDetail: 'İleri düzey' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], name: ' ' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], gender: 'x' }] })).statusCode, 400);

  const unknown = await post({
    ...signup,
    children: [signup.children[0], { ...signup.children[1], interests: [99] }],
  });
  assert.equal(unknown.statusCode, 400);
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);
  assert.equal(db.tables.childInterests.length, 0);
});

test('disability detail is edited with its disability', async (t) => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret', now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const cookie = sessionCookie(await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: signup }));
  const patch = (payload) => app.inject({ method: 'PATCH', url: '/api/profile/children/2', payload, headers: { ...apiHeaders, cookie } });
  const stored = () => db.tables.children[1];

  assert.equal((await patch({ disabilityDetail: 'Hafif ya da orta düzey' })).statusCode, 200);
  assert.equal(stored().disability_detail, 'Hafif ya da orta düzey');
  assert.equal((await patch({ disabilityDetail: 'Az görüyor' })).statusCode, 400);
  assert.equal(stored().disability_detail, 'Hafif ya da orta düzey');
  // the old detail does not fit the new disability
  assert.equal((await patch({ disability: 'Görme' })).statusCode, 200);
  assert.deepEqual([stored().disability, stored().disability_detail], ['Görme', null]);
  assert.equal((await patch({ disability: 'Öğrenme güçlüğü', disabilityDetail: 'Okuma (disleksi)' })).statusCode, 200);
  assert.equal(stored().disability_detail, 'Okuma (disleksi)');
  assert.equal((await patch({ disability: 'Down sendromu', disabilityDetail: 'Okuma (disleksi)' })).statusCode, 400);
  assert.equal((await patch({ disabilityDetail: null })).statusCode, 200);
  assert.equal(stored().disability_detail, null);
});

const baba = { email: 'Baba@b.com', firstName: ' Mehmet ', lastName: 'Yılmaz', birthDate: '1988-07-01', interests: [2] };
const partnerCredentials = { email: baba.email, password: 'password456' };
async function acceptInvitation(app, token) {
  const accepted = await app.inject({
    method: 'POST', url: '/api/account/invitation/accept', headers: apiHeaders,
    payload: { token, password: partnerCredentials.password },
  });
  assert.equal(accepted.statusCode, 204, accepted.body);
}

test('parents can edit their own profile and their shared children', async (t) => {
  const db = fakeDb();
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db, jwtSecret: 'test-secret', sendAccountMail, now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const request = (method, url, payload, cookie) => app.inject({
    method, url, payload, headers: { ...apiHeaders, ...(cookie && { cookie }) },
  });
  const registered = await request('POST', '/api/register', { ...signup, partner: baba });
  assert.equal(registered.statusCode, 201);
  const owner = sessionCookie(registered);
  await acceptInvitation(app, messages[0].token);
  const partner = sessionCookie(await request('POST', '/api/login', partnerCredentials));
  assert.equal((await request('POST', '/api/consent', consent, partner)).statusCode, 204);
  assert.equal((await request('GET', '/api/profile')).statusCode, 401);
  const profile = await request('GET', '/api/profile', undefined, partner);
  assert.equal(profile.statusCode, 200);
  assert.equal(profile.headers['cache-control'], 'no-store');
  assert.deepEqual(profile.json().parent, {
    email: 'baba@b.com', firstName: 'Mehmet', lastName: 'Yılmaz',
    birthDate: '1988-07-01', role: 'baba', interests: [2],
  });
  assert.deepEqual(profile.json().children[0], { id: 1, ...signup.children[0], name: 'Can', disabilityDetail: null });
  assert.deepEqual(profile.json().materials, signup.materials);

  // materials belong to the family: the partner edits the owner's row
  const materials = (payload) => request('PUT', '/api/profile/materials', payload, partner);
  assert.equal((await materials({ materials: ['Uçan halı'] })).statusCode, 400);
  assert.equal((await materials({})).statusCode, 400);
  const savedMaterials = await materials({ materials: ['Top'] });
  assert.equal(savedMaterials.statusCode, 200);
  assert.deepEqual(savedMaterials.json(), { materials: ['Top'] });
  assert.deepEqual(db.tables.users[0].materials, ['Top']);
  assert.deepEqual((await request('GET', '/api/profile', undefined, owner)).json().materials, ['Top']);

  const updatedParent = await request('PATCH', '/api/profile', { firstName: ' Murat ', interests: [] }, partner);
  assert.equal(updatedParent.statusCode, 200);
  assert.equal(updatedParent.json().firstName, 'Murat');
  assert.deepEqual(updatedParent.json().interests, []);
  assert.equal(db.tables.users[0].first_name, signup.firstName.trim());

  const childUrl = '/api/profile/children/1';
  db.tables.children[0].assessment_completed = true;
  db.tables.children[0].development_goals = ['Kaba Motor Gelişimi'];
  const valid = await request('PATCH', childUrl, { name: 'Deniz', birthDate: '2020-12-19', school: null, interests: [2] }, partner);
  assert.equal(valid.statusCode, 200);
  assert.equal(valid.json().age, 6);
  assert.equal(valid.json().name, 'Deniz');
  assert.equal(valid.json().assessmentCompleted, true);
  assert.deepEqual(valid.json().developmentGoals, ['Kaba Motor Gelişimi']);
  const saved = (await request('GET', '/api/profile', undefined, owner)).json().children[0];
  assert.equal(saved.school, null);
  assert.deepEqual(saved.interests, [2]);

  assert.equal((await request('PATCH', childUrl, { birthDate: '2026-12-20' }, owner)).statusCode, 400);
  assert.equal((await request('PATCH', '/api/profile', { birthDate: '2008-12-18' }, owner)).statusCode, 400);
  assert.equal((await request('PATCH', childUrl, { name: 'Ada', interests: [99] }, owner)).statusCode, 400);
  assert.deepEqual((await request('GET', '/api/profile', undefined, owner)).json().children[0], saved);
  const guarded = await request('PATCH', childUrl, { id: 2, user_id: 99, name: ' Deniz ' }, owner);
  assert.equal(guarded.statusCode, 200);
  assert.equal(guarded.json().id, 1);
  assert.equal(db.tables.children[1].name, signup.children[1].name);

  const other = sessionCookie(await request('POST', '/api/register', { ...signup, email: 'other@example.com' }));
  assert.equal((await request('PATCH', childUrl, { name: 'Ada' }, other)).statusCode, 404);
});

test('a parent registered alone can add the other parent from the profile', async (t) => {
  const db = fakeDb();
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db, jwtSecret: 'test-secret', sendAccountMail, now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const request = (method, url, payload, cookie) => app.inject({
    method, url, payload, headers: { ...apiHeaders, ...(cookie && { cookie }) },
  });
  const owner = sessionCookie(await request('POST', '/api/register', signup));
  assert.equal((await request('GET', '/api/profile', undefined, owner)).json().partner, null);
  const add = (patch) => request('POST', '/api/profile/partner', { ...baba, ...patch }, owner);

  assert.equal((await request('POST', '/api/profile/partner', baba)).statusCode, 401);
  assert.equal((await add({ birthDate: '2010-01-01' })).statusCode, 400);
  assert.equal((await add({ email: signup.email })).statusCode, 409);
  assert.equal((await add({ interests: [99] })).statusCode, 400);
  assert.equal(db.tables.users.length, 1);

  const added = await add();
  assert.equal(added.statusCode, 201);
  const partner = { email: 'baba@b.com', firstName: 'Mehmet', lastName: 'Yılmaz', role: 'baba', invitationPending: true };
  assert.deepEqual(added.json(), partner);
  assert.deepEqual((await request('GET', '/api/profile', undefined, owner)).json().partner, partner);
  assert.equal((await add({ email: 'third@b.com' })).statusCode, 409);

  await acceptInvitation(app, messages[0].token);
  assert.equal((await request('GET', '/api/profile', undefined, owner)).json().partner.invitationPending, false);
  const login = await request('POST', '/api/login', partnerCredentials);
  assert.equal(login.statusCode, 200);
  assert.deepEqual(login.json(), { email: 'baba@b.com', consentRequired: true });
  assert.equal((await request('GET', '/api/profile', undefined, sessionCookie(login))).statusCode, 403);
  assert.equal((await request('POST', '/api/consent', consent, sessionCookie(login))).statusCode, 204);
  const shared = (await request('GET', '/api/profile', undefined, sessionCookie(login))).json();
  assert.equal(shared.partner.email, 'a@b.com');
  assert.equal(shared.children.length, signup.children.length);
});

test('profile patches preserve missing fields on legacy accounts and children', async (t) => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret', now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const registered = await app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload: signup });
  assert.equal(registered.statusCode, 201);
  Object.assign(db.tables.users[0], { first_name: null, birth_date: null, role: null, consent_at: null, consent_version: null });
  Object.assign(db.tables.children[0], { name: null, gender: null, birth_date: '2006-12-19' });
  const headers = sessionHeaders(registered);
  const parent = await app.inject({ method: 'PATCH', url: '/api/profile', headers, payload: { lastName: 'Demir' } });
  assert.equal(parent.statusCode, 200);
  assert.equal(parent.json().birthDate, null);
  assert.equal(parent.json().role, null);
  const child = await app.inject({ method: 'PATCH', url: '/api/profile/children/1', headers, payload: { name: 'Can' } });
  assert.equal(child.statusCode, 200);
  assert.equal(child.json().age, 20);
  assert.equal(db.tables.children[0].gender, null);
});

test('family account: partner logs in and shares the owner family', async (t) => {
  const db = fakeDb();
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db, jwtSecret: 'test-secret', sendAccountMail });
  t.after(() => app.close());
  const register = registrationRequests(app);
  const post = (patch, email = 'a@b.com') => register({ ...signup, email, partner: { ...baba, ...patch } });

  assert.equal((await post({ email: 'A@B.com' })).statusCode, 400);
  assert.equal((await post({ firstName: ' ' })).statusCode, 400);
  assert.equal((await post({ birthDate: undefined })).statusCode, 400);
  assert.equal((await post({ interests: undefined })).statusCode, 400);
  const registered = await post(consent);
  assert.equal(registered.statusCode, 201);
  assert.deepEqual(db.tables.users[1], {
    id: 2, email: 'baba@b.com', password_hash: null, email_verified_at: null, first_name: 'Mehmet', last_name: 'Yılmaz',
    birth_date: '1988-07-01', role: 'baba', materials: [], family_id: 1, daily_minutes: null, consent_at: null, consent_version: null,
  });
  assert.deepEqual(db.tables.userInterests, [{ user_id: 1, interest_id: 1 }, { user_id: 2, interest_id: 2 }]);
  assert.equal(db.tables.children.length, 2);

  const taken = await post({}, 'yeni@b.com');
  assert.equal(taken.statusCode, 409);
  assert.equal(db.tables.users.length, 2);

  await acceptInvitation(app, messages[0].token);
  const login = await app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, payload: partnerCredentials });
  assert.equal(login.statusCode, 200);
  assert.deepEqual(login.json(), { email: 'baba@b.com', consentRequired: true });
  const owner = db.tables.users[0];
  const partner = db.tables.users[1];
  assert.equal(partner.consent_at, null);
  assert.equal(partner.consent_version, null);
  const headers = sessionHeaders(login);
  assert.deepEqual((await app.inject({ url: '/api/me', headers })).json(), login.json());
  assert.equal((await app.inject({ url: '/api/children', headers })).statusCode, 403);
  assert.equal((await acceptConsent(app, apiHeaders)).statusCode, 401);
  assert.equal((await acceptConsent(app, sessionHeaders(registered))).statusCode, 403);
  assert.equal((await acceptConsent(app, headers, { ...consent, consent: false })).statusCode, 400);
  assert.equal((await acceptConsent(app, headers, { ...consent, consentVersion: 'old' })).statusCode, 412);
  assert.equal(partner.consent_at, null);
  const ownerConsentAt = owner.consent_at;
  assert.equal((await acceptConsent(app, headers)).statusCode, 204);
  assert.equal(owner.consent_at, ownerConsentAt);
  assert.equal(partner.consent_version, consent.consentVersion);
  const partnerConsentAt = partner.consent_at;
  assert.ok(partnerConsentAt instanceof Date);
  assert.equal((await acceptConsent(app, headers)).statusCode, 204);
  assert.equal(partner.consent_at, partnerConsentAt);
  const me = await app.inject({ url: '/api/me', headers: sessionHeaders(login) });
  assert.deepEqual(me.json(), { email: 'baba@b.com', familyId: 1 });
});

test('register rejects nonsense input', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const register = registrationRequests(app);
  const post = (payload) => register({ ...signup, ...payload });
  const child = (patch) => ({ children: [{ ...signup.children[0], ...patch }] });
  const partner = { ...baba, firstName: 'Mehmet', interests: [] };

  for (const firstName of ['123', '!!!', 'Ali3', '-Ali', '<script>'])
    assert.equal((await post({ firstName })).statusCode, 400, firstName);
  assert.equal((await post({ lastName: '42' })).statusCode, 400);
  assert.equal((await post(child({ name: '😀' }))).statusCode, 400);
  assert.equal((await post({ partner: { ...partner, firstName: '007' } })).statusCode, 400);
  assert.equal((await post({ firstName: 'x'.repeat(51) })).statusCode, 400);
  assert.equal((await post({ email: 'not-an-email' })).statusCode, 400);

  assert.equal((await post({ birthDate: '2099-01-01' })).statusCode, 400); // future
  assert.equal((await post({ birthDate: '2020-01-01' })).statusCode, 400); // 6 years old parent
  assert.equal((await post({ birthDate: '1800-01-01' })).statusCode, 400);
  assert.equal((await post({ partner: { ...partner, birthDate: '2015-01-01' } })).statusCode, 400);
  assert.equal((await post(child({ birthDate: '2099-01-01' }))).statusCode, 400);
  assert.equal((await post(child({ birthDate: '1995-01-01' }))).statusCode, 400); // grown up "child"
  assert.equal((await post(child({ birthDate: '1999-01-01' }))).statusCode, 400); // parent 9 years older

  assert.equal((await post({ materials: ['Uzay gemisi'] })).statusCode, 400);
  assert.equal((await post({ materials: [''] })).statusCode, 400);
  assert.equal(db.tables.users.length, 0);

  // names with Turkish letters, apostrophes, hyphens and dots are fine
  assert.equal((await post({ firstName: "Ömer Çağrı", lastName: "O'Neil-Şahin", partner: { ...partner, firstName: 'M.', lastName: 'S\u0327en' } })).statusCode, 201);
});

test('interests list', async () => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  const res = await app.inject({ url: '/api/interests' });
  assert.deepEqual(res.json(), [{ id: 1, name: 'Müzik', icon: '🎵' }, { id: 2, name: 'Resim', icon: '🎨' }]);
});

test('materials list', async () => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  const res = await app.inject({ url: '/api/materials' });
  assert.deepEqual(res.json(), [{ id: 1, name: 'Top', icon: '⚽' }, { id: 2, name: 'Oyun hamuru', icon: '🟣' }]);
});

const assessmentAnswers = [2, 1, 2, 0, null, null, 1, 1, null, 1, 0, null];
const expectedRecommendations = {
  'Bilişsel Gelişim': 'priority',
  'Dil Gelişimi': 'recommended',
  'İnce Motor Gelişimi': 'provisional',
  'Sosyal ve Duygusal Gelişim': 'observe',
  'Öz Bakım Becerileri': 'observe',
};

test('assessment preview distinguishes priority, recommendation and missing observations without exposing scores', async (t) => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  t.after(() => app.close());
  const preview = (answers) => app.inject({
    method: 'POST', url: '/api/development-assessment/preview', payload: { answers },
  });
  assert.equal((await preview(assessmentAnswers.slice(1))).statusCode, 400);
  assert.equal((await preview(['2', ...assessmentAnswers.slice(1)])).statusCode, 400);
  assert.equal((await preview([3, ...assessmentAnswers.slice(1)])).statusCode, 400);
  const response = await preview(assessmentAnswers);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { recommendations: expectedRecommendations });
});

test('the activity program preview route has been removed', async (t) => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  t.after(() => app.close());
  const response = await app.inject({
    method: 'POST', url: '/api/development-program/preview', payload: { age: 5, developmentGoals: [] },
  });
  assert.equal(response.statusCode, 404);
});

test('registration and retakes persist completion and parent goals per child without assessment results', async (t) => {
  const db = fakeDb();
  const { messages, sendAccountMail } = captureAccountMail();
  const app = buildApp({ db, jwtSecret: 'test-secret', sendAccountMail, now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const register = (payload) => app.inject({ method: 'POST', url: '/api/register', headers: apiHeaders, payload });
  const selectedGoal = 'Kaba Motor Gelişimi';
  const children = [
    { ...signup.children[0], birthDate: '2008-12-19', developmentAnswers: assessmentAnswers, developmentGoals: [selectedGoal] },
    { ...signup.children[1], birthDate: '2026-12-19', developmentAnswers: Array(12).fill(0) },
  ];
  const registration = await register({ ...signup, children, partner: baba });
  assert.equal(registration.statusCode, 201);
  const headers = sessionHeaders(registration);
  const [first, second] = db.tables.children;
  assert.ok(!Object.hasOwn(first, 'development_assessment'));
  assert.deepEqual(first.development_goals, [selectedGoal]);
  assert.deepEqual(second.development_goals, []);
  const profiles = () => app.inject({ url: '/api/children', headers });
  const profileResponse = await profiles();
  assert.equal(profileResponse.statusCode, 200);
  const [older, younger] = profileResponse.json();
  assert.deepEqual(older, {
    id: first.id, name: first.name, age: 18, assessmentCompleted: true, developmentGoals: [selectedGoal], learned: [],
  });
  assert.deepEqual(younger, {
    id: second.id, name: second.name, age: 0, assessmentCompleted: true, developmentGoals: [], learned: [],
  });

  const retake = (auth, answers = Array(12).fill(null)) => app.inject({
    method: 'PUT', url: '/api/children/1/development-assessment', headers: auth,
    payload: { answers, developmentGoals: [] },
  });
  assert.equal((await retake({})).statusCode, 401);
  const other = await register({ ...signup, email: 'other@example.com' });
  assert.equal(other.statusCode, 201);
  const otherHeaders = sessionHeaders(other);
  assert.equal((await retake(otherHeaders)).statusCode, 404);
  const otherProfiles = () => app.inject({ url: '/api/children', headers: otherHeaders });
  const otherProfileResponse = await otherProfiles();
  assert.equal(otherProfileResponse.statusCode, 200);
  const [untested] = otherProfileResponse.json();
  assert.equal(untested.assessmentCompleted, false);
  const firstAssessment = await app.inject({
    method: 'PUT', url: `/api/children/${untested.id}/development-assessment`, headers: otherHeaders,
    payload: { answers: Array(12).fill(null), developmentGoals: [] },
  });
  assert.equal(firstAssessment.statusCode, 200);
  assert.deepEqual(firstAssessment.json(), { ...untested, assessmentCompleted: true });
  assert.deepEqual((await otherProfiles()).json()[0], firstAssessment.json());
  assert.equal((await retake(headers, Array(12).fill(false))).statusCode, 400);
  await acceptInvitation(app, messages[0].token);
  const partner = await app.inject({
    method: 'POST', url: '/api/login', headers: apiHeaders, payload: partnerCredentials,
  });
  assert.equal(partner.statusCode, 200);
  const partnerHeaders = sessionHeaders(partner);
  assert.equal((await acceptConsent(app, partnerHeaders)).statusCode, 204);
  assert.deepEqual((await app.inject({ url: '/api/children', headers: partnerHeaders })).json(), [older, younger]);
  const saved = await retake(partnerHeaders);
  assert.equal(saved.statusCode, 200);
  assert.deepEqual(saved.json(), { ...older, developmentGoals: [] });
  assert.deepEqual(first.development_goals, []);
  assert.ok(!Object.hasOwn(first, 'development_assessment'));
  assert.deepEqual((await profiles()).json(), [saved.json(), younger]);
});
