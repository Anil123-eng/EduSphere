DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='assessments_attempt_limit_check') THEN
    ALTER TABLE assessments ADD CONSTRAINT assessments_attempt_limit_check CHECK (max_attempts >= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='assessments_passing_score_check') THEN
    ALTER TABLE assessments ADD CONSTRAINT assessments_passing_score_check CHECK (passing_score >= 0 AND passing_score <= 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='assignments_max_score_check') THEN
    ALTER TABLE assignments ADD CONSTRAINT assignments_max_score_check CHECK (max_score > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='lesson_progress_completed_check') THEN
    ALTER TABLE lesson_progress ADD CONSTRAINT lesson_progress_completed_check CHECK (completed IN (true,false));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_topics_course_order ON topics(course_id, "order");
CREATE INDEX IF NOT EXISTS idx_lessons_topic_order ON lessons(topic_id, "order");
CREATE INDEX IF NOT EXISTS idx_assessments_course ON assessments(course_id);
CREATE INDEX IF NOT EXISTS idx_attempts_assessment_status ON assessment_attempts(assessment_id, status);
CREATE INDEX IF NOT EXISTS idx_grade_audit_submission ON grade_audit(submission_id);
CREATE INDEX IF NOT EXISTS idx_grade_audit_attempt ON grade_audit(attempt_id);
CREATE INDEX IF NOT EXISTS idx_certificates_user_course ON certificates(user_id, course_id);
CREATE INDEX IF NOT EXISTS idx_courses_created_desc ON courses(created_at DESC);
