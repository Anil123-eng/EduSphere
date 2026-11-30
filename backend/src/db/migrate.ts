import { Pool } from "pg";
import fs from "fs";
import path from "path";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const sql = fs.readFileSync(path.join(__dirname, "../../migrations/001_init.sql"), "utf8");
pool.query(sql).then(()=>{console.log("migrated"); process.exit(0);}).catch(e=>{console.error(e); process.exit(1);});
