// `q` is the pool or a transaction client: anything with query(sql, params).

// Returns the new user's id, or undefined when the email is taken.
export async function insert(q, user) {
  const { rows } = await q.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, birth_date, role, materials, family_id, daily_minutes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (email) DO NOTHING RETURNING id`,
    [user.email, user.passwordHash, user.firstName, user.lastName, user.birthDate, user.role, user.materials, user.familyId, user.dailyMinutes],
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

// family_id is set only on a partner account; children belong to the family owner
export async function findCredentials(q, email) {
  const { rows } = await q.query('SELECT id, password_hash, COALESCE(family_id, id) AS family_id FROM users WHERE email = $1', [email]);
  return rows[0] && { id: rows[0].id, passwordHash: rows[0].password_hash, familyId: rows[0].family_id };
}
