export async function findParent(q, userId) {
  const { rows: [parent] } = await q.query(
    `SELECT COALESCE(u.family_id, u.id) AS "familyId", u.email, u.first_name AS "firstName", u.last_name AS "lastName",
            u.birth_date::text AS "birthDate", u.role,
            ARRAY(SELECT interest_id FROM user_interests WHERE user_id = u.id ORDER BY interest_id) AS interests
     FROM users AS u WHERE u.id = $1`,
    [userId],
  );
  return parent;
}

// The family's other parent, if any.
export async function findPartner(q, familyId, userId) {
  const { rows: [partner] } = await q.query(
    `SELECT email, first_name AS "firstName", last_name AS "lastName", role,
            family_id IS NOT NULL AND email_verified_at IS NULL AS "invitationPending"
     FROM users WHERE (id = $1 OR family_id = $1) AND id <> $2`,
    [familyId, userId],
  );
  return partner ?? null;
}

// Serialize profile edits within the same family so both sides of age checks stay consistent.
export async function lockFamily(q, userId) {
  const { rows: [family] } = await q.query(
    `SELECT id FROM users
     WHERE id = (SELECT COALESCE(family_id, id) FROM users WHERE id = $1)
     FOR UPDATE`,
    [userId],
  );
  return family?.id;
}

export async function listChildren(q, familyId) {
  const { rows } = await q.query(
    `SELECT c.id, c.name, c.gender, c.birth_date::text AS "birthDate", c.school, c.disability,
            c.disability_detail AS "disabilityDetail",
            ARRAY(SELECT interest_id FROM child_interests WHERE child_id = c.id ORDER BY interest_id) AS interests
     FROM children AS c WHERE c.user_id = $1 ORDER BY c.id`,
    [familyId],
  );
  return rows;
}

export async function listParentBirthDates(q, familyId) {
  const { rows } = await q.query(
    'SELECT birth_date::text AS "birthDate" FROM users WHERE id = $1 OR family_id = $1',
    [familyId],
  );
  return rows.map((row) => row.birthDate);
}

export async function updateParent(q, userId, { firstName, lastName, birthDate, role }) {
  await q.query(
    'UPDATE users SET first_name = $1, last_name = $2, birth_date = $3, role = $4 WHERE id = $5',
    [firstName, lastName, birthDate, role, userId],
  );
}

// Home materials live on the family owner's row, whose id is the familyId.
export async function findMaterials(q, familyId) {
  const { rows: [family] } = await q.query('SELECT materials FROM users WHERE id = $1', [familyId]);
  return family?.materials ?? [];
}

export async function updateMaterials(q, familyId, materials) {
  await q.query('UPDATE users SET materials = $1 WHERE id = $2', [materials, familyId]);
}

export async function updateChild(q, familyId, childId, { name, gender, birthDate, school, disability, disabilityDetail }) {
  const { rows: [child] } = await q.query(
    `UPDATE children SET name = $1, gender = $2, birth_date = $3, school = $4, disability = $5, disability_detail = $6
     WHERE id = $7 AND user_id = $8
     RETURNING id, name, birth_date::text AS "birthDate", development_goals AS "developmentGoals",
               assessment_completed AS "assessmentCompleted"`,
    [name, gender, birthDate, school, disability, disabilityDetail, childId, familyId],
  );
  return child;
}
