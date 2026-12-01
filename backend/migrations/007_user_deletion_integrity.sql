ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_owner_id_fkey;
ALTER TABLE courses ADD CONSTRAINT courses_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE course_change_history DROP CONSTRAINT IF EXISTS course_change_history_actor_id_fkey;
ALTER TABLE course_change_history ADD CONSTRAINT course_change_history_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE grade_audit DROP CONSTRAINT IF EXISTS grade_audit_actor_id_fkey;
ALTER TABLE grade_audit ADD CONSTRAINT grade_audit_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL;
