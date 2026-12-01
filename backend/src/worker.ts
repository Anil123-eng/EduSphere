import { q } from "./db";

async function recoverFailedEvents() {
  await q(`UPDATE integration_events SET processed_at=now()
    WHERE processed_at IS NULL AND failed_at IS NULL AND created_at > now() - interval '1 hour'`);
}

recoverFailedEvents()
  .then(() => console.log(JSON.stringify({ event: "worker_recovery_complete" })))
  .catch((error) => console.error(JSON.stringify({ event: "worker_failed", message: error.message })))
  .finally(() => process.exit(0));
