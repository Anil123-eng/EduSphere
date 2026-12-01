# EduSphere – Learning Management System

EduSphere is a full-stack Learning Management System (LMS) designed to support online learning, course authoring, learner progress tracking, assessments, grading, and analytics.

The platform follows a three-service architecture using Next.js, Express, PostgreSQL, and FastAPI.

## Key Features

- **Learner Management:** Registration, authentication, course discovery, enrollment, and profile management.
- **Course Management:** Course creation, topics, lessons, learning content, and publishing.
- **Assessment Engine:** Quizzes, assessment attempts, grading, score validation, and result tracking.
- **Learning Progress:** Course completion, learner progress, and certificate eligibility.
- **Instructor Dashboard:** Course authoring and management of instructor-owned content.
- **Admin Dashboard:** User management and role-based administration.
- **Learning Analytics:** Course completion, cohort performance, learner progress, and at-risk indicators.
- **Security:** JWT authentication, RBAC, resource ownership checks, attempt limits, and idempotency.
- **Integrations:** Python grading utilities and sandbox-based EdTech integrations.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Node.js, Express, TypeScript |
| Python Service | Python, FastAPI |
| Database | PostgreSQL 16 |
| Authentication | JWT, RBAC |
| Validation | Zod |
| Testing | Jest, Pytest |
| Infrastructure | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Version Control | Git, GitHub |

## Architecture

- **Next.js:** User interface for learners, instructors, and administrators.
- **Express:** Business logic, authentication, authorization, course workflows, assessments, and certificates.
- **PostgreSQL:** Authoritative relational database for LMS data.
- **FastAPI:** Supporting grading, content-processing, and analytics utilities.

```mermaid
flowchart TD
    U[Users] --> FE[Next.js Frontend]
    FE --> API[Express Backend API]
    API --> DB[(PostgreSQL)]
    API --> PY[FastAPI Grading and Analytics]
```

## Project Assessments

The project includes 15 individual assessments:

| No. | Assessment |
|---|---|
| 01 | LMS Learner and Author Frontend |
| 02 | LMS Backend APIs |
| 03 | Learning Data Model |
| 04 | Learning Authorization |
| 05 | Python Grading and Content Utilities |
| 06 | FastAPI Learning Analytics |
| 07 | Progress and Assessment Engine |
| 08 | EdTech Integrations |
| 09 | Docker LMS Environment |
| 10 | Git and Course-Content Governance |
| 11 | LMS CI/CD |
| 12 | Learning Workflow Testing |
| 13 | LMS API Documentation |
| 14 | LMS Deployment |
| 15 | LMS Incident Simulation |

Each assessment has its own README documenting its implementation and limitations.

Additional project milestones:
- **Section 7:** Capstone Security Challenge.
- **Section 8:** Cross-Cutting Non-Functional Requirements, including logging, metrics, validation, database constraints, accessibility, and backup/restore procedures.

## Prerequisites

- Node.js 22+
- Python 3.12+
- Docker and Docker Compose
- PostgreSQL 16 (for non-Docker setup)

## Quick Start

Clone the repository:

```powershell
git clone https://github.com/Anil123-eng/EduSphere.git
cd EduSphere
```

Configure environment variables:

```powershell
Copy-Item .env.example .env
```

Update placeholder secrets in `.env`, including `POSTGRES_PASSWORD`, `JWT_SECRET`, and `JWT_REFRESH_SECRET`.

Start the application:

```powershell
docker compose up --build -d
docker compose ps
```

## Application URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:4173 |
| Express API | http://localhost:4000 |
| API Health | http://localhost:4000/health |
| API Readiness | http://localhost:4000/ready |
| FastAPI | http://localhost:8181 |
| FastAPI Docs | http://localhost:8181/docs |

## Testing

**Backend**
```bash
cd backend
npm run build
npm test
```

**Frontend**
```bash
cd frontend
npm ci
npm run build
```

**Python Service**
```bash
cd python-service
pip install -r requirements.txt
pytest -q
```

**Docker Configuration**
```bash
docker compose config --quiet
```

## Security and Reliability

- JWT access and refresh tokens with revocation.
- Role-based access and resource ownership enforcement.
- Server-side enrollment, prerequisite, and certificate validation.
- Assessment attempt limits and idempotency.
- Grade validation and audit records.
- Request IDs, structured logging, and safe error responses.
- Input validation, bounded pagination, and database indexes.
- Backup and restore procedures.

## Known Limitations

Video, external storage, email/calendar, and payment integrations are currently sandboxed or mocked. The FastAPI service provides supporting utilities and is not required for core LMS workflows. Local Docker configuration is intended for development, not production deployment.

## Project Status

- Assessments 01–15: Completed.
- Section 7 Security Challenge: Completed.
- Section 8 Non-Functional Requirements: Completed.
- Individual assessment documentation: Completed.
- Backend, frontend, and Python verification: Passed.
- GitHub Actions CI: Passing.

## Repository

**GitHub:** https://github.com/Anil123-eng/EduSphere

**Author:** Anil  
B.Tech – Computer Science and Engineering