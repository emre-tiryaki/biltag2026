// `q` is the pool or a transaction client: anything with query(sql, params).

// Returns the new user's id, or undefined when the email is taken.
export async function insert(q, user) {
  const { rows } = await q.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, birth_date, role, materials, family_id, daily_minutes, consent_at, consent_version)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $10::text IS NOT NULL THEN now() END, $10)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [user.email, user.passwordHash, user.firstName, user.lastName, user.birthDate, user.role, user.materials, user.familyId, user.dailyMinutes, user.consentVersion],
  );
  return rows[0]?.id;
}

export async function addInterests(q, userId, interestIds) {
  await q.query('INSERT INTO user_interests (user_id, interest_id) SELECT $1, unnest($2::int[])', [userId, interestIds]);
}

export async function replaceInterests(q, userId, interestIds) {
  await q.query('DELETE FROM user_interests WHERE user_id = $1', [userId]);
  await addInterests(q, userId, interestIds);
}

export async function findCredentials(q, email) {
  const { rows } = await q.query(`SELECT id, password_hash AS "passwordHash",
    family_id IS NOT NULL AND consent_at IS NULL AS "consentRequired" FROM users WHERE email = $1`, [email]);
  return rows[0];
}

export async function acceptPartnerConsent(q, userId, version) {
  await q.query(`UPDATE users SET consent_at = now(), consent_version = $2
    WHERE id = $1 AND family_id IS NOT NULL AND consent_at IS NULL`, [userId, version]);
}

export async function insertSession(q, userId, { id, maxAge }) {
  await q.query(
    `WITH expired AS (DELETE FROM auth_sessions WHERE expires_at <= now())
     INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, now() + $3 * INTERVAL '1 second')`,
    [id, userId, maxAge],
  );
}

export async function findSessionUser(q, id) {
  const { rows } = await q.query(`SELECT u.id, u.email, COALESCE(u.family_id, u.id) AS "familyId",
    u.family_id IS NOT NULL AND u.consent_at IS NULL AS "consentRequired"
    FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.expires_at > now()`, [id]);
  return rows[0];
}

export async function deleteSession(q, id) {
  await q.query('DELETE FROM auth_sessions WHERE id = $1', [id]);
}
