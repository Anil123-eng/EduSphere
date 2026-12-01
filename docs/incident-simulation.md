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
