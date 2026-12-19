// Mirrors the backend rules in backend/src/shared/schemas.js (name pattern) and backend/src/shared/family-rules.js (implausibleDates): keep in sync.
export const MIN_PARENT_AGE = 18;
export const MAX_PARENT_AGE = 100;
export const MAX_CHILD_AGE = 18;
export const MIN_PARENT_GAP = 12;

// \p{M}: combining marks, e.g. a pasted NFD "Ş" (S + U+0327)
const NAME = /^\s*\p{L}[\p{L}\p{M}\s'.-]*$/u;
// empty is not an error to show: the step just stays invalid
export const badName = (s: string) => s !== '' && !NAME.test(s);
export const okName = (s: string) => NAME.test(s);

const shiftYears = (date: string, n: number) => `${String(Number(date.slice(0, 4)) + n).padStart(4, '0')}${date.slice(4)}`;

export function parentDateError(birthDate: string, today: string) {
  if (birthDate > shiftYears(today, -MIN_PARENT_AGE)) return `Ebeveyn en az ${MIN_PARENT_AGE} yaşında olmalı. Yılı kontrol eder misin?`;
  if (birthDate <= shiftYears(today, -MAX_PARENT_AGE - 1)) return 'Bu tarih çok eski görünüyor. Yılı kontrol eder misin?';
}

export function childDateError(birthDate: string, parentBirthDates: string[], today: string) {
  if (birthDate > today) return 'Doğum tarihi gelecekte olamaz.';
  if (birthDate <= shiftYears(today, -MAX_CHILD_AGE - 1)) return `Çocuk en fazla ${MAX_CHILD_AGE} yaşında olabilir.`;
  if (parentBirthDates.some((p) => p && birthDate < shiftYears(p, MIN_PARENT_GAP)))
    return `Ebeveyn çocuktan en az ${MIN_PARENT_GAP} yaş büyük olmalı. Tarihleri kontrol eder misin?`;
}
