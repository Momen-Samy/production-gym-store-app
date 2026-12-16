import type { FeaturedReview } from "@ox/backend/contracts";
import { api } from "./api.server";
import type { BackendProductListItem, BackendProductReviewItem } from "./backend-types.server";

export async function getFeaturedReviews(request: Request): Promise<{ reviews: FeaturedReview[] }> {
  try {
    const { products } = await api<{ products: BackendProductListItem[] }>(
      request,
      "/api/products",
    );
    const active = products.filter((p) => p.isActive).slice(0, 6);
    const groups = await Promise.all(
      active.map(async (product) => {
        const { reviews } = await api<{ reviews: BackendProductReviewItem[] }>(
          request,
          `/api/reviews/products/${product.productId}`,
        ).catch(() => ({ reviews: [] }));
        return reviews
          .filter((r) => r.comment.trim().length > 0)
          .map(
            (r): FeaturedReview => ({
              id: r.reviewsId,
              rating: r.rating,
              body: r.comment,
              authorName: r.customerName,
              productName: product.title,
              productSlug: product.productId,
              image: product.imageUrl || "",
            }),
          );
      }),
    );

    return {
      reviews: groups
        .flat()
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6),
    };
  } catch {
    return { reviews: [] };
  }
}
