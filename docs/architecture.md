# Architecture

```mermaid
flowchart LR
  Browser --> NextJS
  NextJS --> Express
  Express --> PostgreSQL
  Express --> Redis
  Express --> Integrations
  Express -. grading request .-> FastAPI
  FastAPI --> Analytics
  Worker --> IntegrationEvents
  IntegrationEvents --> PostgreSQL
```

PostgreSQL owns authoritative LMS records. FastAPI is a bounded processing service and does not duplicate LMS entities.
