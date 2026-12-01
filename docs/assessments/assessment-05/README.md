# Assessment 05 - Python Grading and Content Utilities

## Purpose
Provide small Python utilities for grading and validating learning content.

## Implemented
- MCQ score calculation and weighted rubric aggregation.
- CSV validation/import and assignment metadata normalization.
- Certificate data preparation with score-range validation; this utility prepares data and does not issue LMS certificates.

## Technologies and details
FastAPI, Pydantic, and Python. These utilities are stateless and do not persist data to the LMS database.

## Run and verify
From `python-service`, install `requirements.txt`, run `uvicorn app.main:app --reload --port 8000`, and run `pytest -q`. In Compose, the service is available at `http://localhost:8181`.
