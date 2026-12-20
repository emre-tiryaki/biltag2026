// `q` is the pool or a transaction client: anything with query(sql, params).

// The materials row that stands for a home printer (migration 015).
const PRINTER = 'Yazıcı';

// { kind } of a printable activity (kind null: Gemini picks), or undefined.
export async function printableActivity(q, activityId) {
  const { rows } = await q.query('SELECT worksheet_kind AS kind FROM activities WHERE id = $1 AND printable', [activityId]);
  return rows[0];
}

// Materials live on the family owner's row, whose id is the familyId.
export async function familyHasPrinter(q, familyId) {
  const { rows } = await q.query('SELECT $2 = ANY(materials) AS has FROM users WHERE id = $1', [familyId, PRINTER]);
  return rows[0]?.has === true;
}

export async function childInterests(q, childId) {
  const { rows } = await q.query(
    'SELECT i.name FROM child_interests ci JOIN interests i ON i.id = ci.interest_id WHERE ci.child_id = $1 ORDER BY i.id',
    [childId],
  );
  return rows.map((row) => row.name);
}

// Interests of every parent in the family: the owner (id = familyId) and the partners.
export async function parentInterests(q, familyId) {
  const { rows } = await q.query(
    `SELECT DISTINCT i.id, i.name FROM user_interests ui JOIN users u ON u.id = ui.user_id JOIN interests i ON i.id = ui.interest_id
     WHERE u.id = $1 OR u.family_id = $1 ORDER BY i.id`,
    [familyId],
  );
  return rows.map((row) => row.name);
}
