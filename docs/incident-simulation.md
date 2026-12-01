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
