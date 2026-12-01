# Assessment 04 - Learning Authorization

## Purpose
Enforce access rules for learner, instructor, author, assessor, and administrator actions.

## Implemented
- JWT-protected API routes and role-based middleware.
- Public registration assigns the learner role; privileged actions require authorized roles.
- Course ownership, active enrollment, lesson prerequisites, assessment attempt limits, grade bounds, and certificate eligibility are checked server-side.

## Technologies and details
Express middleware, JWT, PostgreSQL policy queries, and database constraints. Frontend role-specific navigation is only a usability layer; API checks remain authoritative.

## Run and verify
Run backend tests with `npm test` in `backend`. The local services can be started with `docker compose up --build` from the repository root.
