# Assessment 08 - EdTech Integrations

## Purpose
Demonstrate LMS integration boundaries without requiring external provider accounts.

## Implemented
- Mock video signing, object-storage upload URL, email, calendar, and payment sandbox endpoints.
- The sandbox payment webhook records events with an idempotency key; a lightweight worker marks recent pending records as processed but does not call a payment provider.
- Video access checks authentication, enrollment, and lesson prerequisites.

## Technologies and details
Express, PostgreSQL, and a Node.js worker. These endpoints return sandbox/example values; they do not contact real video, storage, email, calendar, or payment providers.

## Run and verify
Start local services with `docker compose up --build` from the repository root. Backend tests run with `npm test` in `backend`.
