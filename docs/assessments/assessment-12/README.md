# Assessment 12 - Learning Workflow Testing

## Purpose
Catch regressions in backend policies and Python learning utilities.

## Implemented
- Jest/Supertest API tests cover health, authentication and registration validation, course ownership and visibility, pagination, profile updates, and selected integration behavior.
- Policy tests cover attempt boundaries, score bounds, prerequisites, certificate eligibility, and idempotency-key normalization.
- Pytest covers MCQ grading, invalid marks, rubric errors, and cohort analytics.

## Important limitation
There is no automated browser end-to-end suite or live third-party-provider test suite in the current repository.

## Technologies and details
Jest, Supertest, pytest, and GitHub Actions. CI runs backend tests and Python tests and builds the frontend.

## Run and verify
Run `npm test` in `backend` and `pytest -q` in `python-service`. Frontend static checks are `npm run lint` and `npm run build` in `frontend`.
