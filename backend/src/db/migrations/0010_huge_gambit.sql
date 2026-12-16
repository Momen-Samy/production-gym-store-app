ALTER TYPE "shop_schema"."order_status" ADD VALUE 'confirmed' BEFORE 'delivered';--> statement-breakpoint
ALTER TYPE "shop_schema"."order_status" ADD VALUE 'shipped' BEFORE 'delivered';