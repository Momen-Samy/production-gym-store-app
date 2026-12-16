import { sql } from "drizzle-orm";
import { check, uuid, varchar } from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";

export const colors = shopSchema.table(
  "colors",
  {
    colorId: uuid("color_id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 50 }).notNull().unique(),
  },
  (t) => [
    check("colors_name_non_empty", sql`length(btrim(${t.name})) > 0`),
  ],
);

export type Color = typeof colors.$inferSelect;
export type NewColor = typeof colors.$inferInsert;
