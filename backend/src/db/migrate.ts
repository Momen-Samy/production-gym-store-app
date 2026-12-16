import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDatabase, db } from "../config/database";

async function main(): Promise<void> {
  await migrate(db, {
    migrationsFolder: resolve(__dirname, "./migrations"),
  });
  console.info("[Database] Migrations applied.");
}

main()
  .catch((err: unknown) => {
    console.error("[Database] Migration failed:", err);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
