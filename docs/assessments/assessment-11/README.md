# Assessment 11 - LMS CI/CD

## Purpose
Run automated quality checks for changes to the LMS repository.

## Implemented
- GitHub Actions workflow runs on pushes and pull requests.
- CI installs dependencies, builds the backend and frontend, runs backend and Python tests, and validates Docker Compose configuration.
- Workflow uses Node.js 22 and Python 3.12.

## Important limitation
The workflow is a CI checks pipeline. It does not publish container images or deploy to staging or production.

## Technologies and details
GitHub Actions, npm, pytest, and Docker Compose. Workflow definition: `.github/workflows/ci.yml`.

## Verify
Run the corresponding checks locally: `npm test` and `npm run build` in `backend`, `npm run build` in `frontend`, `pytest -q` in `python-service`, and `docker compose config` at the repository root.
