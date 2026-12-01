import { Pool } from "pg";
import fs from "fs";
import path from "path";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function migrate() {
  const dir = path.join(__dirname, "../../migrations");
  for (const file of fs.readdirSync(dir).filter((name) => /^\d+.*\.sql$/.test(name)).sort()) {
    await pool.query(fs.readFileSync(path.join(dir, file), "utf8"));
    console.log(`applied ${file}`);
  }
  await pool.end();
}
migrate().catch((error) => { console.error(error); process.exit(1); });
