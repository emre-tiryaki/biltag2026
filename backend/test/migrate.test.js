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

test('migrate applies pending files once, inside one transaction', async () => {
  const fresh = recordingDb([]);
  await migrate(fresh.db, silent);
  assert.deepEqual(fresh.applied, ['001_initial_schema.sql']);
  assert.equal(fresh.statements[0], 'BEGIN');
  assert.equal(fresh.statements.at(-1), 'COMMIT');
  assert.ok(fresh.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));

  const upToDate = recordingDb(['001_initial_schema.sql']);
  await migrate(upToDate.db, silent);
  assert.deepEqual(upToDate.applied, ['001_initial_schema.sql']);
  assert.ok(!upToDate.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));
});
