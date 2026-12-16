CREATE OR REPLACE FUNCTION "shop_schema"."_mig_uuid"(seed text) RETURNS uuid AS $$
DECLARE h text := md5(seed);
BEGIN
  RETURN (
    substr(h, 1, 8) || '-' ||
    substr(h, 9, 4) || '-4' ||
    substr(h, 14, 3) || '-a' ||
    substr(h, 18, 3) || '-' ||
    substr(h, 21, 12)
  )::uuid;
END;
$$ LANGUAGE plpgsql IMMUTABLE;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "shop_schema"."_mig_text_uuid"(prefix text, val text) RETURNS uuid AS $$
BEGIN
  IF val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    RETURN val::uuid;
  END IF;
  RETURN "shop_schema"."_mig_uuid"(prefix || ':' || val);
END;
$$ LANGUAGE plpgsql IMMUTABLE;--> statement-breakpoint
ALTER TABLE "shop_schema"."account" DROP CONSTRAINT IF EXISTS "account_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."session" DROP CONSTRAINT IF EXISTS "session_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" DROP CONSTRAINT IF EXISTS "addresses_city_id_cities_city_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" DROP CONSTRAINT IF EXISTS "addresses_customer_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_images" DROP CONSTRAINT IF EXISTS "bundle_images_bundle_id_bundles_bundle_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" DROP CONSTRAINT IF EXISTS "bundle_items_bundle_id_bundles_bundle_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" DROP CONSTRAINT IF EXISTS "bundle_items_product_id_products_product_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" DROP CONSTRAINT IF EXISTS "bundle_order_items_bundle_id_bundles_bundle_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" DROP CONSTRAINT IF EXISTS "bundle_order_items_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" DROP CONSTRAINT IF EXISTS "bundle_reviews_bundle_id_bundles_bundle_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" DROP CONSTRAINT IF EXISTS "bundle_reviews_customer_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" DROP CONSTRAINT IF EXISTS "orders_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" DROP CONSTRAINT IF EXISTS "payments_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" DROP CONSTRAINT IF EXISTS "product_images_product_id_products_product_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP CONSTRAINT IF EXISTS "product_order_items_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP CONSTRAINT IF EXISTS "product_order_items_product_id_products_product_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP CONSTRAINT IF EXISTS "product_order_items_variant_id_product_variants_variant_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" DROP CONSTRAINT IF EXISTS "product_reviews_customer_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" DROP CONSTRAINT IF EXISTS "product_reviews_product_id_products_product_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" DROP CONSTRAINT IF EXISTS "product_variants_product_id_products_product_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" DROP CONSTRAINT IF EXISTS "addresses_address_id_positive";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" DROP CONSTRAINT IF EXISTS "addresses_pkey";--> statement-breakpoint
ALTER TABLE "shop_schema"."cities" ALTER COLUMN "city_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."products" ALTER COLUMN "product_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ALTER COLUMN "variant_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundles" ALTER COLUMN "bundle_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "bundle_item_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ALTER COLUMN "reviews_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ALTER COLUMN "reviews_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ALTER COLUMN "payment_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "address_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('addresses:' || "customer_id"::text || ':' || "address_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "customer_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "customer_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "city_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('cities:' || "city_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."user" ALTER COLUMN "id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "id");--> statement-breakpoint
ALTER TABLE "shop_schema"."session" ALTER COLUMN "id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('session', "id");--> statement-breakpoint
ALTER TABLE "shop_schema"."session" ALTER COLUMN "user_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "user_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."account" ALTER COLUMN "id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('account', "id");--> statement-breakpoint
ALTER TABLE "shop_schema"."account" ALTER COLUMN "user_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "user_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."verification" ALTER COLUMN "id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('verification', "id");--> statement-breakpoint
ALTER TABLE "shop_schema"."cities" ALTER COLUMN "city_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('cities:' || "city_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."products" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ALTER COLUMN "variant_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('product_variants:' || "variant_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundles" ALTER COLUMN "bundle_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundles:' || "bundle_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_images" ALTER COLUMN "bundle_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundles:' || "bundle_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "bundle_item_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundle_items:' || "bundle_item_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "bundle_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundles:' || "bundle_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ALTER COLUMN "reviews_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('product_reviews:' || "reviews_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ALTER COLUMN "customer_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "customer_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ALTER COLUMN "reviews_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundle_reviews:' || "reviews_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ALTER COLUMN "bundle_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundles:' || "bundle_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ALTER COLUMN "customer_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "customer_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('orders:' || "order_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "user_id" SET DATA TYPE uuid USING "shop_schema"."_mig_text_uuid"('user', "user_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "order_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('orders:' || "order_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "product_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('products:' || "product_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "variant_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('product_variants:' || "variant_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "order_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('orders:' || "order_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "bundle_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('bundles:' || "bundle_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ALTER COLUMN "payment_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('payments:' || "payment_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ALTER COLUMN "order_id" SET DATA TYPE uuid USING "shop_schema"."_mig_uuid"('orders:' || "order_id"::text);--> statement-breakpoint
ALTER TABLE "shop_schema"."user" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."session" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."account" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."verification" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."cities" ALTER COLUMN "city_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "address_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."products" ALTER COLUMN "product_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ALTER COLUMN "variant_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."bundles" ALTER COLUMN "bundle_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "bundle_item_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ALTER COLUMN "reviews_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ALTER COLUMN "reviews_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ALTER COLUMN "payment_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_pkey" PRIMARY KEY ("address_id");--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."bundle_items_bundle_item_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."bundle_reviews_reviews_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."bundles_bundle_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."cities_city_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."orders_order_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."payments_payment_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."product_reviews_reviews_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."product_variants_variant_id_seq";--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."products_product_id_seq";--> statement-breakpoint
ALTER TABLE "shop_schema"."account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "shop_schema"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "shop_schema"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_city_id_cities_city_id_fk" FOREIGN KEY ("city_id") REFERENCES "shop_schema"."cities"("city_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_images" ADD CONSTRAINT "bundle_images_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ADD CONSTRAINT "bundle_reviews_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ADD CONSTRAINT "bundle_reviews_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ADD CONSTRAINT "orders_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "shop_schema"."user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ADD CONSTRAINT "payments_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" ADD CONSTRAINT "product_images_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_variant_id_product_variants_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "shop_schema"."product_variants"("variant_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ADD CONSTRAINT "product_reviews_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ADD CONSTRAINT "product_reviews_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_variants" ADD CONSTRAINT "product_variants_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE CASCADE;--> statement-breakpoint
DROP FUNCTION IF EXISTS "shop_schema"."_mig_text_uuid"(text, text);--> statement-breakpoint
DROP FUNCTION IF EXISTS "shop_schema"."_mig_uuid"(text);
