CREATE TABLE "shop_schema"."bundle_reviews" (
	"reviews_id" bigserial PRIMARY KEY NOT NULL,
	"bundle_id" integer NOT NULL,
	"customer_id" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"review_date" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bundle_reviews_one_per_customer" UNIQUE("bundle_id","customer_id"),
	CONSTRAINT "bundle_reviews_rating_range" CHECK ("shop_schema"."bundle_reviews"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "shop_schema"."product_reviews" (
	"reviews_id" bigserial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"customer_id" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"review_date" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_reviews_one_per_customer" UNIQUE("product_id","customer_id"),
	CONSTRAINT "product_reviews_rating_range" CHECK ("shop_schema"."product_reviews"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ADD CONSTRAINT "bundle_reviews_bundle_id_bundles_bundle_id_fk" FOREIGN KEY ("bundle_id") REFERENCES "shop_schema"."bundles"("bundle_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."bundle_reviews" ADD CONSTRAINT "bundle_reviews_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ADD CONSTRAINT "product_reviews_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "shop_schema"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_schema"."product_reviews" ADD CONSTRAINT "product_reviews_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "shop_schema"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bundle_reviews_bundle_idx" ON "shop_schema"."bundle_reviews" USING btree ("bundle_id");--> statement-breakpoint
CREATE INDEX "product_reviews_product_idx" ON "shop_schema"."product_reviews" USING btree ("product_id");