import { shiftYears } from './dates.js';

// keep in sync with frontend/src/validation.ts
export const MIN_PARENT_AGE = 18;
export const MAX_PARENT_AGE = 100;
export const MAX_CHILD_AGE = 18;
export const MIN_PARENT_GAP = 12; // years a parent must be older than each child

export const invalidParentAge = (birthDate, today) =>
  birthDate > shiftYears(today, -MIN_PARENT_AGE) || birthDate <= shiftYears(today, -MAX_PARENT_AGE - 1);

export const invalidChildAge = (birthDate, today) =>
  birthDate > today || birthDate <= shiftYears(today, -MAX_CHILD_AGE - 1);

export const childTooCloseInAge = (childBirthDate, parentBirthDate) =>
  parentBirthDate !== null && childBirthDate < shiftYears(parentBirthDate, MIN_PARENT_GAP);

// Dates the schema accepts but no real family has. Returns an error or undefined.
// today defaults to tomorrow (UTC) so a date picked "today" in Türkiye (UTC+3) is not in the future.
export function implausibleDates(body, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const parents = [body, body.partner].filter(Boolean);
  if (parents.some((p) => invalidParentAge(p.birthDate, today)))
    return 'Parent age out of range';
  for (const c of body.children) {
    if (invalidChildAge(c.birthDate, today)) return 'Child age out of range';
    if (parents.some((p) => childTooCloseInAge(c.birthDate, p.birthDate))) return 'Child too close in age to a parent';
  }
}
