# EduSphere

EduSphere is a three-service LMS with a Next.js UI, Express/PostgreSQL business API, and FastAPI grading/analytics service.

## Prerequisites
- Node.js 22+
- Python 3.12+
- Docker with Docker Compose
- PostgreSQL 16 (for non-Docker local setup)

## Quick start
```sh
cp backend/.env.example backend/.env
docker compose up --build
```
Run migrations in the API container or locally:
```sh
cd backend
npm ci
npm run migrate
npm run dev
```

Frontend: http://localhost:3000
Backend: http://localhost:4000
Python: http://localhost:8000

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
- FastAPI owns deterministic grading and synthetic analytics calculations.
- Redis is reserved for future retry-safe caching/jobs; the worker processes integration recovery records.

## Security and operations
- JWT access/refresh tokens, refresh revocation, RBAC, and resource ownership checks.
- Server-side enrollment, prerequisite, attempt, grading, and certificate enforcement.
- No real secrets or production credentials are committed.
- Health: `/health`; readiness: `/ready`.
- Docker Compose uses local-only placeholder passwords. Production overrides must use secret injection.

## Known limitations
Video, storage, email/calendar, and payment providers are explicitly sandbox/mocked integrations.
Redis is deployed for the environment but is not a source of authoritative LMS state.
