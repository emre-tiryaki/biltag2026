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
    family_id IS NOT NULL AND consent_at IS NULL AS "consentRequired" FROM users
    WHERE email = $1 AND (family_id IS NULL OR email_verified_at IS NOT NULL)`, [email]);
  return rows[0];
}

export async function lockAccount(q, userId) {
  const { rows: [account] } = await q.query(
    `SELECT email, password_hash AS "passwordHash", family_id AS "familyId",
            family_id IS NOT NULL AND email_verified_at IS NULL AS "invitationPending"
     FROM users WHERE id = $1 FOR NO KEY UPDATE`, [userId],
  );
  return account;
}

export async function findPendingPartner(q, ownerId) {
  const { rows: [partner] } = await q.query(
    'SELECT id FROM users WHERE family_id = $1 AND email_verified_at IS NULL', [ownerId],
  );
  return partner?.id;
}

export async function findRecoveryAccount(q, email) {
  const { rows: [account] } = await q.query(
    `SELECT id, CASE WHEN family_id IS NOT NULL AND email_verified_at IS NULL
                     THEN 'invite' ELSE 'reset' END AS purpose FROM users WHERE email = $1`, [email],
  );
  return account;
}

export async function storeAccountLink(q, userId, purpose, digest, seconds) {
  const { rowCount } = await q.query(
    `INSERT INTO account_links (user_id, purpose, digest, expires_at)
     VALUES ($1, $2, $3, now() + $4 * INTERVAL '1 second')
     ON CONFLICT (user_id, purpose) DO UPDATE SET
       digest = EXCLUDED.digest, issued_at = EXCLUDED.issued_at, expires_at = EXCLUDED.expires_at
     WHERE account_links.issued_at <= now() - INTERVAL '1 minute'`,
    [userId, purpose, digest, seconds],
  );
  return rowCount > 0;
}

export async function findStoredAccountLink(q, userId, purpose) {
  const { rows: [link] } = await q.query(
    'SELECT digest, issued_at, expires_at FROM account_links WHERE user_id = $1 AND purpose = $2',
    [userId, purpose],
  );
  return link;
}

export async function findAccountLink(q, purpose, digest) {
  const { rows: [link] } = await q.query(
    `SELECT user_id FROM account_links WHERE purpose = $1 AND digest = $2 AND expires_at > clock_timestamp()`,
    [purpose, digest],
  );
  return link?.user_id;
}

export async function restoreAccountLink(q, failedDigest, previous) {
  if (previous) {
    await q.query(
      'UPDATE account_links SET digest = $2, issued_at = $3, expires_at = $4 WHERE digest = $1',
      [failedDigest, previous.digest, previous.issued_at, previous.expires_at],
    );
  } else {
    await q.query('DELETE FROM account_links WHERE digest = $1', [failedDigest]);
  }
}

export async function updatePendingEmail(q, userId, email) {
  const { rowCount } = await q.query(
    'UPDATE users SET email = $2 WHERE id = $1 AND family_id IS NOT NULL AND email_verified_at IS NULL',
    [userId, email],
  );
  return rowCount > 0;
}

export async function clearAccountLinks(q, userId) {
  await q.query('DELETE FROM account_links WHERE user_id = $1', [userId]);
}

export async function savePassword(q, userId, passwordHash, purpose) {
  await q.query(
    `UPDATE users SET password_hash = $2,
       email_verified_at = CASE WHEN $3::text IS NOT NULL THEN COALESCE(email_verified_at, now()) ELSE email_verified_at END,
       consent_at = CASE WHEN $3 = 'invite' THEN NULL ELSE consent_at END,
       consent_version = CASE WHEN $3 = 'invite' THEN NULL ELSE consent_version END
     WHERE id = $1`,
    [userId, passwordHash, purpose],
  );
  await clearAccountLinks(q, userId);
  await q.query('DELETE FROM auth_sessions WHERE user_id = $1', [userId]);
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
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = $1 AND s.expires_at > now() AND (u.family_id IS NULL OR u.email_verified_at IS NOT NULL)`, [id]);
  return rows[0];
}

export async function deleteSession(q, id) {
  await q.query('DELETE FROM auth_sessions WHERE id = $1', [id]);
}
