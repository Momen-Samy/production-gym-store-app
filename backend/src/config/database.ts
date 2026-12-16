import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../db/schema";
import { env } from "./env";

export const pool = new Pool({
  user: env.DB_USER,
  host: env.DB_HOST,
  database: env.DB_NAME,
  password: env.DB_PASSWORD,
  port: env.DB_PORT,
  options: "-c search_path=shop_schema",
});

pool.on("error", (err) => {
  console.error("[Database] Unexpected error on idle PostgreSQL client:", err);
});

export const db = drizzle({ client: pool, schema });

export type Database = typeof db;
export type DbTransaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];
export type DbExecutor = Database | DbTransaction;

export async function checkDatabaseConnection(): Promise<void> {
  await db.execute(sql`SELECT 1`);
}

export async function withTransaction<T>(
  fn: (tx: DbTransaction) => Promise<T>,
): Promise<T> {
  return db.transaction(fn);
}

export async function closeDatabase(): Promise<void> {
  await pool.end();
}
