import { productReviewsQuery } from "@ox/backend/contracts";
import { data } from "react-router";
import { getProductReviews } from "~/lib/product.server";
import { parseQuery } from "~/lib/request.server";
import { getSession } from "~/lib/session.server";
import { getCacheVersion } from "~/lib/settings.server";
import type { Route } from "./+types/product-reviews";

export async function loader({ request, params }: Route.LoaderArgs) {
  try {
    const url = new URL(request.url);
    const [reviewsData, cacheVersion, session] = await Promise.all([
      getProductReviews(request, params.slug, parseQuery(request, productReviewsQuery)),
      getCacheVersion(request),
      getSession(request),
    ]);
    const isAdmin = session?.user.role === "admin";
    const versionMatches = url.searchParams.get("v") === String(cacheVersion);
    const headers: Record<string, string> =
      !isAdmin && versionMatches
        ? {
            "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
            ETag: `"v${cacheVersion}"`,
          }
        : { "Cache-Control": "private, no-store" };
    return data(reviewsData, { headers });
  } catch {
    return data({ error: "Couldn't load more reviews" }, { status: 500 });
  }
}
