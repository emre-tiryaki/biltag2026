ALTER TABLE users
  ADD COLUMN consent_at TIMESTAMPTZ,
  ADD COLUMN consent_version TEXT,
  ADD CONSTRAINT users_consent_pair CHECK ((consent_at IS NULL) = (consent_version IS NULL));
