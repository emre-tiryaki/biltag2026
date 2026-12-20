// Weekly plan against a real PostgreSQL. Runs only when TEST_DATABASE_URL is set, e.g.
// TEST_DATABASE_URL=postgres://postgres:test@localhost:55432/postgres npm test
// Each run migrates into its own throwaway schema and drops it afterwards.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { buildApp } from '../src/app.js';
import { migrate } from '../src/db/migrate.js';
import { DEVELOPMENT_GOALS } from '../src/modules/development/domain.js';
import { DISABILITIES, DISABILITY_DETAILS } from '../src/modules/children/schemas.js';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && 'TEST_DATABASE_URL not set';

const COG = 'Bilişsel Gelişim';
const LANG = 'Dil Gelişimi';
const GROSS = 'Kaba Motor Gelişimi';
const SELF = 'Öz Bakım Becerileri';

const schema = `plans_test_${process.pid}`;
let pool;
let app;
let seed;
let clock;
const prompts = [];
const logs = [];
const accountMessages = new Map();
let geminiReply;
const setToday = (date) => { clock = new Date(`${date}T09:00:00Z`); };
const days = (...domains) => domains.map(([domain, difficulty]) => ({ domain, difficulty, reason: `${domain} için` }));
const replyWith = (planDays) => { geminiReply = async () => JSON.stringify({ days: planDays }); };

// A controlled pool so each hard rule has an activity that breaks only that rule.
const FIXTURES = [
  // title, domain, difficulty, min_age, max_age, materials, interests, disabilities { name: note }
  ['dil-hamur', LANG, 1, 3, 6, ['Oyun hamuru'], [], {}],
  ['dil-top', LANG, 3, 3, 6, ['Top'], ['Müzik'], {}], // Top is not at home
  ['dil-buyuk', LANG, 3, 5, 6, [], ['Müzik'], {}], // above a 4-year-old's age
  ['dil-muzik', LANG, 3, 3, 6, [], ['Müzik'], {}],
  ['dil-sessiz', LANG, 3, 3, 6, [], [], {}],
  ['kaba-isitme', GROSS, 2, 3, 6, [], [], { İşitme: 'Hareketi göstererek anlatın.' }],
  ['kaba-genel', GROSS, 2, 3, 6, [], [], {}],
  ['bilis-gorme', COG, 1, 3, 6, [], [], { Görme: null }],
];

async function loadFixtures(q) {
  await q.query('DELETE FROM activities');
  for (const [title, domain, difficulty, minAge, maxAge, materials, interests, disabilities] of FIXTURES) {
    const { rows } = await q.query(
      `INSERT INTO activities (title, domain, difficulty, min_age, max_age, instructions, materials, interests)
       VALUES ($1, $2, $3, $4, $5, 'Talimat', $6, $7) RETURNING id`,
      [title, domain, difficulty, minAge, maxAge, materials, interests],
    );
    for (const [disability, note] of Object.entries(disabilities))
      await q.query('INSERT INTO activity_disabilities VALUES ($1, $2, $3)', [rows[0].id, disability, note]);
  }
}

before(async () => {
  if (skip) return;
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE; CREATE SCHEMA ${schema}`);
  await admin.end();
  pool = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` });
  await migrate(pool, { info() {} });
  seed = (await pool.query(`SELECT a.*, coalesce(array_agg(ad.disability) FILTER (WHERE ad.disability IS NOT NULL), '{}') AS disabilities
    FROM activities a LEFT JOIN activity_disabilities ad ON ad.activity_id = a.id GROUP BY a.id`)).rows;
  seed.details = (await pool.query('SELECT * FROM activity_disability_details')).rows;
  seed.materialNames = (await pool.query('SELECT name FROM materials')).rows.map((r) => r.name);
  seed.interestNames = (await pool.query('SELECT name FROM interests')).rows.map((r) => r.name);
  await loadFixtures(pool);
  setToday('2026-12-19');
  app = buildApp({
    db: pool,
    jwtSecret: 'test-secret',
    now: () => clock,
    logger: { level: 'warn', stream: { write: (line) => logs.push(JSON.parse(line)) } },
    gemini: async (prompt) => { prompts.push(prompt); return geminiReply(prompt); },
    sendAccountMail: async (message) => { accountMessages.set(message.email, message); },
  });
});

after(async () => {
  if (skip) return;
  await app.close();
  await pool.query(`DROP SCHEMA ${schema} CASCADE`);
  await pool.end();
});

const apiHeaders = { 'x-biltag-request': '1' };
const consent = { consent: true, termsAccepted: true, consentVersion: 'dev-1' };
const sessionHeaders = (response) => ({ ...apiHeaders, cookie: response.headers['set-cookie'].split(';')[0] });

let families = 0;
const child = (overrides) => ({
  name: 'Can', gender: 'erkek', birthDate: '2022-05-01', school: 'anaokulu', disability: null, interests: [], ...overrides,
});

// Registers an owner and a partner; returns both auth headers and the children's ids.
async function family(children) {
  families += 1;
  const music = (await pool.query("SELECT id FROM interests WHERE name = 'Müzik'")).rows[0].id;
  const parent = { lastName: 'Yılmaz', birthDate: '1990-03-15', interests: [] };
  const owner = { ...parent, password: 'password123', email: `anne${families}@example.com`, firstName: 'Ayşe' };
  const partner = { ...parent, email: `baba${families}@example.com`, firstName: 'Mehmet' };
  // own client address per family: register and login allow 5 requests a minute per client
  const remoteAddress = `10.0.${Math.floor(families / 250)}.${families % 250}`;
  const res = await app.inject({
    method: 'POST', url: '/api/register', headers: apiHeaders, remoteAddress, payload: {
      ...owner, ...consent, role: 'anne', materials: ['Oyun hamuru'], dailyMinutes: 30, partner,
      children: children.map((c) => ({ ...c, interests: c.interests.map(() => music) })),
    },
  });
  assert.equal(res.statusCode, 201, res.body);
  const password = 'partner-password';
  const { token } = accountMessages.get(partner.email);
  const accepted = await app.inject({ method: 'POST', url: '/api/account/invitation/accept', headers: apiHeaders, remoteAddress,
    payload: { token, password } });
  assert.equal(accepted.statusCode, 204, accepted.body);
  const login = await app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, remoteAddress, payload: { email: partner.email, password } });
  assert.equal(login.statusCode, 200, login.body);
  const partnerHeaders = sessionHeaders(login);
  assert.equal((await app.inject({ url: '/api/children', headers: partnerHeaders })).statusCode, 403);
  const approved = await app.inject({ method: 'POST', url: '/api/consent', headers: partnerHeaders, payload: consent });
  assert.equal(approved.statusCode, 204, approved.body);
  const ids = (await app.inject({ url: '/api/children', headers: sessionHeaders(res) })).json().map((c) => c.id);
  return {
    owner: sessionHeaders(res),
    partner: partnerHeaders,
    ids,
  };
}

const getPlan = (headers, id) => app.inject({ method: 'POST', url: `/api/children/${id}/weekly-plan`, headers });
const open = (headers, id, date) => app.inject({ method: 'POST', url: `/api/children/${id}/weekly-plan/days/${date}/activity`, headers });
const next = (headers, id, date) => app.inject({ method: 'POST', url: `/api/children/${id}/weekly-plan/days/${date}/next-activity`, headers });
const rate = (headers, id, date, feedback) => app.inject({
  method: 'PUT', url: `/api/children/${id}/weekly-plan/days/${date}/feedback`, headers, payload: { feedback },
});

test('legacy partner verifies by email with an expiring single-use invitation', { skip }, async () => {
  const { owner, partner } = await family([child()]);
  const me = (headers) => app.inject({ url: '/api/me', headers });
  let { email } = (await me(partner)).json();
  // Simulate a partner created before email verification existed.
  await pool.query('UPDATE users SET email_verified_at = NULL WHERE email = $1', [email]);
  assert.equal((await me(partner)).statusCode, 401);

  const post = (route, payload, headers = apiHeaders) =>
    app.inject({ method: 'POST', url: `/api/account/${route}`, headers, payload });
  const logIn = (password) => app.inject({ method: 'POST', url: '/api/login', headers: apiHeaders, payload: { email, password } });
  assert.equal((await logIn('partner-password')).statusCode, 401);
  assert.equal((await post('invitation/resend', undefined)).statusCode, 401);
  assert.equal((await post('invitation/resend', undefined, owner)).statusCode, 204);
  const { token: expired } = accountMessages.get(email);
  const { rows: [stored] } = await pool.query(
    'SELECT digest FROM account_links JOIN users ON users.id = user_id WHERE email = $1', [email],
  );
  assert.notEqual(stored.digest, expired);
  await pool.query(
    `UPDATE account_links SET issued_at = now() - INTERVAL '25 hours', expires_at = now() - INTERVAL '1 hour'
     WHERE digest = $1`, [stored.digest],
  );
  assert.equal((await post('invitation/accept', { token: expired, password: 'replacement-one' })).statusCode, 400);
  assert.equal((await post('invitation/resend', undefined, owner)).statusCode, 204);
  const superseded = accountMessages.get(email).token;
  const correctedEmail = `corrected-${email}`;
  const correct = (headers, address) => app.inject({
    method: 'PATCH', url: '/api/account/invitation', headers, payload: { email: address },
  });
  assert.equal((await correct(partner, correctedEmail)).statusCode, 401);
  assert.equal((await correct(owner, (await me(owner)).json().email)).statusCode, 409);
  const corrected = await correct(owner, correctedEmail);
  assert.equal(corrected.statusCode, 200, corrected.body);
  email = corrected.json().email;
  assert.equal(email, correctedEmail);
  assert.equal((await post('invitation/accept', { token: superseded, password: 'replacement-one' })).statusCode, 400);
  const { token } = accountMessages.get(email);
  const attempts = await Promise.all(['replacement-one', 'replacement-two'].map(
    (password) => post('invitation/accept', { token, password }),
  ));
  assert.deepEqual(attempts.map((response) => response.statusCode).sort(), [204, 400]);
  const password = attempts[0].statusCode === 204 ? 'replacement-one' : 'replacement-two';
  assert.equal((await me(partner)).statusCode, 401);
  const activated = await logIn(password);
  assert.equal(activated.statusCode, 200, activated.body);
  assert.equal(activated.json().consentRequired, true);
  assert.equal((await correct(owner, 'another@example.com')).statusCode, 404);
});

test('password reset and change invalidate database sessions and issued links', { skip, timeout: 8000 }, async (t) => {
  const { owner } = await family([child()]);
  const me = () => app.inject({ url: '/api/me', headers: owner });
  const { email } = (await me()).json();
  const delivery = Promise.withResolvers();
  const recoveryApp = buildApp({ db: pool, jwtSecret: 'test-secret', sendAccountMail: delivery.resolve });
  t.after(() => recoveryApp.close());
  const post = (route, payload, headers = apiHeaders) =>
    recoveryApp.inject({ method: 'POST', url: `/api/${route}`, headers, payload });
  assert.equal((await post('account/password/forgot', { email })).statusCode, 202);
  const { token } = await delivery.promise;
  assert.equal((await post('account/password/reset', { token, password: 'recovered-password' })).statusCode, 204);
  assert.equal((await me()).statusCode, 401);
  assert.equal((await post('account/password/reset', { token, password: 'recovered-password' })).statusCode, 400);
  const login = await post('login', { email, password: 'recovered-password' });
  assert.equal(login.statusCode, 200, login.body);
  const headers = sessionHeaders(login);
  const changed = await post('account/password/change', { currentPassword: 'recovered-password', password: 'changed-password' }, headers);
  assert.equal(changed.statusCode, 204, changed.body);
  assert.equal((await app.inject({ url: '/api/me', headers })).statusCode, 401);
  assert.equal((await post('login', { email, password: 'changed-password' })).statusCode, 200);
});

test('session revocation and user deletion apply across backend instances', { skip }, async (t) => {
  const { owner, partner } = await family([child()]);
  const otherApp = buildApp({ db: pool, jwtSecret: 'test-secret' });
  t.after(() => otherApp.close());
  const me = (headers) => otherApp.inject({ url: '/api/me', headers });
  assert.equal((await me(owner)).statusCode, 200);
  const partnerIdentity = await me(partner);
  assert.equal(partnerIdentity.statusCode, 200);
  assert.equal(partnerIdentity.json().familyId, (await me(owner)).json().familyId);
  const { rows: [updated] } = await pool.query('UPDATE users SET family_id = NULL WHERE email = $1 RETURNING id',
    [partnerIdentity.json().email]);
  assert.equal((await me(partner)).json().familyId, updated.id);
  await pool.query('DELETE FROM users WHERE email = $1', [partnerIdentity.json().email]);
  assert.equal((await me(partner)).statusCode, 401);
  assert.equal((await me(owner)).statusCode, 200);
  assert.equal((await app.inject({ method: 'POST', url: '/api/logout', headers: owner })).statusCode, 204);
  assert.equal((await me(owner)).statusCode, 401);
});

test('family profile date edits remain consistent across concurrent requests', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child()]);
  const results = await Promise.all([
    app.inject({ method: 'PATCH', url: '/api/profile', headers: owner, payload: { birthDate: '2008-12-01' } }),
    app.inject({ method: 'PATCH', url: `/api/profile/children/${id}`, headers: partner, payload: { birthDate: '2018-05-01' } }),
  ]);
  assert.deepEqual(results.map((response) => response.statusCode).sort(), [200, 400]);
  const profile = await app.inject({ url: '/api/profile', headers: owner });
  assert.equal(profile.statusCode, 200, profile.body);
  const { parent, children: [saved] } = profile.json();
  if (results[0].statusCode === 200) {
    assert.equal(parent.birthDate, '2008-12-01');
    assert.equal(saved.birthDate, '2022-05-01');
  } else {
    assert.equal(parent.birthDate, '1990-03-15');
    assert.equal(saved.birthDate, '2018-05-01');
  }
});

test('seed covers every domain and difficulty for ages 0–12', { skip }, () => {
  for (const domain of DEVELOPMENT_GOALS) {
    const own = seed.filter((a) => a.domain === domain);
    assert.ok(own.length >= 12, domain);
    assert.ok(new Set(own.map((a) => a.difficulty)).size === 3, `${domain} difficulties`);
    assert.ok(own.some((a) => a.min_age === 0), `${domain} has a baby activity`);
    assert.ok(own.some((a) => a.max_age >= 10), `${domain} has a school-age activity`);
  }
  for (const a of seed) {
    assert.ok(a.min_age >= 0 && a.max_age <= 12, a.title);
    assert.ok(a.materials.every((m) => seed.materialNames.includes(m)), `${a.title} materials`);
    assert.ok(a.interests.every((i) => seed.interestNames.includes(i)), `${a.title} interests`);
    assert.ok(a.disabilities.every((d) => DISABILITIES.includes(d)), `${a.title} disabilities`);
    assert.ok(a.steps.length >= 3, `${a.title} has steps`);
    assert.ok(a.steps.every((s) => s.text.trim() && /^[a-z]+$/.test(s.scene)), `${a.title} steps have text and a scene`);
  }
});

// The plan never fails for lack of an activity: with no materials at home and any disability,
// every domain still has one.
test('seed has a material-free activity in every domain for every disability', { skip }, () => {
  for (const domain of DEVELOPMENT_GOALS) {
    for (const disability of [null, ...DISABILITIES]) {
      assert.ok(seed.some((a) => a.domain === domain && a.materials.length === 0
        && (disability === null || a.disabilities.includes(disability))), `${domain} / ${disability}`);
    }
  }
});

test('seed detail rows name real details, and every detail keeps a material-free activity per domain', { skip }, () => {
  assert.ok(seed.details.length >= 60, 'every row matched an activity title');
  for (const row of seed.details) assert.ok(DISABILITY_DETAILS[row.disability]?.includes(row.detail), `${row.disability} / ${row.detail}`);
  for (const [disability, details] of Object.entries(DISABILITY_DETAILS)) {
    for (const detail of details) {
      const rule = (a) => seed.details.find((d) => d.activity_id === a.id && d.disability === disability && d.detail === detail);
      for (const domain of DEVELOPMENT_GOALS) {
        assert.ok(seed.some((a) => a.domain === domain && a.materials.length === 0
          && (rule(a)?.suitable ?? a.disabilities.includes(disability))), `${domain} / ${detail}`);
      }
    }
  }
});

test('self-care activities list the household supplies they use', { skip }, () => {
  const supplies = Object.fromEntries(seed.filter((a) => a.domain === SELF).map((a) => [a.title, a.materials]));
  assert.deepEqual({
    'El yıkama adımları': supplies['El yıkama adımları'],
    'Diş fırçalama şarkısı': supplies['Diş fırçalama şarkısı'],
    'Oyuncakları yerleştir': supplies['Oyuncakları yerleştir'],
    'Montunu kendin giy': supplies['Montunu kendin giy'],
    'Sofrayı kurmaya yardım': supplies['Sofrayı kurmaya yardım'],
    'Giyinme sırası': supplies['Giyinme sırası'],
  }, {
    'El yıkama adımları': ['Su', 'Sabun', 'El havlusu'],
    'Diş fırçalama şarkısı': ['Diş fırçası', 'Diş macunu'],
    'Oyuncakları yerleştir': ['Oyuncaklar'],
    'Montunu kendin giy': ['Fermuarlı mont'],
    'Sofrayı kurmaya yardım': ['Kırılmaz tabak', 'Kaşık', 'Peçete'],
    'Giyinme sırası': ['Günlük kıyafetler'],
  });
});

test('plan: 7 days from today, Gemini sees no name, birth date or disability, one plan per week', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, ids: [id] } = await family([child({ name: 'Zeynepnur', disability: 'İşitme', birthDate: '2021-11-02', developmentGoals: [GROSS, SELF] })]);
  prompts.length = 0;
  replyWith(days([GROSS, 2], [GROSS, 2], [GROSS, 2], [GROSS, 2], [GROSS, 2], [GROSS, 2], [GROSS, 2]));
  const res = await getPlan(owner, id);
  assert.equal(res.statusCode, 200);
  const plan = res.json();
  assert.equal(plan.startDate, '2026-12-19');
  assert.deepEqual(plan.days.map((d) => d.date), ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
  assert.deepEqual(plan.days[0], { date: '2026-12-19', domain: GROSS, difficulty: 2, reason: `${GROSS} için`, feedback: null, activity: null, earlier: [] });
  assert.equal(prompts.length, 1);
  for (const secret of ['Zeynepnur', '2021-11-02', '2021', 'İşitme']) assert.ok(!prompts[0].includes(secret), secret);
  assert.match(prompts[0], /\b5\b/); // age
  assert.ok(!prompts[0].includes(SELF), 'goal without a suitable activity is not offered');

  setToday('2026-12-25');
  assert.equal((await getPlan(owner, id)).json().id, plan.id);
  assert.equal(prompts.length, 1);
  setToday('2026-12-26');
  const next = (await getPlan(owner, id)).json();
  assert.notEqual(next.id, plan.id);
  assert.equal(next.startDate, '2026-12-26');
});

test('plan lookup: GET never creates; the check-in reaches Gemini', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, ids: [id] } = await family([child({ developmentGoals: [] })]);
  const find = () => app.inject({ url: `/api/children/${id}/weekly-plan`, headers: owner });
  assert.equal((await find()).statusCode, 404);
  prompts.length = 0;
  replyWith(days([LANG, 2], [GROSS, 2], [LANG, 2], [GROSS, 2], [LANG, 2], [GROSS, 2], [LANG, 2]));
  const bad = await app.inject({
    method: 'POST', url: `/api/children/${id}/weekly-plan`, headers: owner, payload: { checkIn: { energy: 'x' } },
  });
  assert.equal(bad.statusCode, 400);
  const checkIn = { energy: 'sakin', preference: 'sohbet ve hikâye', challenge: 'kolay' };
  const res = await app.inject({ method: 'POST', url: `/api/children/${id}/weekly-plan`, headers: owner, payload: { checkIn } });
  assert.equal(res.statusCode, 200, res.body);
  assert.ok(prompts[0].includes('sohbet ve hikâye'));
  assert.equal((await find()).json().id, res.json().id);
});

test('activity choice: hard rules, then not done, nearest difficulty, interests; pinned per day', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child({ interests: ['Müzik'], developmentGoals: [LANG, GROSS, SELF] })]);
  replyWith(days([LANG, 3], [GROSS, 2], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 1]));
  const plan = (await getPlan(owner, id)).json();
  assert.equal(plan.days[0].domain, LANG, 'Gemini plan accepted');

  const title = async (date, headers = owner) => {
    const res = await open(headers, id, date);
    assert.equal(res.statusCode, 200, res.body);
    return res.json().activity.title;
  };
  // dil-top (no ball at home) is never chosen; dil-buyuk (age 5+) loses to activities that fit the age
  assert.equal(await title('2026-12-19'), 'dil-muzik'); // difficulty 3 and matches interest
  assert.equal(await title('2026-12-19', partner), 'dil-muzik', 'same day, same activity');

  setToday('2026-12-25');
  const both = await Promise.all([open(owner, id, '2026-12-21'), open(partner, id, '2026-12-21')]);
  assert.deepEqual(both.map((r) => r.json().activity.title), ['dil-sessiz', 'dil-sessiz'], 'concurrent opens pin one activity'); // dil-muzik already done
  assert.equal(await title('2026-12-23'), 'dil-hamur'); // only one left not done
  assert.equal(await title('2026-12-25'), 'dil-hamur'); // all done: nearest difficulty (1)
  const gross = await open(owner, id, '2026-12-20');
  assert.equal(gross.json().activity.title, 'kaba-isitme');
  assert.equal(gross.json().activity.adaptationNote, null, 'note only for that disability');
  assert.deepEqual(gross.json().activity.steps, [], 'steps come with the activity');
  assert.equal(await title('2026-12-24'), 'bilis-gorme');
  assert.equal((await open(owner, id, '2026-12-18')).statusCode, 404, 'outside the plan');

  const opened = (await getPlan(owner, id)).json();
  assert.equal(opened.days[0].activity.title, 'dil-muzik');
});

test('more activities a day: same domain, never repeated that day, only after rating', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child({ interests: ['Müzik'], developmentGoals: [LANG, GROSS] })]);
  replyWith(days([LANG, 3], [GROSS, 2], [LANG, 3], [GROSS, 2], [LANG, 3], [GROSS, 2], [LANG, 3]));
  await getPlan(owner, id);
  assert.equal((await next(owner, id, '2026-12-19')).statusCode, 409, 'not opened yet');
  await open(owner, id, '2026-12-19'); // dil-muzik
  assert.equal((await next(owner, id, '2026-12-19')).statusCode, 409, 'not rated yet');
  assert.equal((await next(owner, id, '2026-12-20')).statusCode, 409, 'future day not opened yet');
  await rate(owner, id, '2026-12-19', 'uygun');

  const both = await Promise.all([next(owner, id, '2026-12-19'), next(partner, id, '2026-12-19')]);
  // the later ask sees either the moved day (200) or the new, unrated activity (409)
  assert.ok(both.some((res) => res.statusCode === 200), both[0].body);
  assert.ok(both.every((res) => [200, 409].includes(res.statusCode)), both[1].body);
  const day = (await getPlan(owner, id)).json().days[0];
  assert.equal(day.activity.title, 'dil-sessiz', 'same domain, not done before');
  assert.equal(day.feedback, null);
  assert.deepEqual(day.earlier.map((a) => [a.title, a.feedback]), [['dil-muzik', 'uygun']], 'concurrent asks move one activity');

  const titles = [];
  for (const feedback of ['kolay', 'zor']) {
    await rate(owner, id, '2026-12-19', feedback);
    titles.push((await next(owner, id, '2026-12-19')).json().activity.title);
  }
  assert.deepEqual(titles, ['dil-hamur', 'dil-buyuk']);
  await rate(owner, id, '2026-12-19', 'uygun');
  assert.equal((await next(owner, id, '2026-12-19')).statusCode, 422, 'every suitable activity done today');
  const planned = (await getPlan(owner, id)).json().days[0];
  assert.deepEqual(planned.earlier.map((a) => a.feedback), ['uygun', 'kolay', 'zor']);
  assert.equal(planned.feedback, 'uygun');
});

test('each child keeps its own record of finished activities per domain', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [a, b] } = await family([child({ developmentGoals: [LANG] }), child({ developmentGoals: [LANG] })]);
  const learned = async (headers) => (await app.inject({ url: '/api/children', headers })).json().map((c) => c.learned);
  replyWith(days(...Array(7).fill([LANG, 3])));
  await getPlan(owner, a);
  await getPlan(owner, b);
  const first = (await open(owner, a, '2026-12-19')).json();
  assert.deepEqual(await learned(owner), [[], []], 'an opened but unrated activity is not finished');
  await rate(owner, a, '2026-12-19', 'uygun');
  const second = (await next(owner, a, '2026-12-19')).json();
  await rate(owner, a, '2026-12-19', 'kolay');
  setToday('2026-12-20');
  const third = (await open(owner, a, '2026-12-20')).json();
  await rate(owner, a, '2026-12-20', 'zor');
  const done = (day, feedback) => ({ title: day.activity.title, feedback });
  const expected = first.domain === third.domain
    ? [{ domain: first.domain, count: 3, recent: [done(third, 'zor'), done(second, 'kolay'), done(first, 'uygun')] }]
    : [
      { domain: first.domain, count: 2, recent: [done(second, 'kolay'), done(first, 'uygun')] },
      { domain: third.domain, count: 1, recent: [done(third, 'zor')] },
    ];
  assert.deepEqual(await learned(partner), [expected, []], 'saved, newest first, and only for that child');

  setToday('2026-12-27');
  assert.deepEqual((await learned(owner))[0], expected, 'kept after the week ends');
});

test('disability: only explicitly suitable activities, with the adaptation note', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, ids: [id] } = await family([child({ name: 'Ela', disability: 'İşitme' })]);
  prompts.length = 0;
  geminiReply = async () => 'geçersiz';
  const plan = (await getPlan(owner, id)).json();
  // dil-* and kaba-genel have no İşitme row, bilis-gorme only Görme: Kaba Motor is the only domain left
  assert.deepEqual(new Set(plan.days.map((d) => d.domain)), new Set([GROSS]));
  assert.ok(!prompts[0].includes(LANG), 'unsuitable domain not offered');
  const res = await open(owner, id, '2026-12-19');
  assert.equal(res.json().activity.title, 'kaba-isitme');
  assert.equal(res.json().activity.adaptationNote, 'Hareketi göstererek anlatın.');
});

test('disability detail: its rows add or remove activities and replace the note', { skip }, async (t) => {
  setToday('2026-12-19');
  const ids = Object.fromEntries((await pool.query('SELECT id, title FROM activities')).rows.map((r) => [r.title, r.id]));
  await pool.query(
    `INSERT INTO activity_disability_details VALUES
       ($1, 'İşitme', 'İleri düzey', TRUE, 'İşaretle anlatın.'),
       ($2, 'İşitme', 'İleri düzey', FALSE, NULL),
       ($3, 'İşitme', 'İleri düzey', TRUE, NULL)`,
    [ids['dil-sessiz'], ids['kaba-isitme'], ids['kaba-genel']],
  );
  t.after(() => pool.query('DELETE FROM activity_disability_details'));
  geminiReply = async () => 'geçersiz';
  const { owner, ids: [deep, mild] } = await family([
    child({ name: 'Ela', disability: 'İşitme', disabilityDetail: 'İleri düzey' }),
    child({ name: 'Ada', disability: 'İşitme', disabilityDetail: 'Hafif ya da orta düzey' }),
  ]);

  const plan = (await getPlan(owner, deep)).json();
  assert.deepEqual(new Set(plan.days.map((d) => d.domain)), new Set([LANG, GROSS]), 'dil-sessiz added');
  // a day opens only on its date
  const openOn = (id, date) => { setToday(date); return open(owner, id, date).then((res) => res.json().activity); };
  const dayOf = (domain) => plan.days.find((d) => d.domain === domain).date;
  const lang = await openOn(deep, dayOf(LANG));
  assert.deepEqual([lang.title, lang.adaptationNote], ['dil-sessiz', 'İşaretle anlatın.']);
  const gross = await openOn(deep, dayOf(GROSS));
  assert.deepEqual([gross.title, gross.adaptationNote], ['kaba-genel', null], 'kaba-isitme removed');

  // another detail keeps the disability's rule
  setToday('2026-12-19');
  const other = (await getPlan(owner, mild)).json();
  assert.deepEqual(new Set(other.days.map((d) => d.domain)), new Set([GROSS]));
  assert.equal((await openOn(mild, other.days[0].date)).adaptationNote, 'Hareketi göstererek anlatın.');
});

// unreachable with the real catalog (see the material-free coverage test); the fixtures lack it
test('no suitable activity in any domain is a clear error', { skip }, async () => {
  const { owner, ids: [id] } = await family([child({ disability: 'Diğer' })]);
  const res = await getPlan(owner, id);
  assert.equal(res.statusCode, 422);
  assert.deepEqual(res.json(), { error: 'No suitable activities for this child' });
});

test('age outside every range still gets the activities nearest the age', { skip }, async () => {
  setToday('2026-12-19');
  geminiReply = async () => { throw new Error('down'); };
  // 2 and 8 years old: no fixture fits either; the fallback starts with the goal, Dil
  const { owner, ids: [young, old] } = await family([
    child({ birthDate: '2024-06-01', developmentGoals: [LANG] }),
    child({ birthDate: '2018-01-10', developmentGoals: [LANG] }),
  ]);
  const titles = [];
  for (const id of [young, old]) {
    assert.equal((await getPlan(owner, id)).statusCode, 200);
    const res = await open(owner, id, '2026-12-19');
    assert.equal(res.statusCode, 200, res.body);
    titles.push(res.json().activity.title);
  }
  assert.notEqual(titles[0], 'dil-buyuk', 'a 3–6 activity is nearer a 2-year-old than a 5–6 one');
  assert.ok(titles[1].startsWith('dil-'));
});

test('fallback: Gemini errors stay hidden from the parent but are logged', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, ids: [id] } = await family([child({ developmentGoals: [LANG] })]);
  logs.length = 0;
  geminiReply = async () => { throw new Error('Gemini request failed (503): overloaded'); };
  const res = await getPlan(owner, id);
  assert.equal(res.statusCode, 200);
  assert.ok(!res.body.includes('Gemini') && !res.body.includes('503'));
  assert.equal(res.json().days.length, 7);
  assert.ok(logs.some((l) => l.level === 40 && JSON.stringify(l).includes('overloaded')));
});

test('feedback: only on opened days, and it steers the next plan', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, ids: [id] } = await family([child({ developmentGoals: [] })]);
  replyWith(days([LANG, 1], [GROSS, 2], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 1]));
  await getPlan(owner, id);
  assert.equal((await rate(owner, id, '2026-12-19', 'kolay')).statusCode, 409, 'not opened yet');
  assert.equal((await rate(owner, id, '2026-12-19', 'cok-kolay')).statusCode, 400);
  assert.equal((await rate(owner, id, '2027-01-19', 'kolay')).statusCode, 404);
  await open(owner, id, '2026-12-19');
  const rated = await rate(owner, id, '2026-12-19', 'zor');
  assert.equal(rated.statusCode, 200);
  assert.equal(rated.json().feedback, 'zor');
  assert.equal((await rate(owner, id, '2026-12-19', 'kolay')).json().feedback, 'kolay', 'can be changed');
  assert.equal((await getPlan(owner, id)).json().days[0].feedback, 'kolay');

  setToday('2026-12-26');
  prompts.length = 0;
  geminiReply = async () => { throw new Error('down'); };
  const next = (await getPlan(owner, id)).json();
  assert.ok(prompts[0].includes('"date":"2026-12-19"') && prompts[0].includes('"feedback":"kolay"'), 'recent feedback goes to Gemini');
  assert.deepEqual(new Set(next.days.map((d) => d.difficulty)), new Set([2]), 'kolay on difficulty 1 raises it to 2');

  setToday('2027-01-03'); // more than 14 days after the feedback
  prompts.length = 0;
  await getPlan(owner, id);
  assert.ok(!prompts[0].includes('2026-12-19'), 'older feedback is left out');
});

test('two parents asking at once get one plan; retaking the test keeps it', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child({ developmentGoals: [LANG] })]);
  geminiReply = () => new Promise((resolve) => {
    setTimeout(() => resolve(JSON.stringify({ days: days([LANG, 2], [COG, 1], [LANG, 2], [GROSS, 2], [LANG, 2], [COG, 1], [LANG, 2]) })), 50);
  });
  const [a, b] = await Promise.all([getPlan(owner, id), getPlan(partner, id)]);
  assert.equal(a.statusCode, 200);
  assert.deepEqual(a.json(), b.json());
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM weekly_plans WHERE child_id = $1', [id]);
  assert.equal(rows[0].n, 1);

  const retake = await app.inject({
    method: 'PUT', url: `/api/children/${id}/development-assessment`, headers: owner,
    payload: { answers: Array(12).fill(0), developmentGoals: [GROSS] },
  });
  assert.equal(retake.statusCode, 200);
  assert.deepEqual((await getPlan(owner, id)).json(), a.json());
});

test('parents reach only their own family’s children', { skip }, async () => {
  setToday('2026-12-19');
  const mine = await family([child({})]);
  const theirs = await family([child({})]);
  replyWith(days([LANG, 2], [COG, 1], [LANG, 2], [GROSS, 2], [LANG, 2], [COG, 1], [LANG, 2]));
  assert.equal((await getPlan(mine.owner, mine.ids[0])).statusCode, 200);
  const id = mine.ids[0];
  assert.equal((await getPlan(theirs.owner, id)).statusCode, 404);
  assert.equal((await open(theirs.partner, id, '2026-12-19')).statusCode, 404);
  assert.equal((await rate(theirs.owner, id, '2026-12-19', 'uygun')).statusCode, 404);
  assert.equal((await getPlan({}, id)).statusCode, 401);
});

test('a plan holds only topics; the activity is chosen when its day is opened, from that day’s state', { skip }, async () => {
  setToday('2026-12-19');
  // turns 5 on 2026-12-21, in the middle of the plan
  const { owner, partner, ids: [id] } = await family([child({ birthDate: '2021-12-21', interests: ['Müzik'], developmentGoals: [LANG] })]);
  const planned = days([LANG, 3], [COG, 1], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 2]);
  prompts.length = 0;
  // Gemini tries to slip activities in: they are dropped
  geminiReply = async () => JSON.stringify({ days: planned.map((d) => ({ ...d, activity: 'dil-muzik', activityId: 1 })) });
  const plan = (await getPlan(owner, id)).json();
  assert.deepEqual(plan.days.map(({ domain, difficulty, reason }) => ({ domain, difficulty, reason })), planned);
  assert.ok(plan.days.every((d) => d.activity === null), 'no activity in a new plan');
  for (const [title] of FIXTURES) assert.ok(!prompts[0].includes(title), `prompt mentions ${title}`);
  const pinned = async () => (await pool.query(
    'SELECT date::text FROM plan_days WHERE plan_id = $1 AND activity_id IS NOT NULL ORDER BY date', [plan.id],
  )).rows.map((r) => r.date);
  assert.deepEqual(await pinned(), []);

  // unopened future days stay topic-only: they cannot be rated
  for (const date of ['2026-12-20', '2026-12-25']) assert.equal((await rate(owner, id, date, 'uygun')).statusCode, 409);
  assert.deepEqual(await pinned(), []);

  // chosen from what the home has on the day: a ball bought after planning counts
  const materials = (list) => pool.query('UPDATE users SET materials = $2 WHERE id = (SELECT user_id FROM children WHERE id = $1)', [id, list]);
  await materials(['Oyun hamuru', 'Top']);
  assert.equal((await open(owner, id, '2026-12-19')).json().activity.title, 'dil-top');
  assert.deepEqual(await pinned(), ['2026-12-19'], 'only the opened day is pinned');
  // once pinned it stays, even when the ball is gone
  await materials(['Oyun hamuru']);
  assert.equal((await open(partner, id, '2026-12-19')).json().activity.title, 'dil-top');

  // age on the day: at 5 the 5–6 activity becomes suitable
  setToday('2026-12-21');
  assert.equal((await open(owner, id, '2026-12-21')).json().activity.title, 'dil-buyuk');
  // a past day that was never opened can still be opened
  assert.equal((await open(owner, id, '2026-12-20')).json().activity.title, 'bilis-gorme');
  assert.deepEqual(await pinned(), ['2026-12-19', '2026-12-20', '2026-12-21']);
  const after = (await getPlan(owner, id)).json();
  assert.equal(after.id, plan.id);
  assert.deepEqual(after.days.slice(3).map((d) => d.activity), [null, null, null, null]);

  // past days of the previous plan stay openable once a new plan has started
  setToday('2026-12-26');
  geminiReply = async () => { throw new Error('down'); };
  assert.notEqual((await getPlan(owner, id)).json().id, plan.id);
  assert.equal((await open(owner, id, '2026-12-22')).json().activity.title, 'kaba-isitme');

  // suitability is checked again on the day: nothing suitable left means 422 and nothing pinned
  await pool.query("UPDATE children SET disability = 'Diğer' WHERE id = $1", [id]);
  const none = await open(owner, id, '2026-12-23');
  assert.equal(none.statusCode, 422);
  assert.deepEqual(none.json(), { error: 'No suitable activities for this child' });
  assert.deepEqual(await pinned(), ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']);
});

test('worksheet: offered only with a printer, generated per family, or swapped for a plain activity', { skip }, async (t) => {
  setToday('2026-12-19');
  const { rows: [{ id: printableId }] } = await pool.query(
    `INSERT INTO activities (title, domain, difficulty, min_age, max_age, instructions, printable)
     VALUES ('dil-kagit', $1, 3, 3, 6, 'Talimat', true) RETURNING id`, [LANG],
  );
  t.after(async () => {
    await pool.query('UPDATE plan_days SET activity_id = NULL WHERE activity_id = $1', [printableId]);
    await pool.query('DELETE FROM activities WHERE id = $1', [printableId]);
  });
  const { owner, partner, ids: [id] } = await family([child({ interests: ['Müzik'], developmentGoals: [LANG] })]);
  const other = await family([child({})]);
  replyWith(days([LANG, 3], [COG, 1], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 2]));
  const plan = (await getPlan(owner, id)).json();
  await open(owner, id, '2026-12-19');
  await pool.query('UPDATE plan_days SET activity_id = $2 WHERE plan_id = $1 AND date = $3', [plan.id, printableId, '2026-12-19']);
  const day = async () => (await getPlan(owner, id)).json().days[0];
  const create = (headers, payload, childId = id) =>
    app.inject({ method: 'POST', url: `/api/children/${childId}/worksheets`, headers, payload });
  const plain = (headers) => app.inject({ method: 'POST', url: `/api/children/${id}/weekly-plan/days/2026-12-19/plain-activity`, headers });
  const printer = (materials) => pool.query('UPDATE users SET materials = $2 WHERE id = (SELECT user_id FROM children WHERE id = $1)', [id, materials]);

  // no printer at home: the activity shows as before, with no worksheet and no swap
  assert.equal((await day()).activity.worksheet, false);
  assert.equal((await create(owner, { activityId: printableId, difficulty: 3 })).statusCode, 422);
  assert.equal((await plain(owner)).statusCode, 409);

  await printer(['Oyun hamuru', 'Yazıcı']);
  assert.equal((await day()).activity.worksheet, true);
  prompts.length = 0;
  geminiReply = async () => JSON.stringify({ kind: 'nokta-birlestir', shape: 'nota', title: 'Ne çıkacak?', note: 'Birlikte sayın.' });
  const sheet = await create(partner, { activityId: printableId, difficulty: 3 });
  assert.equal(sheet.statusCode, 200, sheet.body);
  assert.equal(sheet.json().dots.length, 30);
  assert.match(prompts[0], /"Müzik"/);
  for (const secret of ['Can', '2022-05-01']) assert.ok(!prompts[0].includes(secret), `prompt mentions ${secret}`);
  geminiReply = async () => { throw new Error('down'); };
  assert.equal((await create(owner, { activityId: printableId, difficulty: 1 })).json().kind, 'nokta-birlestir', 'fallback for a 4-year-old');

  const plainId = (await pool.query("SELECT id FROM activities WHERE title = 'dil-muzik'")).rows[0].id;
  assert.equal((await create(owner, { activityId: plainId, difficulty: 2 })).statusCode, 400, 'not printable');
  assert.equal((await create(owner, { activityId: printableId, difficulty: 4 })).statusCode, 400);
  assert.equal((await create(other.owner, { activityId: printableId, difficulty: 2 })).statusCode, 404, 'another family’s child');
  assert.equal((await create(apiHeaders, { activityId: printableId, difficulty: 2 })).statusCode, 401);

  const swapped = await plain(owner);
  assert.equal(swapped.statusCode, 200, swapped.body);
  assert.equal(swapped.json().activity.title, 'dil-muzik', 'same domain, no worksheet');
  assert.equal(swapped.json().activity.worksheet, false);
  assert.deepEqual(swapped.json().earlier, [], 'the printable activity does not count as done');
  assert.equal((await plain(partner)).statusCode, 409, 'nothing left to swap');

  // a family makes at most 10 worksheets a minute; another family is not held back
  let status;
  for (let n = 0; n < 10 && status !== 429; n += 1) status = (await create(owner, { activityId: printableId, difficulty: 2 })).statusCode;
  assert.equal(status, 429);
  await pool.query('UPDATE users SET materials = $2 WHERE id = (SELECT user_id FROM children WHERE id = $1)', [other.ids[0], ['Yazıcı']]);
  assert.equal((await create(other.owner, { activityId: printableId, difficulty: 2 }, other.ids[0])).statusCode, 200);
});

test('the next day opens once the day before is finished, without waiting for its date', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child({ interests: ['Müzik'], developmentGoals: [LANG] })]);
  replyWith(days([LANG, 3], [COG, 1], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 2]));
  await getPlan(owner, id);
  const locked = await open(owner, id, '2026-12-20');
  assert.equal(locked.statusCode, 400);
  assert.deepEqual(locked.json(), { error: 'Finish the previous day first' });
  await open(owner, id, '2026-12-19');
  assert.equal((await open(owner, id, '2026-12-20')).statusCode, 400, 'opened but not rated');
  await rate(owner, id, '2026-12-19', 'uygun');

  const early = await open(partner, id, '2026-12-20');
  assert.equal(early.statusCode, 200, early.body);
  assert.equal(early.json().activity.title, 'bilis-gorme');
  assert.equal((await open(owner, id, '2026-12-21')).statusCode, 400, 'only one day ahead');
  assert.equal((await rate(owner, id, '2026-12-20', 'kolay')).statusCode, 200);
  assert.equal((await open(owner, id, '2026-12-21')).json().activity.title, 'dil-sessiz');
  await rate(owner, id, '2026-12-21', 'uygun');
  assert.equal((await next(owner, id, '2026-12-21')).statusCode, 200, 'more activities on an early day too');
  // a day with a rated earlier activity counts as finished
  assert.equal((await open(owner, id, '2026-12-22')).statusCode, 200);
  assert.equal((await open(owner, id, '2026-12-26')).statusCode, 404, 'outside the plan');
});

test('a finished plan is followed by the next 7 days at once', { skip }, async () => {
  setToday('2026-12-19');
  const { owner, partner, ids: [id] } = await family([child({ interests: ['Müzik'], developmentGoals: [LANG] })]);
  replyWith(days([LANG, 3], [COG, 1], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [LANG, 2]));
  const first = (await getPlan(owner, id)).json();
  const find = (headers = owner) => app.inject({ url: `/api/children/${id}/weekly-plan`, headers });
  for (const { date } of first.days.slice(0, 6)) {
    await open(owner, id, date);
    await rate(owner, id, date, 'uygun');
  }
  // the last day counts as done with a rated earlier activity, even while a new one is unrated
  await open(owner, id, '2026-12-25');
  await rate(owner, id, '2026-12-25', 'uygun');
  assert.equal((await next(owner, id, '2026-12-25')).statusCode, 200);
  assert.equal((await find()).statusCode, 404, 'a finished plan is not current');

  const both = await Promise.all([getPlan(owner, id), getPlan(partner, id)]);
  const second = both[0].json();
  assert.equal(second.startDate, '2026-12-26', 'starts after the finished plan: no overlap');
  assert.equal(both[1].json().id, second.id, 'parents asking at once get one plan');
  assert.equal((await find(partner)).json().id, second.id);
  assert.equal((await open(owner, id, '2026-12-26')).statusCode, 200, 'its days can be opened now');
  assert.equal((await open(owner, id, '2026-12-25')).json().activity.title, (await open(partner, id, '2026-12-25')).json().activity.title,
    'the finished plan’s days stay reachable');

  // once the dates pass, a plan starts from today as before
  setToday('2027-01-10');
  assert.equal((await find()).statusCode, 404);
  assert.equal((await getPlan(owner, id)).json().startDate, '2027-01-10');
});

test('with a printer the week starts with a worksheet activity', { skip }, async (t) => {
  setToday('2026-12-19');
  const { rows: [{ id: printableId }] } = await pool.query(
    `INSERT INTO activities (title, domain, difficulty, min_age, max_age, instructions, printable, worksheet_kind)
     VALUES ('dil-kagit', $1, 1, 3, 6, 'Talimat', true, 'labirent') RETURNING id`, [LANG],
  );
  t.after(async () => {
    await pool.query('DELETE FROM plan_day_activities WHERE activity_id = $1', [printableId]);
    await pool.query('UPDATE plan_days SET activity_id = NULL, feedback = NULL WHERE activity_id = $1', [printableId]);
    await pool.query('DELETE FROM activities WHERE id = $1', [printableId]);
  });
  const drafted = days([COG, 1], [LANG, 3], [GROSS, 2], [LANG, 3], [COG, 1], [GROSS, 2], [LANG, 2]);
  const withPrinter = await family([child({ interests: ['Müzik'], developmentGoals: [] })]);
  const without = await family([child({ interests: ['Müzik'], developmentGoals: [] })]);
  await pool.query("UPDATE users SET materials = materials || '{Yazıcı}' WHERE id = (SELECT user_id FROM children WHERE id = $1)", [withPrinter.ids[0]]);

  replyWith(drafted);
  const plan = (await getPlan(withPrinter.owner, withPrinter.ids[0])).json();
  assert.deepEqual(plan.days.map((d) => d.domain), [LANG, COG, GROSS, LANG, COG, GROSS, LANG], 'day 1 swapped with a worksheet domain');
  const first = (await open(withPrinter.owner, withPrinter.ids[0], '2026-12-19')).json();
  assert.equal(first.activity.title, 'dil-kagit', 'first day: the worksheet activity before nearer difficulty and interests');
  assert.equal(first.activity.worksheet, true);
  const sheet = await app.inject({ method: 'POST', url: `/api/children/${withPrinter.ids[0]}/worksheets`, headers: withPrinter.owner,
    payload: { activityId: printableId, difficulty: 1 } });
  assert.equal(sheet.json().kind, 'labirent', 'the activity fixes the kind');
  await rate(withPrinter.owner, withPrinter.ids[0], '2026-12-19', 'uygun');
  await open(withPrinter.owner, withPrinter.ids[0], '2026-12-20');
  await rate(withPrinter.owner, withPrinter.ids[0], '2026-12-20', 'uygun');
  await open(withPrinter.owner, withPrinter.ids[0], '2026-12-21');
  await rate(withPrinter.owner, withPrinter.ids[0], '2026-12-21', 'uygun');
  const later = (await open(withPrinter.owner, withPrinter.ids[0], '2026-12-22')).json();
  assert.equal(later.activity.title, 'dil-muzik', 'later days rank as usual');

  replyWith(drafted);
  const plain = (await getPlan(without.owner, without.ids[0])).json();
  assert.equal(plain.days[0].domain, COG, 'no printer: the plan is kept');
});
