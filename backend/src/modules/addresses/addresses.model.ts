import { index, text, uuid } from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";
import { user } from "../auth/auth.model";
import { cities } from "../cities/cities.model";

export const addresses = shopSchema.table(
  "addresses",
  {
    addressId: uuid("address_id").defaultRandom().primaryKey(),
    address: text("address").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.cityId, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("addresses_customer_idx").on(t.customerId)],
);

export type Address = typeof addresses.$inferSelect;
export type NewAddress = typeof addresses.$inferInsert;
