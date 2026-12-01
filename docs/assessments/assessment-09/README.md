# Assessment 09 - Docker LMS Environment

## Purpose
Run the LMS services locally as a coordinated Compose application.

## Implemented
- Compose services for PostgreSQL, database migrations, the backend API, Python utility API, frontend, and event worker.
- Health/dependency ordering and persistent PostgreSQL volume configuration.
- Local host ports: frontend `4173`, backend `4000`, and Python service `8181`.

## Technologies and details
Docker, Docker Compose, PostgreSQL, Node.js, Next.js, and FastAPI. Redis is not part of the current Compose setup because the application does not currently use it.

## Run and verify
From the repository root, run `docker compose config` to validate configuration and `docker compose up --build` to start the local services.
