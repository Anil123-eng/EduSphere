# LMS Incident Simulation

## Reproducible scenarios
1. **Attempt limit bypass:** start attempts until `max_attempts`, then POST another attempt. Expected 403.
2. **Duplicate submission:** submit an assignment twice. Database unique constraint returns 409.
3. **Restricted lesson:** mark a prerequisite incomplete and GET lesson access. Expected 403.
4. **Invalid grade:** submit a score below zero or above `max_score`. Expected 400.
5. **Certificate bypass:** POST certificate for a learner with incomplete lessons. Expected 409.

## Example RCA template
- Detection: correlation/request ID and structured API log.
- Impact: records or users affected.
- Root cause: state/authorization validation missing or inconsistent.
- Fix: server-side guard plus database constraint/transaction.
- Regression test: add a focused success and boundary test.
- Prevention: CI test gate, migration review, audit history, and monitored integrity checks.

## Capstone regression findings
- **Restricted lesson:** A progress request could be sent without completing prerequisites. The fix checks the `lesson_prerequisites` table and `lesson_progress` on both progress and access endpoints.
- **Attempt limit race:** Concurrent requests could pass a count check before either insert committed. The fix uses a PostgreSQL transaction advisory lock keyed by learner and assessment before counting and inserting.
- **Grade manipulation:** The learner does not grade attempts or submissions; MCQ totals are computed from question options. Assignment and re-evaluation routes recompute/validate server-side bounds and verify course ownership. Grade changes are written to `grade_audit`.
- **Certificate bypass:** Issuance now verifies course ownership, active enrollment, complete lessons, and passing evidence for every course assessment. The eligibility endpoint uses the same policy.

## Section 7 security verification

The attacks below used Docker PostgreSQL, Redis, and the local Express backend with synthetic accounts and course data.

| Scenario | Attempted action | Actual result | Verification |
|---|---|---|---|
| A | Public registration with `role=ADMIN` | HTTP 400 `only learner registration is public` | Blocked. Public registration no longer accepts privileged roles. |
| A | Lesson access without authentication | HTTP 401 `unauthorized` | Blocked. |
| A | Direct lesson access as unenrolled learner | HTTP 403 `lesson is restricted` | Blocked. |
| A | Direct lesson access with missing prerequisite | HTTP 403 `prerequisites incomplete` | Blocked. |
| B | Attempt creation with an existing idempotency key twice | Both HTTP 200; same attempt ID returned | No duplicate attempt created. |
| B | Eight concurrent attempt creations after the limit | All HTTP 403 `max attempts reached` | Database remained at 2 attempts for configured limit 2. |
| C | Learner sends a direct forged grade | HTTP 403 `forbidden` | Blocked before grade validation. |
| C | Instructor sends scores 999 and -1 | HTTP 400 `invalid score` | Blocked. |
| C | Instructor sends a valid synthetic score 82.5 | HTTP 200 | Submission score became 82.5 and one `grade_audit` row was created. |
| D | Certificate before lessons are complete | HTTP 409 `certificate requirements not met` | Blocked. |
| D | Certificate request for an unenrolled different learner | HTTP 403 `learner is not enrolled` | Blocked. |
| D | Certificate issuance for incomplete eligibility | No certificate row created | Blocked. |

### Confirmed vulnerability and fixes

**Public role escalation:** `POST /api/auth/register` accepted a caller-supplied role and could create privileged accounts.

Root cause: registration trusted browser/API role input instead of assigning `LEARNER` server-side.

Fix: public registration now rejects every role other than `LEARNER`; it also stores `LEARNER` for normal registration. Migration `004_capstone_hardening.sql` adds a database role allowlist.

**Duplicate attempt replay:** repeated or concurrent attempt requests with the same logical operation had no application idempotency key.

Root cause: attempt creation inserted a new row whenever the limit and count checks passed, even for a replayed request.

Fix: migration `005_attempt_idempotency.sql` adds an optional attempt idempotency key and unique index. `POST /api/assessments/:id/attempts` accepts `Idempotency-Key`, returns the existing attempt for the same learner/assessment/key, and retains the existing advisory lock and attempt limit.

### Database evidence
- Restricted lesson, enrollment, prerequisites, and certificate results were enforced from PostgreSQL-backed queries.
- Assessment attempts for the synthetic learner remained at 2 of a configured limit 2 after concurrent requests.
- The valid 82.5 assignment grade was stored; `grade_audit` contained one corresponding row.
- No synthetic certificate was inserted.

### Regression tests
- Public registration rejects `role=ADMIN`.
- Existing policy tests verify attempt boundaries, invalid grades, prerequisite unlocks, certificate eligibility, and idempotency-key normalization.
- Live Docker HTTP and PostgreSQL evidence covers authentication, authorization, duplicate replay, concurrency, invalid grades, and certificate eligibility.

### Recurrence prevention
- Keep privileged role assignment in authenticated administrative workflows.
- Require idempotency keys for repeatable mutating requests where operators provide retries.
- Keep count/insert attempt checks under a database transaction and advisory lock.
- Run capstone policy tests in CI and review migration changes for authorization and uniqueness constraints.
- Revoke or rotate synthetic local credentials; no real credentials or personal records were used.

### Remaining limitations
- This local verification did not expose a real browser UI or a public HTTPS deployment.
- The host already allocated port 8000, so the full Docker Compose invocation including Python could not start; backend, PostgreSQL, and Redis were verified directly and Docker Compose configuration validates.
- Assessment and assignment operations used synthetic data only.
