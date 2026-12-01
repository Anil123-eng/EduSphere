# Deployment Notes

1. Provision a VM and private PostgreSQL network; do not expose PostgreSQL publicly.
2. Configure DNS for the frontend and APIs, obtain HTTPS certificates, and put TLS at a reverse proxy.
3. Inject `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and provider credentials with the host secret manager.
4. Run migrations as a release job before application rollout.
5. Back up PostgreSQL with encrypted snapshots and test a restore.
6. Monitor `/health`, `/ready`, 5xx rates, queue failures, database latency, and certificate integrity.
7. Upload objects to a private bucket and issue short-lived signed URLs.

Video provider, object storage, email/calendar, and payments are sandbox implementations until real providers are configured.
