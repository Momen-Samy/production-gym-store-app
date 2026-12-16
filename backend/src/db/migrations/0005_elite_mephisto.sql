ALTER TABLE "shop_schema"."bundle_order_item_variants" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "shop_schema"."bundle_order_item_variants" CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" DROP CONSTRAINT "orders_total_matches";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "order_item_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "order_item_id" SET DATA TYPE uuid USING gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "order_item_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."bundle_order_items_order_item_id_seq";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "order_item_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "order_item_id" SET DATA TYPE uuid USING gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "order_item_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."product_order_items_order_item_id_seq";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" DROP COLUMN "bundle_title";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" DROP COLUMN "notes";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" DROP COLUMN "total_amount";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP COLUMN "product_title";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP COLUMN "size";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP COLUMN "color";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_order_bundle_unique" UNIQUE("order_id","bundle_id");