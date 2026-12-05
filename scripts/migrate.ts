import { readFile, readdir } from "node:fs/promises";
import { pool } from "../src/db.js";

try {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const directory = new URL("../db/", import.meta.url);
  for (const name of (await readdir(directory)).filter(file => file.endsWith(".sql")).sort()) {
    const exists = await pool.query("SELECT 1 FROM schema_migration WHERE name=$1", [name]);
    if (exists.rows.length) continue;
    const sql = await readFile(new URL(name, directory), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migration (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
      console.log(`Applied ${name}`);
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  }
  console.log("Database migrations complete.");
} finally {
  await pool.end();
}
