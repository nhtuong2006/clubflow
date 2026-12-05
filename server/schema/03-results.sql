ALTER TABLE applications ADD COLUMN IF NOT EXISTS result TEXT CHECK (result IN ('pass', 'fail'));
ALTER TABLE applications ADD COLUMN IF NOT EXISTS result_published BOOLEAN NOT NULL DEFAULT FALSE;

CREATE SEQUENCE IF NOT EXISTS notification_id_sequence START WITH 1;

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT ('n-' || lpad(nextval('notification_id_sequence')::text, 2, '0')),
  applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (application_id)
);
