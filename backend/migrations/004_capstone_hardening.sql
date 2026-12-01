ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('LEARNER','INSTRUCTOR','COURSE_AUTHOR','ASSESSOR','ADMIN'));

ALTER TABLE grade_audit DROP CONSTRAINT IF EXISTS grade_audit_scores_check;
ALTER TABLE grade_audit ADD CONSTRAINT grade_audit_scores_check
  CHECK (new_score IS NULL OR new_score >= 0);
