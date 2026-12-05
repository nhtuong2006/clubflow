CREATE TABLE IF NOT EXISTS schedules (
  campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('draft', 'confirmed')),
  date TEXT NOT NULL,
  window_start TEXT NOT NULL,
  window_end TEXT NOT NULL,
  slot_duration INTEGER NOT NULL CHECK (slot_duration IN (15, 20, 30))
);

CREATE TABLE IF NOT EXISTS schedule_entries (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  position_title TEXT NOT NULL,
  interviewer_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  interviewer_name TEXT,
  room TEXT,
  start_time TEXT,
  end_time TEXT,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'unassigned', 'conflict', 'confirmed')),
  reason TEXT,
  FOREIGN KEY (campaign_id) REFERENCES schedules(campaign_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL UNIQUE REFERENCES schedule_entries(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL,
  comment TEXT NOT NULL,
  score INTEGER,
  suggestion TEXT CHECK (suggestion IN ('pass', 'fail')),
  submitted_at TIMESTAMPTZ NOT NULL
);
