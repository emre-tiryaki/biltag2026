// Dates are plain 'YYYY-MM-DD' strings throughout, as Postgres DATE::text and JSON give them.

export const istanbulDate = (date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

export const shiftYears = (date, n) => `${String(Number(date.slice(0, 4)) + n).padStart(4, '0')}${date.slice(4)}`;

// Full years between birthDate and date.
export function ageOn(birthDate, date) {
  return Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4))
    - Number(date.slice(5) < birthDate.slice(5));
}

export const addDays = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
