ALTER TABLE assessments ADD COLUMN IF NOT EXISTS deadline TIMESTAMPTZ;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS version_updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE courses ADD COLUMN IF NOT EXISTS price_cents INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_courses_status_created ON courses(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollments_user_course ON enrollments(user_id, course_id);
CREATE INDEX IF NOT EXISTS idx_progress_user_lesson ON lesson_progress(user_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user_assessment ON assessment_attempts(user_id, assessment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_user ON assignment_submissions(assignment_id, user_id);

CREATE TABLE IF NOT EXISTS course_change_history (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  change_data JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS integration_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  payload JSONB,
  processed_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
