# Assessment 06 - FastAPI Learning Analytics

## Purpose
Calculate basic cohort learning progress and flag learners below a selected completion threshold.

## Implemented
- `POST /analytics/cohort` validates learner progress and returns cohort size, average completion, and at-risk learner summaries.
- Empty cohorts, impossible progress values, and invalid thresholds are rejected.

## Technologies and details
FastAPI, Pydantic, and Python. Analytics are calculated from the request payload; this endpoint does not query or persist LMS learner records.

## Run and verify
Start the utility API with `uvicorn app.main:app --reload --port 8000` from `python-service`; API documentation is available at `/docs`. Run `pytest -q` in the same directory.
