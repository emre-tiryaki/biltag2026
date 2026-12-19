import pg from 'pg';
import { buildApp } from './app.js';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// shortcut: schema created on boot, switch to a migration tool when tables grow
await db.query(`
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- nullable so rows created before onboarding still fit; the API requires them
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS materials TEXT[] NOT NULL DEFAULT '{}';
-- partner account in a family account: points at the owner whose children it shares
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT CHECK (role IN ('anne', 'baba'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS family_id INT REFERENCES users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS interests (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);
ALTER TABLE interests ADD COLUMN IF NOT EXISTS icon TEXT NOT NULL DEFAULT '⭐';
INSERT INTO interests (name, icon) VALUES
  ('Müzik', '🎵'), ('Resim', '🎨'), ('Spor', '⚽'), ('Doğa', '🌳'), ('Hayvanlar', '🐶'), ('Kitaplar', '📚'),
  ('Bilim', '🔬'), ('Oyunlar', '🎲'), ('Dans', '💃'), ('Yemek', '🍳'), ('Yapboz', '🧩'), ('Teknoloji', '💻')
ON CONFLICT (name) DO UPDATE SET icon = EXCLUDED.icon;

CREATE TABLE IF NOT EXISTS materials (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  icon TEXT NOT NULL
);
INSERT INTO materials (name, icon) VALUES
  ('Boya kalemleri', '🖍️'), ('Oyun hamuru', '🟣'), ('Lego / bloklar', '🧱'), ('Yapboz', '🧩'), ('Kitaplar', '📚'),
  ('Müzik aleti', '🎸'), ('Top', '⚽'), ('Makas ve yapıştırıcı', '✂️'), ('Renkli kağıt', '📄'), ('Tablet', '📱')
ON CONFLICT (name) DO UPDATE SET icon = EXCLUDED.icon;

CREATE TABLE IF NOT EXISTS user_interests (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_id INT NOT NULL REFERENCES interests(id),
  PRIMARY KEY (user_id, interest_id)
);

CREATE TABLE IF NOT EXISTS children (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  birth_date DATE NOT NULL,
  school TEXT CHECK (school IN ('anaokulu', 'ilkokul')),
  disability TEXT
);
-- nullable so rows created before these fields still fit; the API requires them
ALTER TABLE children ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE children ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('kiz', 'erkek'));
ALTER TABLE children ADD COLUMN IF NOT EXISTS development_goals TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE children ADD COLUMN IF NOT EXISTS development_assessment JSONB;
CREATE INDEX IF NOT EXISTS children_user_id_idx ON children (user_id);

CREATE TABLE IF NOT EXISTS child_interests (
  child_id INT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  interest_id INT NOT NULL REFERENCES interests(id),
  PRIMARY KEY (child_id, interest_id)
);
`);

const app = buildApp({ db, jwtSecret: process.env.JWT_SECRET, logger: true });
await app.listen({ host: '0.0.0.0', port: Number(process.env.BACKEND_PORT) || 3000 });
