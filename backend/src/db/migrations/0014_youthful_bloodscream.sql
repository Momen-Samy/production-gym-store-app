CREATE SEQUENCE IF NOT EXISTS "shop_schema"."order_number_seq" INCREMENT BY 1 MINVALUE 1000 MAXVALUE 9223372036854775807 START WITH 1000 CACHE 1;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" DROP CONSTRAINT IF EXISTS "product_order_items_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" DROP CONSTRAINT IF EXISTS "bundle_order_items_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" DROP CONSTRAINT IF EXISTS "payments_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."order_status_history" DROP CONSTRAINT IF EXISTS "order_status_history_order_id_orders_order_id_fk";--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" SET DATA TYPE varchar(64) USING "order_id"::text;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ALTER COLUMN "order_id" SET DATA TYPE varchar(64) USING "order_id"::text;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ALTER COLUMN "order_id" SET DATA TYPE varchar(64) USING "order_id"::text;--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ALTER COLUMN "order_id" SET DATA TYPE varchar(64) USING "order_id"::text;--> statement-breakpoint
ALTER TABLE "shop_schema"."order_status_history" ALTER COLUMN "order_id" SET DATA TYPE varchar(64) USING "order_id"::text;--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "shop_schema"."orders" WHERE "order_id" !~ '^po-[1-9][0-9]{3,}$') THEN
    CREATE TEMP TABLE "_order_id_remap" (
      "old_order_id" varchar(64) PRIMARY KEY,
      "new_order_id" varchar(64) NOT NULL UNIQUE
    ) ON COMMIT DROP;

    INSERT INTO "_order_id_remap" ("old_order_id", "new_order_id")
    SELECT
      "order_id",
      'po-' || nextval('shop_schema.order_number_seq')::text
    FROM (
      SELECT "order_id"
      FROM "shop_schema"."orders"
      WHERE "order_id" !~ '^po-[1-9][0-9]{3,}$'
      ORDER BY "order_date" ASC, "order_id" ASC
    ) AS ordered_orders;

    UPDATE "shop_schema"."product_order_items" AS poi
    SET "order_id" = m."new_order_id"
    FROM "_order_id_remap" AS m
    WHERE poi."order_id" = m."old_order_id";

    UPDATE "shop_schema"."bundle_order_items" AS boi
    SET "order_id" = m."new_order_id"
    FROM "_order_id_remap" AS m
    WHERE boi."order_id" = m."old_order_id";

    UPDATE "shop_schema"."payments" AS p
    SET "order_id" = m."new_order_id"
    FROM "_order_id_remap" AS m
    WHERE p."order_id" = m."old_order_id";

    UPDATE "shop_schema"."order_status_history" AS osh
    SET "order_id" = m."new_order_id"
    FROM "_order_id_remap" AS m
    WHERE osh."order_id" = m."old_order_id";

    UPDATE "shop_schema"."orders" AS o
    SET "order_id" = m."new_order_id"
    FROM "_order_id_remap" AS m
    WHERE o."order_id" = m."old_order_id";
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ALTER COLUMN "order_id" SET DEFAULT ('po-' || nextval('shop_schema.order_number_seq')::text);--> statement-breakpoint
ALTER SEQUENCE "shop_schema"."order_number_seq" OWNED BY "shop_schema"."orders"."order_id";--> statement-breakpoint
ALTER TABLE "shop_schema"."product_order_items" ADD CONSTRAINT "product_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" ADD CONSTRAINT "bundle_order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."payments" ADD CONSTRAINT "payments_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."order_status_history" ADD CONSTRAINT "order_status_history_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "shop_schema"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."orders" ADD CONSTRAINT "orders_order_id_format" CHECK ("shop_schema"."orders"."order_id" ~ '^po-[1-9][0-9]{3,}$');
