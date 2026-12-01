CREATE TABLE IF NOT EXISTS grade_audit (
  id TEXT PRIMARY KEY,
  submission_id TEXT,
  attempt_id TEXT,
  actor_id TEXT REFERENCES users(id),
  previous_score FLOAT,
  new_score FLOAT,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
