// `q` is the pool or a transaction client: anything with query(sql, params).

// The materials row that stands for a home printer (migration 015).
const PRINTER = 'Yazıcı';

export async function isPrintable(q, activityId) {
  const { rows } = await q.query('SELECT printable FROM activities WHERE id = $1', [activityId]);
  return rows[0]?.printable === true;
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
