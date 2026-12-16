import { sql } from "drizzle-orm";
import { boolean, check, numeric, uuid, varchar } from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";

export const cities = shopSchema.table(
  "cities",
  {
    cityId: uuid("city_id").defaultRandom().primaryKey(),
    cityName: varchar("city_name", { length: 100 }).notNull().unique(),
    shippingPrice: numeric("shipping_price", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("95"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [check("cities_shipping_nonneg", sql`${t.shippingPrice} >= 0`)],
);

export type City = typeof cities.$inferSelect;
export type NewCity = typeof cities.$inferInsert;
