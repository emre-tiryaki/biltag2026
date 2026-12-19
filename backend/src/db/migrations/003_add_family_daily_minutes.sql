ALTER TABLE users ADD COLUMN daily_minutes SMALLINT CHECK (daily_minutes BETWEEN 0 AND 1440);
