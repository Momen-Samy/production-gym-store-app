ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DEFAULT 'pending'::text;--> statement-breakpoint
UPDATE "shop_schema"."orders" SET "status" = 'pending' WHERE "status" = 'confirmed';--> statement-breakpoint
DROP TYPE "shop_schema"."order_status";--> statement-breakpoint
CREATE TYPE "shop_schema"."order_status" AS ENUM('pending', 'shipped', 'delivered', 'returned', 'canceled');--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DEFAULT 'pending'::"shop_schema"."order_status";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DATA TYPE "shop_schema"."order_status" USING "status"::"shop_schema"."order_status";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" DROP CONSTRAINT IF EXISTS "addresses_pkey";--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "address_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ALTER COLUMN "address_id" SET DATA TYPE integer;--> statement-breakpoint
DROP SEQUENCE IF EXISTS "shop_schema"."addresses_address_id_seq";--> statement-breakpoint
WITH ranked AS (
  SELECT ctid, row_number() OVER (PARTITION BY "customer_id" ORDER BY "address_id") AS rn
  FROM "shop_schema"."addresses"
)
UPDATE "shop_schema"."addresses" a
SET "address_id" = r.rn
FROM ranked r
WHERE a.ctid = r.ctid;--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_pkey" PRIMARY KEY("customer_id","address_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."addresses" ADD CONSTRAINT "addresses_address_id_positive" CHECK ("shop_schema"."addresses"."address_id" > 0);
