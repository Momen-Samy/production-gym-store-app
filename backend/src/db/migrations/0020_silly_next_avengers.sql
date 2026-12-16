CREATE TYPE "shop_schema"."review_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ADD COLUMN "status" "shop_schema"."review_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ADD COLUMN "status" "shop_schema"."review_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_schema"."store_settings" ADD COLUMN "cache_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX "bundle_reviews_bundle_status_idx" ON "shop_schema"."bundle_reviews" USING btree ("bundle_id","status");--> statement-breakpoint
CREATE INDEX "product_reviews_product_status_idx" ON "shop_schema"."product_reviews" USING btree ("product_id","status");