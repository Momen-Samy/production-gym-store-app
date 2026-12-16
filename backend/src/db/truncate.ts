/**
 * Truncates all tables in `shop_schema` (with RESTART IDENTITY CASCADE).
 * Run: npx tsx src/db/truncate.ts
 */
import { sql } from "drizzle-orm";
import { closeDatabase, db } from "../config/database";

async function main() {
  const result = await db.execute<{ tablename: string }>(sql`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'shop_schema'
    ORDER BY tablename
  `);

  const tables = result.rows.map((row) => `"shop_schema"."${row.tablename}"`);

  if (tables.length === 0) {
    console.log("No tables found in shop_schema.");
    return;
  }

  await db.execute(sql.raw(`TRUNCATE TABLE ${tables.join(", ")} RESTART IDENTITY CASCADE`));
  console.log(`Truncated ${tables.length} tables in shop_schema.`);
}

main()
  .catch((err) => {
    console.error("Database truncate failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
