import { randomInt } from 'node:crypto';
import { ageOn } from '../../shared/dates.js';
import { AppError, badRequest, notFound } from '../../shared/errors.js';
import * as children from '../children/repository.js';
import { draftWorksheet } from './generator.js';
import * as worksheets from './repository.js';

// A fresh worksheet for a printable activity. Nothing is stored: the parent's browser keeps it.
export async function createWorksheet({ db, childId, familyId, today, activityId, difficulty, ask, log }) {
  const child = (await children.listByFamily(db, familyId)).find((c) => c.id === childId);
  if (!child) throw notFound('Child not found');
  const activity = await worksheets.printableActivity(db, activityId);
  if (!activity) throw badRequest('Activity has no worksheet');
  if (!(await worksheets.familyHasPrinter(db, familyId))) throw new AppError(422, 'Printer not in family materials');
  const interests = await worksheets.childInterests(db, childId);
  const parentInterests = await worksheets.parentInterests(db, familyId);
  const input = { age: ageOn(child.birthDate, today), interests, parentInterests, difficulty, kind: activity.kind ?? undefined };
  return draftWorksheet({ ask, input, seed: randomInt(2 ** 31), log });
}
