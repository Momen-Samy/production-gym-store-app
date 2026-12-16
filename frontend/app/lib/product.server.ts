import {
  BUNDLES_CATEGORY,
  PRODUCT_REVIEWS_PAGE_SIZE,
  type ProductDetail,
  type ProductReview,
  type ProductReviewsQuery,
  type ProductReviewsResponse,
  type ProductVariant,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendBundleDetails,
  type BackendBundleReviewItem,
  type BackendCatalogImage,
  type BackendProductDetails,
  type BackendProductListItem,
  type BackendProductReviewItem,
  bundleIdFromSlug,
  bundleParts,
  egpToPiasters,
  egpToPiastersOrNull,
  isBundleSlug,
} from "./backend-types.server";
import { toProductListItem } from "./catalog.server";

function mapImages(images: BackendCatalogImage[], title: string) {
  if (images.length === 0) return [];
  return [...images]
    .sort((a, b) => a.position - b.position)
    .map((img) => ({ url: img.url, alt: title }));
}

function mapVariants(
  variants: Pick<
    BackendProductDetails["variants"][number],
    "variantId" | "size" | "color" | "stock"
  >[],
): ProductVariant[] {
  if (variants.length === 1) {
    const only = variants[0];
    if (only && only.size === "standard" && only.color === "standard") {
      return [{ id: only.variantId, size: null, color: null, stock: only.stock }];
    }
  }
  return variants.map((v) => ({
    id: v.variantId,
    size: v.size === "standard" ? null : v.size,
    color: v.color === "standard" ? null : v.color,
    stock: v.stock,
  }));
}

function mapProductReview(r: BackendProductReviewItem | BackendBundleReviewItem): ProductReview {
  return {
    id: r.reviewsId,
    rating: r.rating,
    body: r.comment,
    authorName: r.customerName,
    createdAt: r.reviewDate,
  };
}

function summarize(all: ProductReview[]) {
  const total = all.reduce((sum, review) => sum + review.rating, 0);
  return {
    average: all.length > 0 ? Math.round((total / all.length) * 10) / 10 : null,
    count: all.length,
    breakdown: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: all.filter((review) => review.rating === stars).length,
    })),
  };
}

function pickRelated(
  allProducts: BackendProductListItem[],
  excludeProductId: string | null,
  collection: string,
) {
  const active = allProducts.filter((p) => p.isActive && p.productId !== excludeProductId);
  return [
    ...active.filter((p) => p.collection === collection),
    ...active.filter((p) => p.collection !== collection),
  ]
    .slice(0, 4)
    .map(toProductListItem);
}

export async function getProduct(request: Request, rawSlug: string): Promise<ProductDetail> {
  if (isBundleSlug(rawSlug)) {
    const id = bundleIdFromSlug(rawSlug);
    const [{ bundle }, reviewsRes, productsRes] = await Promise.all([
      api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${id}`).catch((err) => {
        if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
          throw data(null, { status: 404 });
        }
        throw err;
      }),
      api<{ reviews: BackendBundleReviewItem[] }>(request, `/api/reviews/bundles/${id}`).catch(
        () => ({ reviews: [] }),
      ),
      api<{ products: BackendProductListItem[] }>(request, "/api/products").catch(() => ({
        products: [],
      })),
    ]);

    const reviews = reviewsRes.reviews.map(mapProductReview);
    const summary = summarize(reviews);
    return {
      slug: rawSlug,
      name: bundle.title,
      categorySlug: BUNDLES_CATEGORY,
      price: egpToPiasters(bundle.price),
      salePrice: egpToPiastersOrNull(bundle.priceAfterDiscount),
      rating: summary.average ?? (bundle.rating > 0 ? bundle.rating : null),
      reviewCount: summary.count,
      description: bundle.description,
      images: mapImages(bundle.images, bundle.title),
      variants: [],
      bundleParts: bundleParts(bundle.items).map((part) => ({
        productId: part.productId,
        name: part.title,
        image: part.image,
        variants: mapVariants(
          part.variants.map((v) => ({ ...v, stock: v.isActive ? v.stock : 0 })),
        ),
      })),
      returnPolicy: bundle.returnPolicy ?? [],
      related: pickRelated(productsRes.products, null, bundle.collection),
    };
  }

  const [{ product }, reviewsRes, productsRes] = await Promise.all([
    api<{ product: BackendProductDetails }>(request, `/api/products/${rawSlug}`).catch((err) => {
      if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
        throw data(null, { status: 404 });
      }
      throw err;
    }),
    api<{ reviews: BackendProductReviewItem[] }>(request, `/api/reviews/products/${rawSlug}`).catch(
      () => ({ reviews: [] }),
    ),
    api<{ products: BackendProductListItem[] }>(request, "/api/products").catch(() => ({
      products: [],
    })),
  ]);

  const reviews = reviewsRes.reviews.map(mapProductReview);
  const summary = summarize(reviews);
  return {
    slug: product.productId,
    name: product.title,
    categorySlug: product.collection,
    price: egpToPiasters(product.price),
    salePrice: egpToPiastersOrNull(product.priceAfterDiscount),
    rating: summary.average ?? (product.rating > 0 ? product.rating : null),
    reviewCount: summary.count,
    description: product.description,
    images: mapImages(product.images, product.title),
    variants: mapVariants(product.variants),
    bundleParts: [],
    related: pickRelated(productsRes.products, product.productId, product.collection),
    returnPolicy: product.returnPolicy ?? [],
  };
}

export async function getProductReviews(
  request: Request,
  rawSlug: string,
  query: Partial<ProductReviewsQuery> = {},
): Promise<ProductReviewsResponse> {
  const path = isBundleSlug(rawSlug)
    ? `/api/reviews/bundles/${bundleIdFromSlug(rawSlug)}`
    : `/api/reviews/products/${rawSlug}`;
  const { reviews: rawReviews } = await api<{
    reviews: (BackendProductReviewItem | BackendBundleReviewItem)[];
  }>(request, path).catch(() => ({ reviews: [] }));
  const all = rawReviews.map(mapProductReview);
  const pageCount = Math.ceil(all.length / PRODUCT_REVIEWS_PAGE_SIZE);
  const page = Math.min(Math.max(query.page ?? 1, 1), Math.max(pageCount, 1));
  return {
    reviews: all.slice((page - 1) * PRODUCT_REVIEWS_PAGE_SIZE, page * PRODUCT_REVIEWS_PAGE_SIZE),
    page,
    pageCount,
    summary: summarize(all),
  };
}
