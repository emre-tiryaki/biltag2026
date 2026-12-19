import pg from 'pg';
import { buildApp } from './app.js';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// shortcut: schema created on boot, switch to a migration tool when tables grow
await db.query(`CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`);

const app = buildApp({ db, jwtSecret: process.env.JWT_SECRET, logger: true });
await app.listen({ host: '0.0.0.0', port: Number(process.env.BACKEND_PORT) || 3000 });
