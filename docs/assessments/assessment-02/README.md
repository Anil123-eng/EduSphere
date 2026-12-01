# Assessment 02 - LMS Backend APIs

## Purpose
Expose the LMS workflows through authenticated and validated HTTP APIs.

## Implemented
- Express and TypeScript API for authentication, courses, enrollments, lessons, progress, assessments, submissions, grading, certificates, and sandbox integrations.
- JWT authentication, role checks, ownership checks, request validation, and paginated course listing.
- PostgreSQL-backed application data and health/readiness endpoints.

## Technologies and details
Node.js, Express, TypeScript, PostgreSQL, `pg`, and Zod. The Python utility service is separate and is not the source of truth for LMS records.

## Run and verify
Run `docker compose up --build` from the repository root; the API listens on `http://localhost:4000`. In `backend`, run `npm test` and `npm run build`.
