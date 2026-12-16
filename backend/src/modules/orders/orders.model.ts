import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  uniqueIndex,
  integer,
  numeric,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";
import { user } from "../auth/auth.model";
import { bundles, products, productVariants } from "../catalog/catalog.model";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;

export const PAYMENT_METHODS = ["cash", "card", "wallet"] as const;

export const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

export const ORDER_STATUS_ACTORS = ["customer", "admin"] as const;
export type OrderStatusActor = (typeof ORDER_STATUS_ACTORS)[number];

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const orderNumberSeq = shopSchema.sequence("order_number_seq", {
  startWith: 1000,
  increment: 1,
  minValue: 1000,
});

export const orderStatusEnum = shopSchema.enum("order_status", ORDER_STATUSES);
export const paymentMethodEnum = shopSchema.enum(
  "payment_method",
  PAYMENT_METHODS,
);
export const paymentStatusEnum = shopSchema.enum(
  "payment_status",
  PAYMENT_STATUSES,
);

export const orders = shopSchema.table(
  "orders",
  {
    orderId: varchar("order_id", { length: 64 })
      .default(sql`'po-' || nextval('shop_schema.order_number_seq')::text`)
      .primaryKey(),
    /** Restrict delete so anonymous or registered users with orders cannot be wiped by cascade. */
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    recipientName: varchar("recipient_name", { length: 100 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull(),
    email: text("email"),
    address: text("address").notNull(),
    cityName: varchar("city_name", { length: 100 }).notNull(),
    subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
    shippingPrice: numeric("shipping_price", {
      precision: 10,
      scale: 2,
    }).notNull(),
    status: orderStatusEnum("status").notNull().default("pending"),
    statusUpdatedBy: varchar("status_updated_by", { length: 20 }).$type<OrderStatusActor>(),
    statusUpdatedByName: varchar("status_updated_by_name", { length: 100 }),
    method: paymentMethodEnum("method").notNull().default("cash"),
    /** Secret for the guest order page link; whoever has it can read the order. */
    accessToken: uuid("access_token").notNull().defaultRandom(),
    orderDate: timestamp("order_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (t) => [
    check("orders_order_id_format", sql`${t.orderId} ~ '^po-[1-9][0-9]{3,}$'`),
    check("orders_subtotal_nonneg", sql`${t.subtotal} >= 0`),
    check("orders_shipping_nonneg", sql`${t.shippingPrice} >= 0`),
    index("orders_user_date_idx").on(t.userId, t.orderDate),
    index("orders_status_idx").on(t.status),
    index("orders_phone_status_idx").on(t.phone, t.status),
    uniqueIndex("orders_access_token_unique").on(t.accessToken),
  ],
);

export const productOrderItems = shopSchema.table(
  "product_order_items",
  {
    orderItemId: uuid("order_item_id").primaryKey().defaultRandom(),
    orderId: varchar("order_id", { length: 64 })
      .notNull()
      .references(() => orders.orderId, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.variantId, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    /** Snapshot of the effective (discounted if any) unit price at purchase time. */
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
  },
  (t) => [
    check("product_order_items_qty_positive", sql`${t.quantity} > 0`),
    check("product_order_items_price_nonneg", sql`${t.unitPrice} >= 0`),
    unique("product_order_items_order_variant_unique").on(
      t.orderId,
      t.variantId,
    ),
    index("product_order_items_order_idx").on(t.orderId),
    index("product_order_items_variant_idx").on(t.variantId),
  ],
);

export const bundleOrderItems = shopSchema.table(
  "bundle_order_items",
  {
    orderItemId: uuid("order_item_id").primaryKey().defaultRandom(),
    orderId: varchar("order_id", { length: 64 })
      .notNull()
      .references(() => orders.orderId, { onDelete: "cascade" }),
    bundleId: uuid("bundle_id")
      .notNull()
      .references(() => bundles.bundleId, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    /** Snapshot of the effective (discounted if any) unit price at purchase time. */
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
  },
  (t) => [
    check("bundle_order_items_qty_positive", sql`${t.quantity} > 0`),
    check("bundle_order_items_price_nonneg", sql`${t.unitPrice} >= 0`),
    index("bundle_order_items_order_idx").on(t.orderId),
    index("bundle_order_items_bundle_idx").on(t.bundleId),
  ],
);

/** The variant the customer picked for each product of an ordered bundle. */
export const bundleOrderItemVariants = shopSchema.table(
  "bundle_order_item_variants",
  {
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => bundleOrderItems.orderItemId, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.variantId, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.orderItemId, t.productId] }),
    index("bundle_order_item_variants_variant_idx").on(t.variantId),
  ],
);

export const payments = shopSchema.table(
  "payments",
  {
    paymentId: uuid("payment_id").defaultRandom().primaryKey(),
    orderId: varchar("order_id", { length: 64 })
      .notNull()
      .references(() => orders.orderId, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull().default("cash"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    providerRef: text("provider_ref"),
    paymentDate: timestamp("payment_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (t) => [
    check("payments_amount_positive", sql`${t.amount} > 0`),
    index("payments_order_idx").on(t.orderId),
    index("payments_status_idx").on(t.status),
  ],
);

export const orderStatusHistory = shopSchema.table(
  "order_status_history",
  {
    historyId: uuid("history_id").defaultRandom().primaryKey(),
    orderId: varchar("order_id", { length: 64 })
      .notNull()
      .references(() => orders.orderId, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull(),
    actorRole: varchar("actor_role", { length: 20 })
      .$type<OrderStatusActor>()
      .notNull(),
    actorId: uuid("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorName: varchar("actor_name", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("order_status_history_order_idx").on(t.orderId, t.createdAt),
  ],
);

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(user, {
    fields: [orders.userId],
    references: [user.id],
  }),
  productItems: many(productOrderItems),
  bundleItems: many(bundleOrderItems),
  payments: many(payments),
  statusHistory: many(orderStatusHistory),
}));

export const productOrderItemsRelations = relations(
  productOrderItems,
  ({ one }) => ({
    order: one(orders, {
      fields: [productOrderItems.orderId],
      references: [orders.orderId],
    }),
    product: one(products, {
      fields: [productOrderItems.productId],
      references: [products.productId],
    }),
    variant: one(productVariants, {
      fields: [productOrderItems.variantId],
      references: [productVariants.variantId],
    }),
  }),
);

export const bundleOrderItemsRelations = relations(
  bundleOrderItems,
  ({ one }) => ({
    order: one(orders, {
      fields: [bundleOrderItems.orderId],
      references: [orders.orderId],
    }),
    bundle: one(bundles, {
      fields: [bundleOrderItems.bundleId],
      references: [bundles.bundleId],
    }),
  }),
);

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.orderId],
  }),
}));

export const orderStatusHistoryRelations = relations(
  orderStatusHistory,
  ({ one }) => ({
    order: one(orders, {
      fields: [orderStatusHistory.orderId],
      references: [orders.orderId],
    }),
    actor: one(user, {
      fields: [orderStatusHistory.actorId],
      references: [user.id],
    }),
  }),
);

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

export type ProductOrderItem = typeof productOrderItems.$inferSelect;
export type NewProductOrderItem = typeof productOrderItems.$inferInsert;

export type BundleOrderItem = typeof bundleOrderItems.$inferSelect;
export type NewBundleOrderItem = typeof bundleOrderItems.$inferInsert;

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;

export type OrderStatusHistory = typeof orderStatusHistory.$inferSelect;
export type NewOrderStatusHistory = typeof orderStatusHistory.$inferInsert;
