ALTER TABLE "shop_schema"."bundle_images" ALTER COLUMN "position" SET DEFAULT 1;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" ALTER COLUMN "position" SET DEFAULT 1;--> statement-breakpoint
UPDATE "shop_schema"."product_images" pi
SET "position" = pi."position" + (1 - mins.min_pos)
FROM (
  SELECT "product_id", MIN("position") AS min_pos
  FROM "shop_schema"."product_images"
  GROUP BY "product_id"
  HAVING MIN("position") < 1
) mins
WHERE pi."product_id" = mins."product_id";--> statement-breakpoint
UPDATE "shop_schema"."bundle_images" bi
SET "position" = bi."position" + (1 - mins.min_pos)
FROM (
  SELECT "bundle_id", MIN("position") AS min_pos
  FROM "shop_schema"."bundle_images"
  GROUP BY "bundle_id"
  HAVING MIN("position") < 1
) mins
WHERE bi."bundle_id" = mins."bundle_id";--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_images" ADD CONSTRAINT "bundle_images_position_positive" CHECK ("shop_schema"."bundle_images"."position" >= 1);--> statement-breakpoint
ALTER TABLE "shop_schema"."product_images" ADD CONSTRAINT "product_images_position_positive" CHECK ("shop_schema"."product_images"."position" >= 1);