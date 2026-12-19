import { readdir, readFile } from 'node:fs/promises';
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
    await tx.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    const { rows } = await tx.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((row) => row.name));
    for (const file of files.filter((name) => !applied.has(name))) {
      await tx.query(await readFile(new URL(file, MIGRATIONS_DIR), 'utf8'));
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      log.info({ migration: file }, 'migration applied');
    }
  });
}
