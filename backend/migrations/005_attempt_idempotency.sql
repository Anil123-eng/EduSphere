ALTER TABLE assessment_attempts
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attempt_idempotency
  ON assessment_attempts(user_id, assessment_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
