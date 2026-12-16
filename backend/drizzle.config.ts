import { env } from "./src/config/env";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  schemaFilter: ["shop_schema"],
  dbCredentials: {
    host: env.DB_HOST!,
    port: Number(env.DB_PORT ?? 5432),
    user: env.DB_USER!,
    password: env.DB_PASSWORD!,
    database: env.DB_NAME!,
    ssl: false,
  },
});
