import { ageOn } from '../../shared/dates.js';
import { notFound } from '../../shared/errors.js';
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

export async function listProfiles(db, { familyId, date }) {
  return (await children.listByFamily(db, familyId)).map((child) => childProfile(child, date));
}

export async function saveAssessment(db, { childId, familyId, developmentGoals, date }) {
  const child = await children.updateAssessment(db, { childId, familyId, developmentGoals });
  if (!child) throw notFound('Child not found');
  return childProfile(child, date);
}
