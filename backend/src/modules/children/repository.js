// `q` is the pool or a transaction client: anything with query(sql, params).

const toChild = (row) => ({
  id: row.id,
  name: row.name,
  birthDate: row.birth_date,
  developmentGoals: row.development_goals,
  assessmentCompleted: row.assessment_completed,
});

// Returns the new child's id.
export async function insert(q, userId, child) {
  const { rows } = await q.query(
    `INSERT INTO children (user_id, name, gender, birth_date, school, disability, development_goals, development_assessment)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [userId, child.name, child.gender, child.birthDate, child.school, child.disability, child.developmentGoals, child.assessment],
  );
  return rows[0].id;
}

export async function addInterests(q, childId, interestIds) {
  await q.query('INSERT INTO child_interests (child_id, interest_id) SELECT $1, unnest($2::int[])', [childId, interestIds]);
}

export async function listByFamily(q, familyId) {
  const { rows } = await q.query(
    `SELECT id, name, birth_date::text AS birth_date, development_goals,
            development_assessment IS NOT NULL AS assessment_completed
     FROM children WHERE user_id = $1 ORDER BY id`,
    [familyId],
  );
  return rows.map(toChild);
}

// Returns the updated child, or undefined when it does not exist in this family.
export async function updateAssessment(q, { childId, familyId, developmentGoals, assessment }) {
  const { rows } = await q.query(
    `UPDATE children SET development_goals = $1, development_assessment = $2
     WHERE id = $3 AND user_id = $4
     RETURNING id, name, birth_date::text AS birth_date, development_goals, TRUE AS assessment_completed`,
    [developmentGoals, assessment, childId, familyId],
  );
  return rows[0] && toChild(rows[0]);
}
