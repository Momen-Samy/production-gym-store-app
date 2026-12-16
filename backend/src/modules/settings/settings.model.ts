import { sql } from "drizzle-orm";
import { check, integer, jsonb, smallint, timestamp } from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";

export const storeSettings = shopSchema.table(
  "store_settings",
  {
    id: smallint("id").primaryKey().default(1),
    data: jsonb("data").notNull(),
    cacheVersion: integer("cache_version").notNull().default(1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("store_settings_single_row", sql`${t.id} = 1`)],
);
