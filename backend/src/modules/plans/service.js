import { withTransaction } from '../../db/transaction.js';
import { addDays, ageOn } from '../../shared/dates.js';
import { AppError, badRequest, conflict, notFound } from '../../shared/errors.js';
import * as children from '../children/repository.js';
import { DEVELOPMENT_GOALS } from '../development/domain.js';
import { draftPlan, PLAN_LENGTH, worksheetFirst } from './planner.js';
import * as plans from './repository.js';

const FEEDBACK_WINDOW_DAYS = 14;
const noSuitableActivity = () => new AppError(422, 'No suitable activities for this child');

async function childInFamily(db, childId, familyId) {
  const child = (await children.listByFamily(db, familyId)).find((c) => c.id === childId);
  if (!child) throw notFound('Child not found');
  return child;
}

const planView = ({ complete, ...plan }) => plan;

// The current plan, without creating one. A finished plan is no longer current.
export async function findPlan({ db, childId, familyId, today }) {
  await childInFamily(db, childId, familyId);
  const plan = await plans.findCurrentPlan(db, childId, today);
  if (!plan || plan.complete) throw notFound('No plan for this week');
  return planView(plan);
}

// Returns the current plan, creating it when there is none. A finished plan is followed by
// the next 7 days at once, so plans never overlap.
export async function currentPlan({ db, childId, familyId, today, checkIn, ask, log }) {
  const child = await childInFamily(db, childId, familyId);
  const existing = await plans.findCurrentPlan(db, childId, today);
  if (existing && !existing.complete) return planView(existing);
  const startDate = existing ? addDays(existing.startDate, PLAN_LENGTH) : today;

  const age = ageOn(child.birthDate, today);
  const suitable = await plans.suitableDomains(db, childId);
  if (!suitable.length) throw noSuitableActivity();
  const rules = {
    allowed: DEVELOPMENT_GOALS.filter((goal) => suitable.includes(goal)),
    targets: DEVELOPMENT_GOALS.filter((goal) => suitable.includes(goal) && child.developmentGoals.includes(goal)),
  };
  const feedback = await plans.recentFeedback(db, childId, addDays(today, -FEEDBACK_WINDOW_DAYS));
  // Gemini runs outside the transaction so no pooled connection waits on it
  const drafted = await draftPlan({ ask, input: { age, feedback, checkIn }, rules, log });
  // with a printer at home the week starts with a worksheet
  const days = worksheetFirst(drafted, rules, await plans.worksheetDomains(db, childId, age));
  // a concurrent request for the same child may have inserted first; both then return that plan
  await withTransaction(db, (tx) => plans.insertPlan(tx, { childId, startDate, days }));
  return planView(await plans.findCurrentPlan(db, childId, today));
}

const finished = (day) => Boolean(day.feedback || day.earlier.length);

// Pins an activity to a day of the plan on first open and returns the day. A future day opens
// once the day before it is finished; a plan's first day has none (the plan before is finished).
export async function openDay({ db, childId, familyId, today, date }) {
  const child = await childInFamily(db, childId, familyId);
  const day = await plans.findDay(db, childId, date);
  if (!day) throw notFound('No plan for this day');
  if (day.activity) return dayView(day);
  const before = date > today && await plans.findDay(db, childId, addDays(date, -1));
  if (before && !finished(before)) throw badRequest('Finish the previous day first');

  const activityId = await plans.pickActivity(db, {
    childId, age: ageOn(child.birthDate, today), domain: day.domain, difficulty: day.difficulty,
    preferWorksheet: date === day.startDate,
  });
  if (!activityId) throw noSuitableActivity();
  await plans.pinActivity(db, { planId: day.planId, date, activityId });
  return dayView(await plans.findDay(db, childId, date));
}

// After the current activity is rated, swaps in another one of the day's domain not done that day.
export async function nextActivity({ db, childId, familyId, today, date }) {
  const child = await childInFamily(db, childId, familyId);
  const day = await plans.findDay(db, childId, date);
  if (!day) throw notFound('No plan for this day');
  if (!day.feedback) throw conflict('Rate the current activity first');

  const activityId = await plans.pickActivity(db, {
    childId, age: ageOn(child.birthDate, today), domain: day.domain, difficulty: day.difficulty,
    exclude: [day.activity.id, ...day.earlier.map((a) => a.id)],
  });
  if (!activityId) throw noSuitableActivity();
  await plans.nextActivity(db, { planId: day.planId, date, currentId: day.activity.id, activityId });
  return dayView(await plans.findDay(db, childId, date));
}

// Instead of a printable activity's worksheet: another activity of the day's domain without one.
export async function plainActivity({ db, childId, familyId, today, date }) {
  const child = await childInFamily(db, childId, familyId);
  const day = await plans.findDay(db, childId, date);
  if (!day) throw notFound('No plan for this day');
  if (!day.activity?.worksheet || day.feedback) throw conflict('Only an unrated activity with a worksheet can be swapped');

  const activityId = await plans.pickActivity(db, {
    childId, age: ageOn(child.birthDate, today), domain: day.domain, difficulty: day.difficulty,
    exclude: [day.activity.id], printable: false,
  });
  if (!activityId) throw noSuitableActivity();
  await plans.replaceActivity(db, { planId: day.planId, date, currentId: day.activity.id, activityId });
  return dayView(await plans.findDay(db, childId, date));
}

export async function saveFeedback({ db, childId, familyId, date, feedback }) {
  await childInFamily(db, childId, familyId);
  if (!(await plans.setFeedback(db, { childId, date, feedback }))) {
    if (!(await plans.findDay(db, childId, date))) throw notFound('No plan for this day');
    throw conflict('Open the activity before giving feedback');
  }
  return dayView(await plans.findDay(db, childId, date));
}

const dayView = ({ planId, startDate, ...day }) => day;
