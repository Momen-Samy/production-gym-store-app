CREATE TYPE "shop_schema"."order_status" AS ENUM('pending', 'confirmed', 'shipped', 'delivered', 'returned', 'canceled');--> statement-breakpoint
CREATE TYPE "shop_schema"."payment_method" AS ENUM('cash', 'card', 'wallet');--> statement-breakpoint
CREATE TYPE "shop_schema"."payment_status" AS ENUM('pending', 'paid', 'failed', 'refunded');--> statement-breakpoint
CREATE TABLE "shop_schema"."bundle_order_item_variants" (
	"bundle_order_item_variant_id" bigserial PRIMARY KEY NOT NULL,
	"bundle_order_item_id" bigint NOT NULL,
	"product_id" integer NOT NULL,
	"variant_id" integer NOT NULL,
	"product_title" varchar(200) NOT NULL,
	"size" varchar(20) NOT NULL,
	"color" varchar(50) NOT NULL,
	CONSTRAINT "bundle_order_item_variants_item_product_unique" UNIQUE("bundle_order_item_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."bundle_order_items" (
	"order_item_id" bigserial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"bundle_id" integer NOT NULL,
	"bundle_title" varchar(200) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	CONSTRAINT "bundle_order_items_qty_positive" CHECK ("shop_schema"."bundle_order_items"."quantity" > 0),
	CONSTRAINT "bundle_order_items_price_nonneg" CHECK ("shop_schema"."bundle_order_items"."unit_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."orders" (
	"order_id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"recipient_name" varchar(100) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"email" text,
	"address" text NOT NULL,
	"city_name" varchar(100) NOT NULL,
	"notes" text,
	"subtotal" numeric(10, 2) NOT NULL,
	"shipping_price" numeric(10, 2) NOT NULL,
	"total_amount" numeric(10, 2) NOT NULL,
	"status" "shop_schema"."order_status" DEFAULT 'pending' NOT NULL,
	"method" "shop_schema"."payment_method" DEFAULT 'cash' NOT NULL,
	"order_date" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_subtotal_nonneg" CHECK ("shop_schema"."orders"."subtotal" >= 0),
	CONSTRAINT "orders_shipping_nonneg" CHECK ("shop_schema"."orders"."shipping_price" >= 0),
	CONSTRAINT "orders_total_matches" CHECK ("shop_schema"."orders"."total_amount" = "shop_schema"."orders"."subtotal" + "shop_schema"."orders"."shipping_price")
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."payments" (
	"payment_id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"method" "shop_schema"."payment_method" DEFAULT 'cash' NOT NULL,
	"status" "shop_schema"."payment_status" DEFAULT 'pending' NOT NULL,
	"provider_ref" text,
	"payment_date" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_amount_positive" CHECK ("shop_schema"."payments"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."product_order_items" (
	"order_item_id" bigserial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"variant_id" integer NOT NULL,
	"product_title" varchar(200) NOT NULL,
	"size" varchar(20) NOT NULL,
	"color" varchar(50) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	CONSTRAINT "product_order_items_order_variant_unique" UNIQUE("order_id","variant_id"),
	CONSTRAINT "product_order_items_qty_positive" CHECK ("shop_schema"."product_order_items"."quantity" > 0),
	CONSTRAINT "product_order_items_price_nonneg" CHECK ("shop_schema"."product_order_items"."unit_price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_bundle_order_item_id_bundle_order_items_order_item_id_fk" FOREIGN KEY ("bundle_order_item_id") REFERENCES "shop_schema"."bundle_order_items"("order_item_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_variant_id_product_variants_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "shop_schema"."product_variants"("variant_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ADD CONSTRAINT "orders_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "shop_schema"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ADD CONSTRAINT "payments_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_variant_id_product_variants_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "shop_schema"."product_variants"("variant_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bundle_order_item_variants_item_idx" ON "shop_schema"."bundle_order_item_variants" USING btree ("bundle_order_item_id");--> statement-breakpoint
CREATE INDEX "bundle_order_item_variants_variant_idx" ON "shop_schema"."bundle_order_item_variants" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "bundle_order_items_order_idx" ON "shop_schema"."bundle_order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "bundle_order_items_bundle_idx" ON "shop_schema"."bundle_order_items" USING btree ("bundle_id");--> statement-breakpoint
CREATE INDEX "orders_user_date_idx" ON "shop_schema"."orders" USING btree ("user_id","order_date");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "shop_schema"."orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "shop_schema"."payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_status_idx" ON "shop_schema"."payments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "product_order_items_order_idx" ON "shop_schema"."product_order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "product_order_items_variant_idx" ON "shop_schema"."product_order_items" USING btree ("variant_id");