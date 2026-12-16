import { relations, sql } from "drizzle-orm";
import { check, index, integer, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { shopSchema } from "../../db/schema/pg-schema";
import { user } from "../auth/auth.model";
import { bundles, products } from "../catalog/catalog.model";

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const reviewStatusEnum = shopSchema.enum("review_status", REVIEW_STATUSES);

export const productReviews = shopSchema.table(
  "product_reviews",
  {
    reviewsId: uuid("reviews_id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    status: reviewStatusEnum("status").notNull().default("pending"),
    reviewDate: timestamp("review_date", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("product_reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`),
    unique("product_reviews_one_per_customer").on(t.productId, t.customerId),
    index("product_reviews_product_idx").on(t.productId),
    index("product_reviews_product_status_idx").on(t.productId, t.status),
  ],
);

export const bundleReviews = shopSchema.table(
  "bundle_reviews",
  {
    reviewsId: uuid("reviews_id").defaultRandom().primaryKey(),
    bundleId: uuid("bundle_id")
      .notNull()
      .references(() => bundles.bundleId, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    status: reviewStatusEnum("status").notNull().default("pending"),
    reviewDate: timestamp("review_date", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("bundle_reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`),
    unique("bundle_reviews_one_per_customer").on(t.bundleId, t.customerId),
    index("bundle_reviews_bundle_idx").on(t.bundleId),
    index("bundle_reviews_bundle_status_idx").on(t.bundleId, t.status),
  ],
);

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, {
    fields: [productReviews.productId],
    references: [products.productId],
  }),
  customer: one(user, {
    fields: [productReviews.customerId],
    references: [user.id],
  }),
}));

export const bundleReviewsRelations = relations(bundleReviews, ({ one }) => ({
  bundle: one(bundles, {
    fields: [bundleReviews.bundleId],
    references: [bundles.bundleId],
  }),
  customer: one(user, {
    fields: [bundleReviews.customerId],
    references: [user.id],
  }),
}));

export type ProductReview = typeof productReviews.$inferSelect;
export type NewProductReview = typeof productReviews.$inferInsert;
export type BundleReview = typeof bundleReviews.$inferSelect;
export type NewBundleReview = typeof bundleReviews.$inferInsert;
