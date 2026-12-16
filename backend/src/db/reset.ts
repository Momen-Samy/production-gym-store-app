/**
 * Drops `shop_schema` and `drizzle` schemas so migrations can be re-applied cleanly.
 * Run: npx tsx src/db/reset.ts
 */
import { sql } from "drizzle-orm";
import { closeDatabase, db } from "../config/database";

async function main() {
  await db.execute(sql`DROP SCHEMA IF EXISTS shop_schema CASCADE`);
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  console.log("Dropped shop_schema and drizzle schemas.");
}

main()
  .catch((err) => {
    console.error("Database reset failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
