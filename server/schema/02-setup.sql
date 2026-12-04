CREATE TABLE IF NOT EXISTS setup_config (
  campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  slot_duration INTEGER CHECK (slot_duration IN (15, 20, 30))
);

CREATE TABLE IF NOT EXISTS slots (
  id TEXT NOT NULL,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  PRIMARY KEY (campaign_id, id)
);

CREATE TABLE IF NOT EXISTS setup_rooms (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  PRIMARY KEY (campaign_id, room)
);

CREATE TABLE IF NOT EXISTS interviewer_positions (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL,
  PRIMARY KEY (campaign_id, user_id, position_id)
);

CREATE TABLE IF NOT EXISTS interviewer_availability (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_id TEXT NOT NULL,
  PRIMARY KEY (campaign_id, user_id, slot_id),
  FOREIGN KEY (campaign_id, slot_id) REFERENCES slots(campaign_id, id) ON DELETE CASCADE
);
