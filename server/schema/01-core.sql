CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('executive', 'applicant', 'interviewer')),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  club TEXT,
  description TEXT,
  instructions TEXT,
  opens_at TEXT,
  closes_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft', 'queued', 'published'))
);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  UNIQUE (campaign_id, name)
);

CREATE TABLE IF NOT EXISTS positions (
  id TEXT NOT NULL,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  department_id TEXT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  title TEXT,
  quota INTEGER,
  description TEXT,
  requirements TEXT,
  PRIMARY KEY (campaign_id, id)
);
