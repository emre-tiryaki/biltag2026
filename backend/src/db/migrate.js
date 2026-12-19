import { readdir, readFile } from 'node:fs/promises';
import { escapeLiteral } from 'pg';
import { withTransaction } from './transaction.js';

const MIGRATIONS_DIR = new URL('./migrations/', import.meta.url);
const LOCK_ID = 724519; // any constant; shared by every instance of this app

// Applies migrations/*.sql that have not run yet, in file-name order, all in one transaction.
// Files are immutable once merged: change the schema by adding a new numbered file.
export async function migrate(db, log) {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
  await withTransaction(db, async (tx) => {
    // only one instance migrates when several boot at once
    await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    const { rows: history } = await tx.query(`
      SELECT obj_description(oid, 'pg_namespace') AS applied
      FROM pg_namespace
      WHERE nspname = 'biltag_migration_history'
    `);
    const applied = new Set(JSON.parse(history[0]?.applied ?? '[]'));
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

    if (pending.length || legacy.has_legacy_table) {
      await tx.query('CREATE SCHEMA IF NOT EXISTS biltag_migration_history');
      // COMMENT requires a SQL literal: https://www.postgresql.org/docs/17/sql-comment.html
      const historyLiteral = escapeLiteral(JSON.stringify([...applied].sort()));
      await tx.query(`COMMENT ON SCHEMA biltag_migration_history IS ${historyLiteral}`);
    }
    if (legacy.has_legacy_table) {
      await tx.query('DROP TABLE schema_migrations');
    }
  });
}
