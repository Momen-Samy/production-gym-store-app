import {
  ADMIN_REVIEWS_PAGE_SIZE,
  type AdminReview,
  type AdminReviewList,
  adminReviewsQuery,
  type ReviewStatus,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import type { BackendAdminReviewsResponse } from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

export async function getAdminReviews(request: Request): Promise<AdminReviewList> {
  await requireAdmin(request);
  const query = parseQuery(request, adminReviewsQuery);

  const { reviews, counts } = await api<BackendAdminReviewsResponse>(request, "/api/reviews/admin");

  const mapped: AdminReview[] = reviews.map((r) => ({
    id: `${r.kind}:${r.targetId}:${r.reviewsId}`,
    status: r.status,
    rating: r.rating,
    body: r.comment,
    authorName: r.customerName,
    productName: r.targetTitle,
    createdAt: r.reviewDate,
  }));

  const needle = query.q?.toLowerCase();
  const matches = mapped.filter(
    (r) =>
      r.status === query.status &&
      (!needle ||
        r.productName.toLowerCase().includes(needle) ||
        r.authorName.toLowerCase().includes(needle)),
  );

  const { items, ...paging } = paginate(matches, query.page, ADMIN_REVIEWS_PAGE_SIZE);
  return {
    reviews: items,
    ...paging,
    counts,
  };
}

export async function moderateAdminReview(
  request: Request,
  id: string,
  to: Exclude<ReviewStatus, "pending">,
): Promise<void> {
  await requireAdmin(request);
  const [kind, targetId, reviewId] = id.split(":");
  if (!targetId || !reviewId) throw data(null, { status: 404 });
  const segment = kind === "bundle" ? "bundles" : "products";
  await api(request, `/api/reviews/${segment}/${targetId}/${reviewId}/status`, {
    method: "PUT",
    body: JSON.stringify({ status: to }),
  }).catch((err) => {
    if (err instanceof ApiError && err.status === 404) {
      throw data(null, { status: 404 });
    }
    throw err;
  });
}
