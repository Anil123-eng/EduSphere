# Assessment 13 - LMS API Documentation

## Purpose
Provide a basic machine-readable API reference and a small set of ready-to-use requests.

## Implemented
- Root-level `openapi.json` describes selected LMS endpoints using OpenAPI 3.0.3.
- `EduSphere.postman_collection.json` includes sample health, registration, catalog, enrollment, lesson-access, and certificate-eligibility requests.

## Important limitation
These are static, partial references and are not generated from the Express routes; they may not describe every endpoint or every request/response field.

## Technologies and details
OpenAPI JSON and Postman Collection v2.1 JSON. The documented API server URL is `http://localhost:4000`.

## Verify
Start the backend with `docker compose up --build` from the repository root, then import the Postman collection and set its `baseUrl` to `http://localhost:4000`.
