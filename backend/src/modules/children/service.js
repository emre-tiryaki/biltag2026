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

const RECENT_PER_DOMAIN = 3;

// Profiles plus what each child has done so far, per development domain: most activities first,
// each with how many were finished and the latest few (title and the parent's feedback).
async function withLearned(db, list, date) {
  const rows = await plans.finishedActivities(db, list.map((child) => child.id));
  return list.map((child) => {
    const domains = new Map();
    for (const row of rows.filter((r) => r.child_id === child.id)) {
      const domain = domains.get(row.domain) ?? { domain: row.domain, count: 0, recent: [] };
      domain.count += 1;
      if (domain.recent.length < RECENT_PER_DOMAIN && !domain.recent.some((a) => a.title === row.title))
        domain.recent.push({ title: row.title, feedback: row.feedback });
      domains.set(row.domain, domain);
    }
    return { ...childProfile(child, date), learned: [...domains.values()].sort((a, b) => b.count - a.count) };
  });
}

export async function listProfiles(db, { familyId, date }) {
  return withLearned(db, await children.listByFamily(db, familyId), date);
}

export async function saveAssessment(db, { childId, familyId, developmentGoals, date }) {
  const child = await children.updateAssessment(db, { childId, familyId, developmentGoals });
  if (!child) throw notFound('Child not found');
  return (await withLearned(db, [child], date))[0];
}
