# Section 8 - Cross-Cutting Non-Functional Requirements

## Security
- JWT access and refresh tokens, refresh revocation, RBAC, and resource ownership checks are server-side.
- Public registration accepts synthetic learners only.
- Course, enrollment, attempt, grade, and certificate mutations validate authorization and input.
- Payloads are limited to 1 MB. Secrets remain in environment variables and secret injection; source files use placeholders.
- CORS is restricted by `CORS_ORIGIN`. Helmets adds browser security headers.
- Deploy behind HTTPS/TLS and keep PostgreSQL private.

## Reliability
- Assessment creation uses a transaction and advisory lock keyed by learner and assessment.
- Assessment and assignment submissions use database uniqueness or idempotency.
- Integration events use unique `idempotency_key` values.
- The one-shot worker marks eligible sandbox integration events recovered at startup; external provider retries are not implemented for mock integrations.
- `/health` reports process health and `/ready` verifies PostgreSQL.
- The backend handles `SIGTERM`/`SIGINT` through server shutdown.
- Sandbox integrations use short-lived signed/mock URLs and 202/200 outcomes instead of pretending live providers exist.

## Performance
- Course and admin-user collections support `page` and `limit` query parameters with limits of 1-100.
- Pagination is constrained at the database using `LIMIT/OFFSET`.
- The schema includes indexes for course/topic/lesson ordering, course assessments, attempt status/counts, grade audit, and certificate lookup.
- Certificate, enrollment, and progress checks join through indexed primary/foreign-key relationships rather than loading all records in application loops.
- `/metrics` exposes request, in-flight, 2xx, 4xx, and 5xx counters; request duration is logged.
- A synthetic 1,000-course measurement used `ANALYZE` and produced `Index Scan using idx_courses_created_desc` for `ORDER BY created_at DESC LIMIT 20 OFFSET 0`. The synthetic rows were deleted after the measurement.

## Accessibility and usability
- The catalog uses semantic landmarks, a heading hierarchy, `aria-label`, `aria-live` loading/error states, responsive grids, and visible keyboard focus.
- The UI exposes loading, empty, and failure states.
- API errors include a request ID for support correlation.

## Maintainability
- Express routes are grouped by domain in the existing module boundary.
- Zod validates public registration, courses, assessments, grades, and rubrics.
- TypeScript strict mode and the existing lint/build scripts remain in use.
- Python FastAPI uses Pydantic schemas and pytest.
- Migrations are numeric and append/alter-in-place rather than recreating data.

## Observability
- Every request receives or accepts an `X-Request-Id`.
- Structured JSON logs record event, request ID, method, path, status, and duration; request bodies and secrets are not logged.
- `/health`, `/ready`, and `/metrics` expose operational state.
- Errors return a stable public message plus request ID.

## Data integrity
- PostgreSQL is authoritative.
- Unique constraints cover enrollment, progress, assignment submissions, certificates, assessment versions, and integration event keys.
- Transactions/advisory locks protect attempt limits.
- Grade updates write `grade_audit`.
- Migration 006 adds non-negative/positive domain constraints and indexes.

## Backup and restore validation
Run:
```sh
docker compose exec postgres pg_dump -U edusphere -d edusphere -Fc > edusphere.dump
docker compose exec -T postgres pg_restore --clean --if-exists --no-owner -d edusphere < edusphere.dump
```
In production, perform the restore in an isolated database and verify row counts plus sample certificates, enrollments, attempts, and grade-audit records before cutover.
