// `q` is the pool or a transaction client: anything with query(sql, params).

// The child's disability rows: ad for the disability, dd for its detail when the parent gave one.
const DISABILITY_JOINS = `
  LEFT JOIN activity_disabilities ad ON ad.activity_id = a.id AND ad.disability = c.disability
  LEFT JOIN activity_disability_details dd ON dd.activity_id = a.id
    AND dd.disability = c.disability AND dd.detail = c.disability_detail`;

// Activities child $1 may do. Never relaxed: every material is at the family's home (on the
// owner row), and a disability needs an explicit suitability row, unless a row for its detail
// says otherwise. Age is not a filter: activities nearest the child's age are preferred (see
// AGE_GAP), so every age gets suggestions.
const SUITABLE = `
  FROM activities a
  JOIN children c ON c.id = $1
  JOIN users u ON u.id = c.user_id
  ${DISABILITY_JOINS}
  WHERE a.materials <@ u.materials
    AND coalesce(dd.suitable, c.disability IS NULL OR ad.activity_id IS NOT NULL)`;

// The family can get this activity's worksheet: it is printable and there is a printer at home.
const WORKSHEET = "(a.printable AND 'Yazıcı' = ANY(u.materials))";

// Years child aged $2 is outside the activity's range; 0 when the age fits.
const AGE_GAP = 'greatest(a.min_age - $2::int, $2::int - a.max_age, 0)';

const DAY_COLUMNS = `
  d.plan_id, p.start_date::text AS start_date, d.date::text AS date, d.domain, d.difficulty, d.reason, d.feedback,
  a.id AS activity_id, a.title, a.instructions, a.steps, a.materials, a.difficulty AS activity_difficulty,
  ${WORKSHEET} AS worksheet,
  coalesce(dd.adaptation_note, ad.adaptation_note) AS adaptation_note,
  (SELECT coalesce(json_agg(json_build_object('id', x.activity_id, 'title', xa.title, 'feedback', x.feedback) ORDER BY x.id), '[]')
   FROM plan_day_activities x JOIN activities xa ON xa.id = x.activity_id
   WHERE x.plan_id = d.plan_id AND x.date = d.date) AS earlier
  FROM plan_days d
  JOIN weekly_plans p ON p.id = d.plan_id
  JOIN children c ON c.id = p.child_id
  JOIN users u ON u.id = c.user_id
  LEFT JOIN activities a ON a.id = d.activity_id
  ${DISABILITY_JOINS}`;

const toDay = (row) => ({
  date: row.date,
  domain: row.domain,
  difficulty: row.difficulty,
  reason: row.reason,
  feedback: row.feedback,
  activity: row.activity_id && {
    id: row.activity_id,
    title: row.title,
    instructions: row.instructions,
    steps: row.steps,
    materials: row.materials,
    difficulty: row.activity_difficulty,
    adaptationNote: row.adaptation_note,
    // a printable activity and a family printer: the parent is offered a generated worksheet
    worksheet: row.worksheet,
  },
  // activities finished before the current one that day
  earlier: row.earlier,
});

export async function suitableDomains(q, childId) {
  const { rows } = await q.query(`SELECT DISTINCT a.domain ${SUITABLE}`, [childId]);
  return rows.map((row) => row.domain);
}

// Domains with a suitable worksheet activity for a child aged $2; empty without a printer.
export async function worksheetDomains(q, childId, age) {
  const { rows } = await q.query(
    `SELECT DISTINCT a.domain ${SUITABLE} AND ${WORKSHEET} AND $2::int BETWEEN a.min_age AND a.max_age`,
    [childId, age],
  );
  return rows.map((row) => row.domain);
}

// Best suitable activity for the day, other than `exclude`: with `preferWorksheet`, first one with a
// worksheet that fits the child's age when the family has a printer; then nearest the child's age,
// then not done by this child before, then picked for the child's disability detail, then nearest difficulty,
// then most shared interests. `printable: false` leaves out activities with a worksheet. Returns its id, or
// undefined when none is suitable.
export async function pickActivity(q, { childId, age, domain, difficulty, exclude = [], printable = true, preferWorksheet = false }) {
  const { rows } = await q.query(
    `SELECT a.id ${SUITABLE} AND a.domain = $3 AND a.id <> ALL($5::int[]) AND (a.printable IS NOT TRUE OR $6)
     ORDER BY
       NOT (${WORKSHEET} AND $7 AND $2::int BETWEEN a.min_age AND a.max_age),
       ${AGE_GAP},
       EXISTS (SELECT 1 FROM plan_days pd JOIN weekly_plans wp ON wp.id = pd.plan_id
               WHERE wp.child_id = c.id AND pd.activity_id = a.id)
         OR EXISTS (SELECT 1 FROM plan_day_activities pa JOIN weekly_plans wp ON wp.id = pa.plan_id
                    WHERE wp.child_id = c.id AND pa.activity_id = a.id),
       dd.activity_id IS NULL,
       abs(a.difficulty - $4::int),
       (SELECT count(*) FROM child_interests ci JOIN interests i ON i.id = ci.interest_id
        WHERE ci.child_id = c.id AND i.name = ANY(a.interests)) DESC,
       a.id
     LIMIT 1`,
    [childId, age, domain, difficulty, exclude, printable, preferWorksheet],
  );
  return rows[0]?.id;
}

// The child's newest plan that covers today or starts later: a plan finished early is followed by
// the next week's plan right away. Plans never overlap. `complete`: every day has a rated activity.
export async function findCurrentPlan(q, childId, today) {
  const { rows: [plan] } = await q.query(
    `SELECT p.id, p.start_date::text AS start_date,
       NOT EXISTS (SELECT 1 FROM plan_days d WHERE d.plan_id = p.id AND d.feedback IS NULL
         AND NOT EXISTS (SELECT 1 FROM plan_day_activities x WHERE x.plan_id = d.plan_id AND x.date = d.date)) AS complete
     FROM weekly_plans p
     WHERE p.child_id = $1 AND p.start_date > $2::date - 7
     ORDER BY p.start_date DESC LIMIT 1`,
    [childId, today],
  );
  if (!plan) return undefined;
  const { rows } = await q.query(`SELECT ${DAY_COLUMNS} WHERE d.plan_id = $1 ORDER BY d.date`, [plan.id]);
  return { id: plan.id, startDate: plan.start_date, complete: plan.complete, days: rows.map(toDay) };
}

// Every finished activity of these children, newest first: current ones once rated, then the
// day's earlier ones in reverse order.
export async function finishedActivities(q, childIds) {
  const { rows } = await q.query(
    `SELECT p.child_id, a.domain, a.title, f.feedback
     FROM weekly_plans p
     JOIN (
       SELECT plan_id, date, activity_id, feedback, id AS ord FROM plan_day_activities
       UNION ALL
       SELECT plan_id, date, activity_id, feedback, 2147483647 FROM plan_days WHERE feedback IS NOT NULL
     ) f ON f.plan_id = p.id
     JOIN activities a ON a.id = f.activity_id
     WHERE p.child_id = ANY($1::int[])
     ORDER BY f.date DESC, f.ord DESC`,
    [childIds],
  );
  return rows;
}

// Inserts the plan and its days unless one already starts that day (a concurrent request won).
export async function insertPlan(q, { childId, startDate, days }) {
  const { rows } = await q.query(
    'INSERT INTO weekly_plans (child_id, start_date) VALUES ($1, $2) ON CONFLICT (child_id, start_date) DO NOTHING RETURNING id',
    [childId, startDate],
  );
  if (!rows[0]) return;
  await q.query(
    `INSERT INTO plan_days (plan_id, date, domain, difficulty, reason)
     SELECT $1, $2::date + (t.i - 1)::int, t.domain, t.difficulty, t.reason
     FROM unnest($3::text[], $4::int[], $5::text[]) WITH ORDINALITY AS t(domain, difficulty, reason, i)`,
    [rows[0].id, startDate, days.map((d) => d.domain), days.map((d) => d.difficulty), days.map((d) => d.reason)],
  );
}

export async function findDay(q, childId, date) {
  const { rows } = await q.query(`SELECT ${DAY_COLUMNS} WHERE p.child_id = $1 AND d.date = $2`, [childId, date]);
  return rows[0] && { planId: rows[0].plan_id, startDate: rows[0].start_date, ...toDay(rows[0]) };
}

// Pins only an unopened day, so a concurrent open keeps the first choice.
export async function pinActivity(q, { planId, date, activityId }) {
  await q.query(
    'UPDATE plan_days SET activity_id = $3 WHERE plan_id = $1 AND date = $2 AND activity_id IS NULL',
    [planId, date, activityId],
  );
}

// Swaps the unrated current activity for `activityId`, so a concurrent swap changes nothing.
export async function replaceActivity(q, { planId, date, currentId, activityId }) {
  await q.query(
    'UPDATE plan_days SET activity_id = $4 WHERE plan_id = $1 AND date = $2 AND activity_id = $3 AND feedback IS NULL',
    [planId, date, currentId, activityId],
  );
}

// Moves the rated current activity to the day's earlier ones and makes `activityId` current.
// The row lock makes a concurrent call find `currentId` gone and change nothing.
export async function nextActivity(q, { planId, date, currentId, activityId }) {
  await q.query(
    `WITH old AS (
       SELECT activity_id, feedback FROM plan_days
       WHERE plan_id = $1 AND date = $2 AND activity_id = $3 AND feedback IS NOT NULL FOR UPDATE
     ), moved AS (
       INSERT INTO plan_day_activities (plan_id, date, activity_id, feedback)
       SELECT $1, $2, activity_id, feedback FROM old
     )
     UPDATE plan_days SET activity_id = $4, feedback = NULL
     WHERE plan_id = $1 AND date = $2 AND EXISTS (SELECT 1 FROM old)`,
    [planId, date, currentId, activityId],
  );
}

// Returns whether an opened day was updated.
export async function setFeedback(q, { childId, date, feedback }) {
  const { rowCount } = await q.query(
    `UPDATE plan_days d SET feedback = $3 FROM weekly_plans p
     WHERE p.id = d.plan_id AND p.child_id = $1 AND d.date = $2 AND d.activity_id IS NOT NULL`,
    [childId, date, feedback],
  );
  return rowCount > 0;
}

// Feedback on days from `since` on, oldest first; what Gemini and the fallback may use.
export async function recentFeedback(q, childId, since) {
  const { rows } = await q.query(
    `SELECT d.date::text AS date, d.domain, d.difficulty, f.feedback
     FROM plan_days d JOIN weekly_plans p ON p.id = d.plan_id
     CROSS JOIN LATERAL (
       SELECT x.feedback, x.id FROM plan_day_activities x WHERE x.plan_id = d.plan_id AND x.date = d.date
       UNION ALL SELECT d.feedback, NULL WHERE d.feedback IS NOT NULL
     ) f
     WHERE p.child_id = $1 AND d.date >= $2
     ORDER BY d.date, f.id NULLS LAST`,
    [childId, since],
  );
  return rows;
}
