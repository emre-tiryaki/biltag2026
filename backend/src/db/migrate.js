import { readdir, readFile } from 'node:fs/promises';
import { escapeLiteral } from 'pg';
import { withTransaction } from './transaction.js';

const MIGRATIONS_DIR = new URL('./migrations/', import.meta.url);
const LOCK_ID = 724519; // any constant; shared by every instance of this app
const HISTORY_PREFIX = 'biltag:migrations=';

// Applies migrations/*.sql that have not run yet, in file-name order, all in one transaction.
// Files are immutable once merged: change the schema by adding a new numbered file.
export async function migrate(db, log) {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
  await withTransaction(db, async (tx) => {
    // only one instance migrates when several boot at once
    await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    const { rows: [{ description }] } = await tx.query(
      "SELECT obj_description(to_regclass('users'), 'pg_class') AS description",
    );
    const descriptionLines = description?.split('\n') ?? [];
    const historyIndex = descriptionLines.findIndex((line) => line.startsWith(HISTORY_PREFIX));
    const applied = new Set();
    if (historyIndex !== -1) {
      const [historyLine] = descriptionLines.splice(historyIndex, 1);
      for (const name of JSON.parse(historyLine.slice(HISTORY_PREFIX.length))) applied.add(name);
    }

    const { rows: [legacySchema] } = await tx.query(`
      SELECT obj_description(oid, 'pg_namespace') AS applied
      FROM pg_namespace
      WHERE nspname = 'biltag_migration_history'
    `);
    for (const name of JSON.parse(legacySchema?.applied ?? '[]')) applied.add(name);
    const { rows: [legacy] } = await tx.query(
      "SELECT to_regclass('schema_migrations') IS NOT NULL AS has_legacy_table",
    );
    if (legacy.has_legacy_table) {
      const { rows } = await tx.query('SELECT name FROM schema_migrations');
      for (const { name } of rows) applied.add(name);
    }

    const pending = files.filter((name) => !applied.has(name));
    for (const file of pending) {
      await tx.query(await readFile(new URL(file, MIGRATIONS_DIR), 'utf8'));
      applied.add(file);
      log.info({ migration: file }, 'migration applied');
    }

    if (pending.length || legacySchema || legacy.has_legacy_table) {
      descriptionLines.push(HISTORY_PREFIX + JSON.stringify([...applied].sort()));
      // COMMENT requires a SQL literal: https://www.postgresql.org/docs/17/sql-comment.html
      await tx.query(`COMMENT ON TABLE users IS ${escapeLiteral(descriptionLines.join('\n'))}`);
    }
    if (legacySchema) {
      await tx.query('DROP SCHEMA biltag_migration_history RESTRICT');
    }
    if (legacy.has_legacy_table) {
      await tx.query('DROP TABLE schema_migrations');
    }
  });
}
