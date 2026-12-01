# Assessment 03 - Learning Data Model

## Purpose
Represent users, course content, learning activity, and assessment outcomes in a relational database.

## Implemented
- PostgreSQL migrations define users, courses, topics, lessons and prerequisites, enrollments, progress, versioned assessments, questions, attempts, assignments, submissions, certificates, grade audits, and integration events.
- Constraints and indexes cover important relationships, uniqueness rules, grade bounds, and common lookups.
- The migration runner records applied migrations; sample published courses and curriculum are seeded by migrations.

## Technologies and details
PostgreSQL and numbered SQL migrations in `backend/migrations`. Applied migrations should be extended with new migrations rather than edited in place.

## Run and verify
Run `docker compose up --build` from the repository root to start PostgreSQL and apply migrations. With `DATABASE_URL` configured, `npm run migrate` in `backend` runs the migration runner.
