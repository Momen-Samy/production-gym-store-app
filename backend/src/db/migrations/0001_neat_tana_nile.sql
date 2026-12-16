CREATE TYPE "shop_schema"."collection" AS ENUM('unique', 'legacy');--> statement-breakpoint
CREATE TABLE "shop_schema"."bundle_images" (
	"image_id" serial PRIMARY KEY NOT NULL,
	"bundle_id" integer NOT NULL,
	"key" text NOT NULL,
	"url" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."bundle_items" (
	"bundle_item_id" serial PRIMARY KEY NOT NULL,
	"bundle_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	CONSTRAINT "bundle_items_bundle_product_unique" UNIQUE("bundle_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."bundles" (
	"bundle_id" serial PRIMARY KEY NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"price_after_discount" numeric(10, 2),
	"collection" "shop_schema"."collection" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "bundles_price_positive" CHECK ("shop_schema"."bundles"."price" > 0),
	CONSTRAINT "bundles_discount_valid" CHECK ("shop_schema"."bundles"."price_after_discount" IS NULL OR ("shop_schema"."bundles"."price_after_discount" >= 0 AND "shop_schema"."bundles"."price_after_discount" < "shop_schema"."bundles"."price"))
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."product_images" (
	"image_id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"key" text NOT NULL,
	"url" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."product_variants" (
	"variant_id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"size" varchar(20) DEFAULT 'standard' NOT NULL,
	"color" varchar(50) DEFAULT 'standard' NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "product_variants_product_size_color_unique" UNIQUE("product_id","size","color"),
	CONSTRAINT "product_variants_size_check" CHECK ("shop_schema"."product_variants"."size" IN ('x-small', 'small', 'medium', 'large', 'x-large', 'standard')),
	CONSTRAINT "product_variants_color_non_empty" CHECK (length(btrim("shop_schema"."product_variants"."color")) > 0),
	CONSTRAINT "product_variants_stock_non_negative" CHECK ("shop_schema"."product_variants"."stock" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."products" (
	"product_id" serial PRIMARY KEY NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"price_after_discount" numeric(10, 2),
	"collection" "shop_schema"."collection" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "products_price_positive" CHECK ("shop_schema"."products"."price" > 0),
	CONSTRAINT "products_discount_valid" CHECK ("shop_schema"."products"."price_after_discount" IS NULL OR ("shop_schema"."products"."price_after_discount" >= 0 AND "shop_schema"."products"."price_after_discount" < "shop_schema"."products"."price"))
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."addresses" (
	"address_id" serial PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"city_id" integer NOT NULL,
	"customer_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."cities" (
	"city_id" serial PRIMARY KEY NOT NULL,
	"city_name" varchar(100) NOT NULL,
	"shipping_price" numeric(10, 2) DEFAULT '95' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "cities_city_name_unique" UNIQUE("city_name"),
	CONSTRAINT "cities_shipping_nonneg" CHECK ("shop_schema"."cities"."shipping_price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_images" ADD CONSTRAINT "bundle_images_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" ADD CONSTRAINT "product_images_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ADD CONSTRAINT "product_variants_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_city_id_cities_city_id_fk" FOREIGN KEY ("city_id") REFERENCES "shop_schema"."cities"("city_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bundle_images_bundle_idx" ON "shop_schema"."bundle_images" USING btree ("bundle_id","position");--> statement-breakpoint
CREATE INDEX "bundle_items_bundle_idx" ON "shop_schema"."bundle_items" USING btree ("bundle_id");--> statement-breakpoint
CREATE INDEX "bundle_items_product_idx" ON "shop_schema"."bundle_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "bundles_collection_idx" ON "shop_schema"."bundles" USING btree ("collection");--> statement-breakpoint
CREATE INDEX "product_images_product_idx" ON "shop_schema"."product_images" USING btree ("product_id","position");--> statement-breakpoint
CREATE INDEX "product_variants_product_idx" ON "shop_schema"."product_variants" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "products_collection_idx" ON "shop_schema"."products" USING btree ("collection");--> statement-breakpoint
CREATE INDEX "addresses_customer_idx" ON "shop_schema"."addresses" USING btree ("customer_id");