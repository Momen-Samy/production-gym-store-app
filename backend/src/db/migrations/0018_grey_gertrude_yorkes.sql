ALTER TABLE "shop_schema"."orders" ADD COLUMN "access_token" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
CREATE INDEX "orders_phone_status_idx" ON "shop_schema"."orders" USING btree ("phone","status");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_access_token_unique" ON "shop_schema"."orders" USING btree ("access_token");