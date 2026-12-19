// `q` is the pool or a transaction client: anything with query(sql, params).

export async function listInterests(q) {
  return (await q.query('SELECT id, name, icon FROM interests ORDER BY id')).rows;
}

export async function listMaterials(q) {
  return (await q.query('SELECT id, name, icon FROM materials ORDER BY id')).rows;
}

// How many of `names` exist in the materials table.
export async function countKnownMaterials(q, names) {
  const { rows } = await q.query('SELECT count(*)::int AS n FROM materials WHERE name = ANY($1)', [names]);
  return rows[0].n;
}
