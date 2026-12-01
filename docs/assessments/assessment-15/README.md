# Assessment 15 - LMS Incident Simulation

## Purpose
Record controlled security scenarios, their results, and recurrence-prevention measures.

## Implemented
- `docs/incident-simulation.md` records attempts involving role escalation, restricted lessons, assessment limits and replay, grade manipulation, and certificate eligibility.
- The report includes observed responses, database evidence, identified fixes, regression coverage, and remaining limitations.
- Backend API and learning-policy tests preserve key authorization and data-integrity behaviors.

## Technologies and details
Local Express API, PostgreSQL, Jest/Supertest, and documented synthetic test data. The scenarios are for local testing; they do not authorize testing against third-party systems.

## Run and verify
Run `npm test` in `backend` for automated regression checks. Follow the scenario records in `docs/incident-simulation.md` when reproducing the local test cases.
