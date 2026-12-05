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

CREATE SEQUENCE IF NOT EXISTS application_id_sequence START WITH 1;

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY DEFAULT ('A' || lpad(nextval('application_id_sequence')::text, 2, '0')),
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL,
  student_email TEXT NOT NULL,
  phone TEXT NOT NULL,
  statement TEXT NOT NULL,
  availability TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('submitted', 'shortlisted', 'rejected')),
  note TEXT,
  cv_filename TEXT,
  FOREIGN KEY (campaign_id, position_id) REFERENCES positions(campaign_id, id) ON DELETE RESTRICT,
  UNIQUE (campaign_id, position_id, applicant_id)
);
