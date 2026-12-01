# Assessment 10 - Git and Course-Content Governance

## Purpose
Document review expectations for course content and database changes.

## Implemented
- Governance guidance for branch reviews, migration review, and versioned assessment content is in `docs/governance.md`.
- The schema includes versioned assessments and a `course_change_history` table.

## Important limitation
The current backend does not write course edits to `course_change_history`; the table is not an end-to-end course change audit feature yet. GitHub branch-protection settings are repository configuration and are not enforced by the application code.

## Technologies and details
GitHub workflow documentation and PostgreSQL migrations. Use append-only migrations for schema changes and review assessment-version changes.

## Verify
Review `docs/governance.md` and the schema in `backend/migrations`. Run `npm run migrate` in `backend` with `DATABASE_URL` configured to apply pending migrations.
