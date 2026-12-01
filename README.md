# EduSphere

EduSphere is a three-service LMS with a Next.js UI, Express/PostgreSQL business API, and FastAPI grading/analytics service.

## Prerequisites
- Node.js 22+
- Python 3.12+
- Docker with Docker Compose
- PostgreSQL 16 (for non-Docker local setup)

## Quick start
From the project directory, run:
```powershell
Copy-Item .env.example .env
# Replace the placeholder secrets before exposing services outside your machine.
docker compose up --build -d
docker compose ps
```
Compose waits for PostgreSQL, applies the SQL migrations, then starts the API and UI.

Open the application at http://localhost:4173. The API at http://localhost:4000 redirects `/` to the UI; `/health` and `/ready` are API checks. The supporting FastAPI service at http://localhost:8181 provides its API documentation at `/docs`; it is not a second web UI and is not required for the core LMS workflows.

To enable instructor and admin dashboards in a fresh local database:
1. Register a learner at http://localhost:4173/register.
2. Promote that account to admin for local development:
   ```powershell
   docker compose exec postgres psql -U edusphere -d edusphere -c "UPDATE users SET role='ADMIN' WHERE email='your-email@example.test';"
   ```
3. Sign out and sign back in to refresh the role in the session. Use the admin dashboard to promote other accounts to instructor.
4. In the instructor dashboard, create a course, add topics/lessons/quizzes, then set the course to Published so learners can find and enroll in it.

Published sample courses are added by the database migrations so Explore Courses has starter content in a fresh installation. Create your own course to edit instructor-owned course content.

Local Compose ports bind to loopback only. Set `POSTGRES_PASSWORD`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` in the project-root `.env` file before exposing services outside your machine.

## Tests
```sh
cd backend && npm run build && npm test
cd ../frontend && npm ci && npm run build
cd ../python-service && pip install -r requirements.txt && pytest -q
```

## Architecture
- Next.js owns presentation only and calls the Express API.
- Express owns users, course content, enrollment, attempts, submissions, grading, and certificates.
- PostgreSQL is authoritative and stores all domain entities.
- FastAPI provides optional deterministic grading, CSV, rubric, certificate-preparation, assignment-normalization, and analytics utilities.
- A one-shot worker marks eligible sandbox integration events recovered during startup; core LMS flows do not depend on it.

## Security and operations
- JWT access/refresh tokens, refresh revocation, RBAC, and resource ownership checks.
- Server-side enrollment, prerequisite, attempt, grading, and certificate enforcement.
- No real secrets or production credentials are committed.
- Health: `/health`; readiness: `/ready`.
- Docker Compose uses local-only placeholder passwords. Production overrides must use secret injection.

## Known limitations
Video, storage, email/calendar, and payment providers are explicitly sandbox/mocked integrations.
