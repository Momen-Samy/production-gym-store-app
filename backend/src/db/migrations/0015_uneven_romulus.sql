CREATE TABLE "shop_schema"."colors" (
	"color_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(50) NOT NULL,
	CONSTRAINT "colors_name_unique" UNIQUE("name"),
	CONSTRAINT "colors_name_non_empty" CHECK (length(btrim("shop_schema"."colors"."name")) > 0)
);--> statement-breakpoint
INSERT INTO "shop_schema"."colors" ("name") VALUES ('standard') ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
INSERT INTO "shop_schema"."colors" ("name")
SELECT DISTINCT lower(btrim("color"))
FROM "shop_schema"."product_variants"
WHERE length(btrim("color")) > 0
ON CONFLICT ("name") DO NOTHING;
