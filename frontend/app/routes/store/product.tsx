import type { ProductDetail, ProductReview, ProductReviewsResponse } from "@ox/backend/contracts";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { BackLink } from "~/components/layout/back-link";
import { Container } from "~/components/layout/container";
import { SectionTitle } from "~/components/layout/section-title";
import { BuyBox } from "~/components/product/buy-box";
import { Gallery } from "~/components/product/gallery";
import { Policy } from "~/components/product/policy";
import { Stars } from "~/components/product/stars";
import { ProductCard } from "~/components/store/product-card";
import { StoreRouteError } from "~/components/store/route-error";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import {
  getCachedRouteData,
  setCachedRouteData,
  updateStoreCacheVersion,
} from "~/lib/browser-cache.client";
import { formatDate, pluralize } from "~/lib/format";
import { getProduct, getProductReviews } from "~/lib/product.server";
import { absoluteUrl, jsonLd, noindexMeta, piastersToAmount, seoMeta, siteUrlOf } from "~/lib/seo";
import { getCacheVersion } from "~/lib/settings.server";
import { STORE_NAME } from "~/lib/store-info";
import type { Route } from "./+types/product";

type ProductLoaderData = {
  product: ProductDetail;
  reviewsData: ProductReviewsResponse;
  cacheVersion: number;
};

const metaDescription = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 160 ? `${flat.slice(0, 157).trimEnd()}...` : flat;
};

export function meta({ loaderData, matches, params }: Route.MetaArgs) {
  if (!loaderData) return noindexMeta("Product not found");
  const siteUrl = siteUrlOf(matches);
  const { product } = loaderData;
  const path = `/products/${params.slug}`;
  const url = absoluteUrl(siteUrl, path);
  const price = product.salePrice ?? product.price;
  const inStock =
    product.bundleParts.length > 0
      ? product.bundleParts.every((part) => part.variants.some((v) => v.stock > 0))
      : product.variants.some((v) => v.stock > 0);
  const availability = inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const description = metaDescription(product.description);
  const images = product.images.map((i) => absoluteUrl(siteUrl, i.url));
  const image = product.images[0];
  return seoMeta({
    siteUrl,
    path,
    title: product.name,
    description,
    image: image?.url,
    imageAlt: image?.alt,
    type: "product",
    extra: [
      { property: "product:price:amount", content: piastersToAmount(price) },
      { property: "product:price:currency", content: "EGP" },
      {
        property: "product:availability",
        content: inStock ? "in stock" : "out of stock",
      },
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": `${url}#product`,
        name: product.name,
        description,
        sku: product.slug,
        url,
        ...(images.length > 0 ? { image: images } : {}),
        brand: { "@type": "Brand", name: STORE_NAME },
        offers: {
          "@type": "Offer",
          url,
          priceCurrency: "EGP",
          price: piastersToAmount(price),
          availability,
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@type": "Organization", name: STORE_NAME },
        },
        ...(product.rating !== null && product.reviewCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: product.rating,
                reviewCount: product.reviewCount,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
      }),
      jsonLd({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${siteUrl}/`,
          },
          { "@type": "ListItem", position: 2, name: product.name, item: url },
        ],
      }),
    ],
  });
}

export async function loader({ request, params }: Route.LoaderArgs): Promise<ProductLoaderData> {
  const [product, reviewsData, cacheVersion] = await Promise.all([
    getProduct(request, params.slug),
    getProductReviews(request, params.slug, { page: 1 }),
    getCacheVersion(request),
  ]);
  return { product, reviewsData, cacheVersion };
}

export async function clientLoader({ params, serverLoader }: Route.ClientLoaderArgs) {
  const key = `product:${params.slug}`;
  const cached = getCachedRouteData<ProductLoaderData>(key);
  if (cached) return cached;
  const fresh = await serverLoader();
  updateStoreCacheVersion(fresh.cacheVersion);
  setCachedRouteData(key, fresh);
  return fresh;
}

export default function Product({ loaderData }: Route.ComponentProps) {
  const { product, reviewsData, cacheVersion } = loaderData;

  useEffect(() => {
    updateStoreCacheVersion(cacheVersion);
    setCachedRouteData(`product:${product.slug}`, { product, reviewsData, cacheVersion });
  }, [product, reviewsData, cacheVersion]);

  return (
    <>
      <Container className="flex flex-col gap-6 py-8 md:py-12">
        <BackLink to="/products">All products</BackLink>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] lg:gap-12">
          <Gallery key={`${product.slug}:${product.images.length}`} images={product.images} />
          <div className="flex flex-col gap-8">
            <BuyBox key={`${product.slug}:${variantsKey(product)}`} product={product} />
            <Policy items={product.returnPolicy} />
          </div>
        </div>
      </Container>

      <ReviewsSection
        key={`${product.slug}:${cacheVersion}`}
        slug={product.slug}
        initial={reviewsData}
        cacheVersion={cacheVersion}
      />

      <section className="bg-surface py-16 md:py-24">
        <Container>
          <SectionTitle>You may also like</SectionTitle>
          {product.related.length > 6 ? (
            <div className="mt-12 flex flex-col gap-6">
              <ul className="grid grid-cols-[repeat(auto-fill,260px)] justify-center gap-x-4 gap-y-8 sm:justify-start md:flex md:w-[260px] md:flex-col md:gap-6">
                {product.related.slice(0, 2).map((item) => (
                  <li key={item.slug} className="min-w-0">
                    <ProductCard product={item} />
                  </li>
                ))}
              </ul>
              <ul className="grid grid-cols-[repeat(auto-fill,260px)] justify-center gap-x-4 gap-y-8 sm:justify-start md:gap-x-6">
                {product.related.slice(2).map((item) => (
                  <li key={item.slug} className="min-w-0">
                    <ProductCard product={item} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul className="mt-12 grid grid-cols-[repeat(auto-fill,260px)] justify-center gap-x-4 gap-y-8 sm:justify-start md:gap-x-6">
              {product.related.map((item) => (
                <li key={item.slug} className="min-w-0">
                  <ProductCard product={item} />
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>
    </>
  );
}

function ReviewsSection({
  slug,
  initial,
  cacheVersion,
}: {
  slug: string;
  initial: ProductReviewsResponse;
  cacheVersion: number;
}) {
  const fetcher = useFetcher<ProductReviewsResponse | { error: string }>();
  const [reviews, setReviews] = useState<ProductReview[]>(initial.reviews);
  const [page, setPage] = useState(initial.page);
  const [handled, setHandled] = useState(fetcher.data);

  useEffect(() => {
    const res = fetcher.data;
    if (fetcher.state !== "idle" || !res || res === handled) return;
    setHandled(res);
    if ("reviews" in res) {
      setPage(res.page);
      setReviews((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.reviews.filter((r) => !seen.has(r.id))];
      });
    }
  }, [fetcher.state, fetcher.data, handled]);

  const { summary, pageCount } = initial;

  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-title"
      className="scroll-mt-16 py-12 md:py-16"
    >
      <Container className="flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <SectionTitle id="product-reviews-title">Customer reviews</SectionTitle>
          {summary.count > 0 && summary.average !== null ? (
            <div className="flex items-center gap-2 text-base">
              <Stars rating={Math.round(summary.average)} />
              <span className="font-semibold tabular-nums">{summary.average.toFixed(1)}</span>
              <span className="text-muted-foreground tabular-nums">
                ({pluralize(summary.count, "review")})
              </span>
            </div>
          ) : null}
        </div>

        {summary.count === 0 ? (
          <p className="text-muted-foreground">No reviews yet.</p>
        ) : (
          <>
            <ul className="grid gap-4 md:grid-cols-2">
              {reviews.map((review) => (
                <li key={review.id}>
                  <Card className="h-full">
                    <CardContent className="flex flex-col gap-2 pt-6">
                      <div className="flex items-center justify-between gap-2">
                        <Stars rating={review.rating} />
                        <time dateTime={review.createdAt} className="text-muted-foreground text-sm">
                          {formatDate(review.createdAt)}
                        </time>
                      </div>
                      <p className="font-semibold">{review.authorName}</p>
                      {review.body ? (
                        <p className="text-muted-foreground break-words whitespace-pre-line">
                          {review.body}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
            {page < pageCount ? (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  disabled={fetcher.state !== "idle"}
                  onClick={() => {
                    void fetcher.load(
                      `/products/${slug}/reviews?page=${page + 1}&v=${cacheVersion}`,
                    );
                  }}
                >
                  {fetcher.state !== "idle" ? "Loading..." : "Load more reviews"}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Container>
    </section>
  );
}

const variantsKey = (product: Route.ComponentProps["loaderData"]["product"]) =>
  [...product.variants, ...product.bundleParts.flatMap((part) => part.variants)]
    .map((v) => `${v.id}${v.size}${v.color}${v.stock}`)
    .join();

export function ErrorBoundary() {
  return (
    <StoreRouteError
      message="Couldn't load this product"
      notFound={{
        message: "Product not found",
        action: { to: "/products", label: "See all products" },
      }}
    />
  );
}
