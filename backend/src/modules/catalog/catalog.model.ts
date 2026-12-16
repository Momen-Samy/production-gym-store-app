import { shopSchema } from "../../db/schema/pg-schema";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  serial,
  text,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
export const SIZES = [
  "x-small",
  "small",
  "medium",
  "large",
  "x-large",
  "standard",
] as const;

export const COLLECTIONS = ["unique", "legacy"] as const;

export type Size = (typeof SIZES)[number];
export type Collection = (typeof COLLECTIONS)[number];

export const collectionEnum = shopSchema.enum("collection", COLLECTIONS);

export const products = shopSchema.table(
  "products",
  {
    productId: uuid("product_id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    priceAfterDiscount: numeric("price_after_discount", {
      precision: 10,
      scale: 2,
    }),
    collection: collectionEnum("collection").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    check("products_price_positive", sql`${t.price} > 0`),
    check(
      "products_discount_valid",
      sql`${t.priceAfterDiscount} IS NULL OR (${t.priceAfterDiscount} >= 0 AND ${t.priceAfterDiscount} < ${t.price})`,
    ),
    index("products_collection_idx").on(t.collection),
  ],
);

export const productImages = shopSchema.table(
  "product_images",
  {
    imageId: serial("image_id").primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "cascade" }),
    key: text("key").notNull(),
    url: text("url").notNull(),
    position: integer("position").notNull().default(1),
  },
  (t) => [
    index("product_images_product_idx").on(t.productId, t.position),
    check("product_images_position_positive", sql`${t.position} >= 1`),
  ],
);

export const productVariants = shopSchema.table(
  "product_variants",
  {
    variantId: uuid("variant_id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "cascade" }),
    size: varchar("size", { length: 20, enum: SIZES })
      .notNull()
      .default("standard"),
    color: varchar("color", { length: 50 }).notNull().default("standard"),
    stock: integer("stock").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    check(
      "product_variants_size_check",
      sql`${t.size} IN ('x-small', 'small', 'medium', 'large', 'x-large', 'standard')`,
    ),
    check(
      "product_variants_color_non_empty",
      sql`length(btrim(${t.color})) > 0`,
    ),
    unique("product_variants_product_size_color_unique").on(
      t.productId,
      t.size,
      t.color,
    ),
    index("product_variants_product_idx").on(t.productId),
    check("product_variants_stock_non_negative", sql`${t.stock} >= 0`),
  ],
);

export const bundles = shopSchema.table(
  "bundles",
  {
    bundleId: uuid("bundle_id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    priceAfterDiscount: numeric("price_after_discount", {
      precision: 10,
      scale: 2,
    }),
    collection: collectionEnum("collection").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    check("bundles_price_positive", sql`${t.price} > 0`),
    check(
      "bundles_discount_valid",
      sql`${t.priceAfterDiscount} IS NULL OR (${t.priceAfterDiscount} >= 0 AND ${t.priceAfterDiscount} < ${t.price})`,
    ),
    index("bundles_collection_idx").on(t.collection),
  ],
);

export const bundleImages = shopSchema.table(
  "bundle_images",
  {
    imageId: serial("image_id").primaryKey(),
    bundleId: uuid("bundle_id")
      .notNull()
      .references(() => bundles.bundleId, { onDelete: "cascade" }),
    key: text("key").notNull(),
    url: text("url").notNull(),
    position: integer("position").notNull().default(1),
  },
  (t) => [
    index("bundle_images_bundle_idx").on(t.bundleId, t.position),
    check("bundle_images_position_positive", sql`${t.position} >= 1`),
  ],
);

export const bundleItems = shopSchema.table(
  "bundle_items",
  {
    bundleItemId: uuid("bundle_item_id").defaultRandom().primaryKey(),
    bundleId: uuid("bundle_id")
      .notNull()
      .references(() => bundles.bundleId, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.variantId, { onDelete: "cascade" }),
  },
  (t) => [
    unique("bundle_items_bundle_variant_unique").on(t.bundleId, t.variantId),
    index("bundle_items_bundle_idx").on(t.bundleId),
    index("bundle_items_product_idx").on(t.productId),
    index("bundle_items_variant_idx").on(t.variantId),
  ],
);

export const productsRelations = relations(products, ({ many }) => ({
  images: many(productImages),
  bundleItems: many(bundleItems),
  variants: many(productVariants),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.productId],
  }),
}));

export const bundlesRelations = relations(bundles, ({ many }) => ({
  images: many(bundleImages),
  items: many(bundleItems),
}));

export const bundleImagesRelations = relations(bundleImages, ({ one }) => ({
  bundle: one(bundles, {
    fields: [bundleImages.bundleId],
    references: [bundles.bundleId],
  }),
}));

export const bundleItemsRelations = relations(bundleItems, ({ one }) => ({
  bundle: one(bundles, {
    fields: [bundleItems.bundleId],
    references: [bundles.bundleId],
  }),
  product: one(products, {
    fields: [bundleItems.productId],
    references: [products.productId],
  }),
  variant: one(productVariants, {
    fields: [bundleItems.variantId],
    references: [productVariants.variantId],
  }),
}));

export const productVariantsRelations = relations(
  productVariants,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.productId],
    }),
    bundleItems: many(bundleItems),
  }),
);

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductImage = typeof productImages.$inferSelect;

export type Bundle = typeof bundles.$inferSelect;
export type NewBundle = typeof bundles.$inferInsert;
export type BundleImage = typeof bundleImages.$inferSelect;

export type ProductVariant = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;

export type BundleItem = typeof bundleItems.$inferSelect;
export type NewBundleItem = typeof bundleItems.$inferInsert;
