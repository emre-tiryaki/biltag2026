import { ageOn } from '../../shared/dates.js';
import { notFound } from '../../shared/errors.js';
import * as plans from '../plans/repository.js';
import * as children from './repository.js';

// What the API shows of a child: never the raw answers or scores.
export function childProfile(child, date) {
  const age = ageOn(child.birthDate, date);
  return {
    id: child.id,
    name: child.name,
    age,
    assessmentCompleted: child.assessmentCompleted,
    developmentGoals: child.developmentGoals,
  };
}

// Profiles plus each child's own progress in the plan covering `date`; null when there is none.
async function withProgress(db, list, date) {
  const progress = await plans.weekProgress(db, list.map((child) => child.id), date);
  return list.map((child) => {
    const row = progress.find((p) => p.child_id === child.id);
    return { ...childProfile(child, date), weekProgress: row ? { done: row.done, total: row.total } : null };
  });
}

export async function listProfiles(db, { familyId, date }) {
  return withProgress(db, await children.listByFamily(db, familyId), date);
}

export async function saveAssessment(db, { childId, familyId, developmentGoals, date }) {
  const child = await children.updateAssessment(db, { childId, familyId, developmentGoals });
  if (!child) throw notFound('Child not found');
  return (await withProgress(db, [child], date))[0];
}
