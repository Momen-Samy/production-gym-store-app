ALTER TABLE "shop_schema"."bundle_items" DROP CONSTRAINT "bundle_items_bundle_product_unique";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD COLUMN "variant_id" uuid;--> statement-breakpoint
UPDATE "shop_schema"."bundle_items" bi
SET "variant_id" = (
  SELECT pv."variant_id"
  FROM "shop_schema"."product_variants" pv
  WHERE pv."product_id" = bi."product_id"
  ORDER BY pv."is_active" DESC, pv."variant_id" ASC
  LIMIT 1
)
WHERE bi."variant_id" IS NULL;--> statement-breakpoint
DELETE FROM "shop_schema"."bundle_items" WHERE "variant_id" IS NULL;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ALTER COLUMN "variant_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_variant_id_product_variants_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "shop_schema"."product_variants"("variant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bundle_items_variant_idx" ON "shop_schema"."bundle_items" USING btree ("variant_id");--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_items" ADD CONSTRAINT "bundle_items_bundle_variant_unique" UNIQUE("bundle_id","variant_id");