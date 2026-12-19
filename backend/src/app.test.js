import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp, implausibleDates } from './app.js';

// In-memory stand-in for the queries the app runs.
function fakeDb() {
  const t = { users: [], userInterests: [], children: [], childInterests: [] };
  const interests = [{ id: 1, name: 'Müzik', icon: '🎵' }, { id: 2, name: 'Resim', icon: '🎨' }];
  const materials = [{ id: 1, name: 'Top', icon: '⚽' }, { id: 2, name: 'Oyun hamuru', icon: '🟣' }];
  const fkCheck = (ids) => {
    if (ids.some((id) => !interests.find((i) => i.id === id))) throw Object.assign(new Error('fk'), { code: '23503' });
  };
  let snapshot;
  const db = {
    tables: t,
    async query(sql, params = []) {
      if (sql === 'BEGIN') snapshot = structuredClone(t);
      else if (sql === 'ROLLBACK') Object.assign(t, snapshot);
      else if (sql.startsWith('SELECT id, name, icon FROM interests')) return { rows: interests };
      else if (sql.startsWith('SELECT id, name, icon FROM materials')) return { rows: materials };
      else if (sql.startsWith('SELECT count(*)::int AS n FROM materials'))
        return { rows: [{ n: materials.filter((m) => params[0].includes(m.name)).length }] };
      else if (sql.includes('INSERT INTO users')) {
        const [email, password_hash, first_name, last_name, birth_date, role, materials, family_id] = params;
        if (t.users.find((u) => u.email === email)) return { rows: [] };
        const id = t.users.length + 1;
        t.users.push({ id, email, password_hash, first_name, last_name, birth_date, role, materials, family_id });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO user_interests')) {
        fkCheck(params[1]);
        t.userInterests.push(...params[1].map((interest_id) => ({ user_id: params[0], interest_id })));
      } else if (sql.startsWith('INSERT INTO children')) {
        const [user_id, name, gender, birth_date, school, disability, development_goals] = params;
        const id = t.children.length + 1;
        t.children.push({ id, user_id, name, gender, birth_date, school, disability, development_goals });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO child_interests')) {
        fkCheck(params[1]);
        t.childInterests.push(...params[1].map((interest_id) => ({ child_id: params[0], interest_id })));
      } else if (sql.startsWith('SELECT id, password_hash')) {
        return { rows: t.users.filter((u) => u.email === params[0]).map((u) => ({ ...u, family_id: u.family_id ?? u.id })) };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: db.query, release() {} };
    },
  };
  return db;
}

const signup = {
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

  const unknown = await post({ ...signup, children: [{ ...signup.children[0], interests: [99] }] });
  assert.equal(unknown.statusCode, 400);
  assert.equal(db.tables.users.length, 0);
  assert.equal(db.tables.children.length, 0);
});

test('family account: partner logs in and shares the owner family', async () => {
  const db = fakeDb();
  const app = buildApp({ db, jwtSecret: 'test-secret' });
  const post = (patch, email = 'a@b.com') => app.inject({ method: 'POST', url: '/api/register', payload: { ...signup, email, partner: { ...baba, ...patch } } });
  const baba = { email: 'Baba@b.com', password: 'password456', firstName: ' Mehmet ', lastName: 'Yılmaz', birthDate: '1988-07-01', interests: [2] };

  assert.equal((await post({ email: 'A@B.com' })).statusCode, 400);
  assert.equal((await post({ password: '123' })).statusCode, 400);
  assert.equal((await post({ firstName: ' ' })).statusCode, 400);
  assert.equal((await post({ birthDate: undefined })).statusCode, 400);
  assert.equal((await post({ interests: undefined })).statusCode, 400);
  assert.equal((await post({})).statusCode, 201);
  assert.deepEqual(db.tables.users[1], {
    id: 2, email: 'baba@b.com', password_hash: db.tables.users[1].password_hash, first_name: 'Mehmet', last_name: 'Yılmaz',
    birth_date: '1988-07-01', role: 'baba', materials: [], family_id: 1,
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
