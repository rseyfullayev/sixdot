import pg from "pg";

const { Pool } = pg;

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required. See .env.example.");
  return url;
}

export const pool = new Pool({ connectionString: databaseUrl(), max: 8 });
