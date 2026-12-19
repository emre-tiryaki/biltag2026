// JSON Schema fragments reused by several modules' request schemas.

export const email = { type: 'string', format: 'email', maxLength: 254 };
export const password = { type: 'string', minLength: 8, maxLength: 72 }; // bcrypt ignores bytes past 72
// letters (and combining marks), spaces, apostrophes, dots and hyphens; must start with a letter (keep in sync with frontend/src/validation.ts)
export const name = { type: 'string', minLength: 1, maxLength: 50, pattern: "^\\s*\\p{L}[\\p{L}\\p{M}\\s'.-]*$" };
export const date = { type: 'string', format: 'date' };
export const interestIds = { type: 'array', maxItems: 50, uniqueItems: true, items: { type: 'integer', minimum: 1 } };
export const id = { type: 'integer', minimum: 1, maximum: 2147483647 }; // Postgres INT
