CREATE TABLE "shop_schema"."bundle_order_item_variants" (
	"order_item_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	CONSTRAINT "bundle_order_item_variants_order_item_id_product_id_pk" PRIMARY KEY("order_item_id","product_id")
);
--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_items" DROP CONSTRAINT "bundle_order_items_order_bundle_unique";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_order_item_id_bundle_order_items_order_item_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "shop_schema"."bundle_order_items"("order_item_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_order_item_variants" ADD CONSTRAINT "bundle_order_item_variants_variant_id_product_variants_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "shop_schema"."product_variants"("variant_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bundle_order_item_variants_variant_idx" ON "shop_schema"."bundle_order_item_variants" USING btree ("variant_id");--> statement-breakpoint
INSERT INTO "shop_schema"."bundle_order_item_variants" ("order_item_id", "product_id", "variant_id")
SELECT DISTINCT ON (boi."order_item_id", bi."product_id") boi."order_item_id", bi."product_id", bi."variant_id"
FROM "shop_schema"."bundle_order_items" boi
JOIN "shop_schema"."bundle_items" bi ON bi."bundle_id" = boi."bundle_id"
ORDER BY boi."order_item_id", bi."product_id", bi."variant_id";
