# Assessment 07 - Progress and Assessment Engine

## Purpose
Track learner progress and provide basic, server-enforced assessment workflows.

## Implemented
- Course enrollment, lesson completion, prerequisite checks, and course progress summaries.
- Versioned MCQ assessments, attempt creation, score calculation, and result storage.
- Attempt limits use a transaction/advisory lock; idempotency keys prevent duplicate attempt records for replayed requests.
- Grade changes are range-checked and written to `grade_audit`; certificate eligibility uses server-side progress and assessment results.

## Technologies and details
Express, TypeScript, PostgreSQL transactions, and policy helpers. Assessment operations are protected by backend authorization rather than browser-supplied scores.

## Run and verify
Run `npm test` and `npm run build` in `backend`. Use `docker compose up --build` from the repository root for the local LMS.
