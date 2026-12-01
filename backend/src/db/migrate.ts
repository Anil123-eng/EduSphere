import dotenv from "dotenv";
import { Pool } from "pg";
import fs from "fs";
import path from "path";
dotenv.config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function migrate() {
  const dir = path.join(__dirname, "../../migrations");
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  for (const file of fs.readdirSync(dir).filter((name) => /^\d+.*\.sql$/.test(name)).sort()) {
    const recorded = await pool.query("SELECT 1 FROM schema_migrations WHERE filename=$1", [file]);
    if (recorded.rows[0]) continue;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(fs.readFileSync(path.join(dir, file), "utf8"));
      await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  await pool.end();
}
migrate().catch((error) => { console.error(error); process.exit(1); });
