# Assessment 01 - LMS Learner and Author Frontend

## Purpose
Provide a usable learner-facing LMS interface and basic course-authoring workflows.

## Implemented
- Next.js pages for the home page, registration, login, course catalog and course details.
- A role-aware dashboard for learner, instructor, and administrator tasks.
- Learner enrollment, lesson progress, and quiz flows; instructor course and lesson authoring.

## Technologies and details
Next.js, React, TypeScript, and CSS. Views use the shared backend API; role visibility in the UI is not a substitute for backend authorization. Assignment submission and certificate issuance do not have dedicated frontend workflows.

## Run and verify
From the repository root, run `docker compose up --build`; open `http://localhost:4173`. For frontend checks, run `npm run lint` and `npm run build` in `frontend`.
