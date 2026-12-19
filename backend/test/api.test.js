import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { fakeDb } from './support/fake-db.js';

const signup = {
  email: 'A@b.com',
  password: 'password123',
  firstName: ' Ayşe ',
  lastName: 'Yılmaz',
  role: 'anne',
  birthDate: '1990-03-15',
  interests: [1],
  materials: ['Oyun hamuru'],
  dailyMinutes: 25,
  children: [
    { name: ' Can ', gender: 'erkek', birthDate: '2020-05-01', school: 'anaokulu', disability: null, interests: [1, 2] },
    { name: 'Ela', gender: 'kiz', birthDate: '2017-09-10', school: null, disability: 'İşitme', interests: [] },
  ],
};

test('register, login, me', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const body = { email: 'A@b.com', password: 'password123' };

  const reg = await app.inject({ method: 'POST', url: '/api/register', payload: signup });
  assert.equal(reg.statusCode, 201);
  assert.equal(db.tables.users[0].first_name, 'Ayşe');
  assert.equal(db.tables.users[0].role, 'anne');
  assert.equal(db.tables.users[0].birth_date, '1990-03-15');
  assert.deepEqual(db.tables.children.map((child) => child.development_goals), [[], []]);
  assert.deepEqual(db.tables.children.map((child) => child.assessment_completed), [false, false]);
  assert.equal(db.tables.users[0].daily_minutes, 25);
  assert.equal(db.tables.children.length, 2);
  assert.equal(db.tables.children[1].disability, 'İşitme');
  assert.equal(db.tables.children[0].name, 'Can');
  assert.equal(db.tables.children[1].gender, 'kiz');
  assert.equal(db.tables.childInterests.length, 2);

  const dup = await app.inject({ method: 'POST', url: '/api/register', payload: { ...signup, email: 'a@b.com' } });
  assert.equal(dup.statusCode, 409);

  const bad = await app.inject({ method: 'POST', url: '/api/login', payload: { ...body, password: 'wrongpass1' } });
  assert.equal(bad.statusCode, 401);

  const short = await app.inject({ method: 'POST', url: '/api/register', payload: { ...signup, email: 'x@y.com', password: '123' } });
  assert.equal(short.statusCode, 400);

  const login = await app.inject({ method: 'POST', url: '/api/login', payload: body });
  assert.equal(login.statusCode, 200);

  const me = await app.inject({ url: '/api/me', headers: { authorization: `Bearer ${login.json().token}` } });
  assert.deepEqual(me.json(), { email: 'a@b.com', familyId: 1 });

  assert.equal((await app.inject({ url: '/api/me' })).statusCode, 401);
});

test('register validates and stores development goals for each child', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (firstGoals, secondGoals) => app.inject({
    method: 'POST', url: '/api/register', payload: {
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

test('register requires one family daily duration and accepts the daily limits', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (dailyMinutes, patch = {}) => app.inject({
    method: 'POST', url: '/api/register', payload: { ...signup, dailyMinutes, ...patch },
  });

  for (const invalid of [undefined, null, false, true, '25', -1, 1.5, 1441]) {
    assert.equal((await post(invalid)).statusCode, 400, String(invalid));
  }
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);

  assert.equal((await post(0)).statusCode, 201);
  assert.equal((await post(1440, { email: 'family@example.com', partner: baba })).statusCode, 201);
  assert.deepEqual(db.tables.users.map((user) => user.daily_minutes), [0, 1440, null]);
  assert.equal(db.tables.children.length, 4);
});

test('register rejects bad onboarding data and rolls back', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (payload) => app.inject({ method: 'POST', url: '/api/register', payload });

  assert.equal((await post({ ...signup, firstName: '   ' })).statusCode, 400);
  assert.equal((await post({ ...signup, role: undefined })).statusCode, 400);
  assert.equal((await post({ ...signup, role: 'teyze' })).statusCode, 400);
  assert.equal((await post({ ...signup, birthDate: undefined })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], school: 'lise' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], birthDate: '2020-02-30' }] })).statusCode, 400);
  assert.equal((await post({ ...signup, children: [{ ...signup.children[0], disability: 'serbest metin' }] })).statusCode, 400);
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

const baba = { email: 'Baba@b.com', password: 'password456', firstName: ' Mehmet ', lastName: 'Yılmaz', birthDate: '1988-07-01', interests: [2] };

test('family account: partner logs in and shares the owner family', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (patch, email = 'a@b.com') => app.inject({ method: 'POST', url: '/api/register', payload: { ...signup, email, partner: { ...baba, ...patch } } });

  assert.equal((await post({ email: 'A@B.com' })).statusCode, 400);
  assert.equal((await post({ password: '123' })).statusCode, 400);
  assert.equal((await post({ firstName: ' ' })).statusCode, 400);
  assert.equal((await post({ birthDate: undefined })).statusCode, 400);
  assert.equal((await post({ interests: undefined })).statusCode, 400);
  assert.equal((await post({})).statusCode, 201);
  assert.deepEqual(db.tables.users[1], {
    id: 2, email: 'baba@b.com', password_hash: db.tables.users[1].password_hash, first_name: 'Mehmet', last_name: 'Yılmaz',
    birth_date: '1988-07-01', role: 'baba', materials: [], family_id: 1, daily_minutes: null,
  });
  assert.deepEqual(db.tables.userInterests, [{ user_id: 1, interest_id: 1 }, { user_id: 2, interest_id: 2 }]);
  assert.equal(db.tables.children.length, 2);

  const taken = await post({}, 'yeni@b.com');
  assert.equal(taken.statusCode, 409);
  assert.equal(db.tables.users.length, 2);

  const login = await app.inject({ method: 'POST', url: '/api/login', payload: { email: 'baba@b.com', password: 'password456' } });
  assert.equal(login.statusCode, 200);
  const me = await app.inject({ url: '/api/me', headers: { authorization: `Bearer ${login.json().token}` } });
  assert.deepEqual(me.json(), { email: 'baba@b.com', familyId: 1 });
});

test('register rejects nonsense input', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (payload) => app.inject({ method: 'POST', url: '/api/register', payload: { ...signup, ...payload } });
  const child = (patch) => ({ children: [{ ...signup.children[0], ...patch }] });
  const partner = { email: 'baba@b.com', password: 'password456', firstName: 'Mehmet', lastName: 'Yılmaz', birthDate: '1988-07-01', interests: [] };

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
  const app = buildApp({ db, jwtSecret: 'test-secret', now: () => new Date('2026-12-19T12:00:00Z') });
  t.after(() => app.close());
  const register = (payload) => app.inject({ method: 'POST', url: '/api/register', payload });
  const selectedGoal = 'Kaba Motor Gelişimi';
  const children = [
    { ...signup.children[0], birthDate: '2008-12-19', developmentAnswers: assessmentAnswers, developmentGoals: [selectedGoal] },
    { ...signup.children[1], birthDate: '2026-12-19', developmentAnswers: Array(12).fill(0) },
  ];
  const registration = await register({ ...signup, children, partner: baba });
  assert.equal(registration.statusCode, 201);
  const headers = { authorization: `Bearer ${registration.json().token}` };
  const [first, second] = db.tables.children;
  assert.ok(!Object.hasOwn(first, 'development_assessment'));
  assert.deepEqual(first.development_goals, [selectedGoal]);
  assert.deepEqual(second.development_goals, []);
  const profiles = () => app.inject({ url: '/api/children', headers });
  const profileResponse = await profiles();
  assert.equal(profileResponse.statusCode, 200);
  const [older, younger] = profileResponse.json();
  assert.deepEqual(older, {
    id: first.id, name: first.name, age: 18, assessmentCompleted: true, developmentGoals: [selectedGoal],
  });
  assert.deepEqual(younger, {
    id: second.id, name: second.name, age: 0, assessmentCompleted: true, developmentGoals: [],
  });

  const retake = (auth, answers = Array(12).fill(null)) => app.inject({
    method: 'PUT', url: '/api/children/1/development-assessment', headers: auth,
    payload: { answers, developmentGoals: [] },
  });
  assert.equal((await retake({})).statusCode, 401);
  const other = await register({ ...signup, email: 'other@example.com' });
  assert.equal(other.statusCode, 201);
  const otherHeaders = { authorization: `Bearer ${other.json().token}` };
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
  const partner = await app.inject({
    method: 'POST', url: '/api/login', payload: { email: baba.email, password: baba.password },
  });
  assert.equal(partner.statusCode, 200);
  const partnerHeaders = { authorization: `Bearer ${partner.json().token}` };
  assert.deepEqual((await app.inject({ url: '/api/children', headers: partnerHeaders })).json(), [older, younger]);
  const saved = await retake(partnerHeaders);
  assert.equal(saved.statusCode, 200);
  assert.deepEqual(saved.json(), { ...older, developmentGoals: [] });
  assert.deepEqual(first.development_goals, []);
  assert.ok(!Object.hasOwn(first, 'development_assessment'));
  assert.deepEqual((await profiles()).json(), [saved.json(), younger]);
});
