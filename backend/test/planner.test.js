import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, draftPlan, fallbackPlan, planProblem, worksheetFirst } from '../src/modules/plans/planner.js';

const COG = 'Bilişsel Gelişim';
const LANG = 'Dil Gelişimi';
const GROSS = 'Kaba Motor Gelişimi';
const SELF = 'Öz Bakım Becerileri';
const day = (domain, difficulty = 2, reason = 'Gerekçe') => ({ domain, difficulty, reason });
const plan = (...domains) => domains.map((domain) => day(domain));
const silentLog = () => {
  const warnings = [];
  return { warnings, warn: (obj, msg) => warnings.push({ obj, msg }) };
};

test('planProblem accepts a plan that follows every rule', () => {
  const rules = { allowed: [COG, LANG, GROSS], targets: [LANG, GROSS] };
  assert.equal(planProblem(plan(LANG, GROSS, LANG, COG, GROSS, LANG, COG), rules), null);
  // no goals: any allowed domain, no minimum
  assert.equal(planProblem(plan(COG, LANG, COG, GROSS, COG, LANG, COG), { allowed: [COG, LANG, GROSS], targets: [] }), null);
  // one other domain: it may fill all 3 non-goal days
  assert.equal(planProblem(plan(LANG, COG, LANG, COG, LANG, COG, LANG), { allowed: [COG, LANG], targets: [LANG] }), null);
  // one usable domain: repeating it is the only option
  assert.equal(planProblem(plan(GROSS, GROSS, GROSS, GROSS, GROSS, GROSS, GROSS), { allowed: [GROSS], targets: [] }), null);
});

test('planProblem rejects plans that break a rule', () => {
  const rules = { allowed: [COG, LANG, GROSS], targets: [LANG, GROSS] };
  const valid = plan(LANG, GROSS, LANG, COG, GROSS, LANG, COG);
  const broken = {
    'not an array': { days: 'x' },
    'six days': valid.slice(0, 6),
    'eight days': [...valid, day(GROSS)],
    'a domain without suitable activity': plan(LANG, GROSS, LANG, SELF, GROSS, LANG, COG),
    'same domain on consecutive days': plan(LANG, LANG, GROSS, COG, GROSS, LANG, COG),
    'a selected goal missing': plan(LANG, COG, LANG, COG, LANG, COG, LANG),
    'goals on fewer than 4 days': plan(LANG, COG, GROSS, COG, LANG, COG, COG),
    'difficulty 0': valid.map((d, i) => (i ? d : { ...d, difficulty: 0 })),
    'difficulty 4': valid.map((d, i) => (i ? d : { ...d, difficulty: 4 })),
    'fractional difficulty': valid.map((d, i) => (i ? d : { ...d, difficulty: 1.5 })),
    'difficulty as text': valid.map((d, i) => (i ? d : { ...d, difficulty: '2' })),
    'blank reason': valid.map((d, i) => (i ? d : { ...d, reason: '  ' })),
    'missing reason': valid.map((d, i) => (i ? d : { domain: d.domain, difficulty: 2 })),
    'very long reason': valid.map((d, i) => (i ? d : { ...d, reason: 'a'.repeat(301) })),
    'null day': valid.map((d, i) => (i ? d : null)),
  };
  for (const [name, days] of Object.entries(broken)) assert.ok(planProblem(days, rules), name);
  // three other domains: the non-goal days must spread over them (one goal pushed aside, #39)
  const spread = { allowed: [COG, LANG, GROSS, SELF], targets: [LANG] };
  assert.match(planProblem(plan(LANG, GROSS, LANG, COG, LANG, GROSS, LANG), spread), /non-goal domain/);
  assert.equal(planProblem(plan(LANG, GROSS, LANG, COG, LANG, SELF, LANG), spread), null);
});

test('fallbackPlan follows the rules for every shape of goals and domains', () => {
  const domains = [COG, LANG, GROSS, SELF];
  const cases = [
    { allowed: [GROSS], targets: [] },
    { allowed: [GROSS], targets: [GROSS] },
    { allowed: [COG, GROSS], targets: [GROSS] },
    { allowed: domains, targets: [LANG] },
    { allowed: domains, targets: [LANG, SELF] },
    { allowed: domains, targets: domains },
    { allowed: domains, targets: [] },
    { allowed: [COG, LANG, GROSS, SELF, 'İnce Motor Gelişimi', 'Sosyal ve Duygusal Gelişim'], targets: [COG] },
  ];
  for (const rules of cases) {
    const days = fallbackPlan(rules, []);
    assert.equal(planProblem(days, rules), null, JSON.stringify(rules));
  }
});

test('fallbackPlan sets difficulty from the last feedback only', () => {
  const rules = { allowed: [COG, LANG], targets: [] };
  const difficulties = (feedback) => new Set(fallbackPlan(rules, feedback).map((d) => d.difficulty));
  const fb = (difficulty, feedback) => ({ date: '2026-12-10', domain: COG, difficulty, feedback });
  assert.deepEqual(difficulties([]), new Set([2]));
  assert.deepEqual(difficulties([fb(2, 'kolay')]), new Set([3]));
  assert.deepEqual(difficulties([fb(2, 'zor')]), new Set([1]));
  assert.deepEqual(difficulties([fb(3, 'uygun')]), new Set([3]));
  assert.deepEqual(difficulties([fb(3, 'kolay')]), new Set([3]));
  assert.deepEqual(difficulties([fb(1, 'zor')]), new Set([1]));
  assert.deepEqual(difficulties([fb(1, 'zor'), fb(1, 'kolay')]), new Set([2]));
});

test('buildPrompt lists the allowed domains, goals, age and feedback', () => {
  const rules = { allowed: [COG, LANG], targets: [LANG] };
  const prompt = buildPrompt({ age: 4, feedback: [{ date: '2026-12-10', domain: LANG, difficulty: 2, feedback: 'zor' }] }, rules);
  for (const text of [COG, LANG, '4', 'zor', '"days"']) assert.ok(prompt.includes(text), text);
  // one goal: the only valid layout is spelled out
  assert.match(prompt, /"Dil Gelişimi" 1\., 3\., 5\. ve 7\. günlerde/);
});

test('buildPrompt adds the parent check-in only when given', () => {
  const rules = { allowed: [COG, LANG], targets: [] };
  const checkIn = { energy: 'hareketli', preference: 'masa başı', challenge: 'zorlayıcı' };
  const prompt = buildPrompt({ age: 4, feedback: [], checkIn }, rules);
  for (const text of Object.values(checkIn)) assert.ok(prompt.includes(text), text);
  assert.ok(!buildPrompt({ age: 4, feedback: [] }, rules).includes('bu haftaki gözlemi'));
});

const rules = { allowed: [COG, LANG, GROSS], targets: [LANG] };
const input = { age: 4, feedback: [] };
const geminiPlan = plan(LANG, COG, LANG, GROSS, LANG, COG, LANG);

test('draftPlan uses a valid Gemini plan, even inside a code fence', async () => {
  const log = silentLog();
  const ask = async () => `\`\`\`json\n${JSON.stringify({ days: geminiPlan })}\n\`\`\``;
  assert.deepEqual(await draftPlan({ ask, input, rules, log }), geminiPlan);
  assert.equal(log.warnings.length, 0);
  // anything beyond domain, difficulty and reason (e.g. an activity) is dropped
  const extra = async () => JSON.stringify({ days: geminiPlan.map((d) => ({ ...d, activity: 'Kendi etkinliği', reason: ` ${d.reason} ` })) });
  assert.deepEqual(await draftPlan({ ask: extra, input, rules, log }), geminiPlan);
});

test('draftPlan falls back and logs when Gemini fails, times out or breaks the rules', async () => {
  const replies = {
    error: async () => { throw new Error('Gemini request failed (429): quota'); },
    timeout: () => new Promise(() => {}),
    'not JSON': async () => 'Bu hafta dil çalışalım.',
    'six days': async () => JSON.stringify({ days: geminiPlan.slice(1) }),
    'consecutive domains': async () => JSON.stringify({ days: plan(LANG, LANG, COG, LANG, COG, LANG, COG) }),
  };
  for (const [name, ask] of Object.entries(replies)) {
    const log = silentLog();
    const days = await draftPlan({ ask, input, rules, log, timeoutMs: 20 });
    assert.deepEqual(days, fallbackPlan(rules, []), name);
    assert.equal(log.warnings.length, 1, name);
  }
});

test('worksheetFirst moves a worksheet domain to day 1 only when the plan stays valid', () => {
  const FINE = 'İnce Motor Gelişimi';
  const rules = { allowed: [COG, LANG, FINE], targets: [] };
  const drafted = plan(LANG, COG, FINE, COG, LANG, FINE, COG);
  // swapped with the first later day that keeps the rules
  const moved = worksheetFirst(drafted, rules, [FINE]);
  assert.equal(moved[0].domain, FINE);
  assert.equal(planProblem(moved, rules), null);
  assert.deepEqual(moved.map((d) => d.domain).sort(), drafted.map((d) => d.domain).sort(), 'same days, reordered');
  // already first, or no worksheet domain: unchanged
  assert.equal(worksheetFirst(drafted, rules, [LANG]), drafted);
  assert.equal(worksheetFirst(drafted, rules, []), drafted);
  // no such day to swap: day 1 takes the domain with its own reason
  const noFine = plan(LANG, COG, LANG, COG, LANG, COG, LANG);
  const changed = worksheetFirst(noFine, rules, [FINE]);
  assert.equal(changed[0].domain, FINE);
  assert.match(changed[0].reason, /çalışma kağıdı/);
  // one goal on days 1, 3, 5, 7: any change breaks it, so the plan is kept
  const goal = { allowed: [COG, LANG, FINE], targets: [LANG] };
  const goalPlan = plan(LANG, COG, LANG, FINE, LANG, COG, LANG);
  assert.equal(worksheetFirst(goalPlan, goal, [FINE]), goalPlan);
});
