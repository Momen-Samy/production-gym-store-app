ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DEFAULT 'pending'::text;--> statement-breakpoint
UPDATE "shop_schema"."orders" SET "status" = 'pending' WHERE "status" = 'shipped';--> statement-breakpoint
DROP TYPE "shop_schema"."order_status";--> statement-breakpoint
CREATE TYPE "shop_schema"."order_status" AS ENUM('pending', 'delivered', 'returned', 'canceled');--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DEFAULT 'pending'::"shop_schema"."order_status";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "status" SET DATA TYPE "shop_schema"."order_status" USING "status"::"shop_schema"."order_status";