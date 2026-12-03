CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('executive', 'applicant', 'interviewer')),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);
