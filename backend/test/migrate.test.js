import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../src/db/migrate.js';

// Records statements; schema_migrations starts with `applied` rows.
function recordingDb(applied) {
  const statements = [];
  const query = async (sql, params) => {
    statements.push(sql);
    if (sql === 'SELECT name FROM schema_migrations') return { rows: applied.map((name) => ({ name })) };
    if (sql.startsWith('INSERT INTO schema_migrations')) applied.push(params[0]);
    return { rows: [] };
  };
  return { statements, applied, db: { query, connect: async () => ({ query, release() {} }) } };
}

const silent = { info() {} };
const baseline = '001_initial_schema.sql';
const removal = '002_remove_development_assessment.sql';

test('migrate applies pending files once, inside one transaction', async () => {
  const fresh = recordingDb([]);
  await migrate(fresh.db, silent);
  assert.deepEqual(fresh.applied, [baseline, removal]);
  assert.equal(fresh.statements[0], 'BEGIN');
  assert.equal(fresh.statements.at(-1), 'COMMIT');
  assert.ok(fresh.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));

  const existing = recordingDb([baseline]);
  await migrate(existing.db, silent);
  assert.deepEqual(existing.applied, [baseline, removal]);
  const schemaChange = existing.statements.find((sql) => sql.includes('DROP COLUMN development_assessment'));
  assert.ok(schemaChange);
  assert.match(schemaChange, /SET assessment_completed = TRUE\s+WHERE development_assessment IS NOT NULL;\s+ALTER TABLE children DROP COLUMN development_assessment;/);

  const upToDate = recordingDb([baseline, removal]);
  await migrate(upToDate.db, silent);
  assert.deepEqual(upToDate.applied, [baseline, removal]);
  assert.ok(!upToDate.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));
  assert.ok(!upToDate.statements.some((sql) => sql.includes('DROP COLUMN development_assessment')));
});
