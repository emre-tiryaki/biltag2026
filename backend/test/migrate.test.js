import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { migrate } from '../src/db/migrate.js';

function recordingDb({ legacy, history, failOn } = {}) {
  const statements = [];
  const query = async (sql) => {
    statements.push(sql);
    if (failOn && sql.includes(failOn)) throw new Error('migration failed');
    if (sql.includes('to_regclass')) return { rows: [{ has_legacy_table: legacy !== undefined }] };
    if (sql.includes('obj_description')) return { rows: history ? [{ applied: JSON.stringify(history) }] : [] };
    if (sql === 'SELECT name FROM schema_migrations') return { rows: (legacy ?? []).map((name) => ({ name })) };
    return { rows: [] };
  };
  return { statements, db: { connect: async () => ({ query, release() {} }) } };
}

const silent = { info() {} };
const baseline = '001_initial_schema.sql';
const removal = '002_remove_development_assessment.sql';
const all = readdirSync(new URL('../src/db/migrations/', import.meta.url)).filter((file) => file.endsWith('.sql')).sort();

const historyStatement = `COMMENT ON SCHEMA biltag_migration_history IS '${JSON.stringify(all)}'`;

test('migrate initializes a fresh database without creating a history table', async () => {
  const fresh = recordingDb();
  await migrate(fresh.db, silent);
  assert.equal(fresh.statements[0], 'BEGIN');
  assert.equal(fresh.statements[1], 'SELECT pg_advisory_xact_lock($1)');
  assert.equal(fresh.statements.at(-1), 'COMMIT');
  assert.equal(fresh.statements.at(-2), historyStatement);
  assert.ok(fresh.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));
  assert.ok(!fresh.statements.some((sql) => /CREATE TABLE.*schema_migrations/.test(sql)));
});

test('migrate imports legacy history and applies only pending files before dropping the table', async () => {
  const existing = recordingDb({ legacy: [baseline] });
  await migrate(existing.db, silent);
  assert.ok(!existing.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));
  const schemaChange = existing.statements.find((sql) => sql.includes('DROP COLUMN development_assessment'));
  assert.ok(schemaChange);
  assert.match(schemaChange, /SET assessment_completed = TRUE\s+WHERE development_assessment IS NOT NULL;\s+ALTER TABLE children DROP COLUMN development_assessment;/);
  assert.deepEqual(existing.statements.slice(-3), [historyStatement, 'DROP TABLE schema_migrations', 'COMMIT']);
});

test('migrate skips files already tracked in metadata on restart', async () => {
  const upToDate = recordingDb({ history: all });
  await migrate(upToDate.db, silent);
  assert.ok(!upToDate.statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS users')));
  assert.ok(!upToDate.statements.some((sql) => sql.includes('DROP COLUMN development_assessment')));
  assert.ok(!upToDate.statements.some((sql) => sql.includes('ADD COLUMN daily_minutes')));
  assert.ok(!upToDate.statements.includes(historyStatement));
  assert.ok(!upToDate.statements.includes('DROP TABLE schema_migrations'));
});

test('migrate adds daily minutes to an existing users table', async () => {
  const existing = recordingDb({ history: [baseline, removal] });
  await migrate(existing.db, silent);
  assert.ok(!existing.statements.some((sql) => sql.includes('DROP COLUMN development_assessment')));
  assert.ok(existing.statements.some((sql) => sql.includes('ALTER TABLE users ADD COLUMN daily_minutes')));
  assert.deepEqual(existing.statements.slice(-2), [historyStatement, 'COMMIT']);
});

test('migrate rolls back and keeps legacy history if a pending migration fails', async () => {
  const existing = recordingDb({ legacy: [baseline], failOn: 'DROP COLUMN development_assessment' });
  await assert.rejects(migrate(existing.db, silent), /migration failed/);
  assert.equal(existing.statements.at(-1), 'ROLLBACK');
  assert.ok(!existing.statements.includes(historyStatement));
  assert.ok(!existing.statements.includes('DROP TABLE schema_migrations'));
});
