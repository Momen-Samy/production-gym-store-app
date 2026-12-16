import { BUNDLES_CATEGORY } from "@ox/backend/contracts";
import { data } from "react-router";
import { getProducts } from "~/lib/catalog.server";
import { getFeaturedReviews } from "~/lib/reviews.server";
import { getSession } from "~/lib/session.server";
import { getCacheVersion } from "~/lib/settings.server";
import type { Route } from "./+types/home-section";

export async function loader({ request, params }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const [cacheVersion, session] = await Promise.all([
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

  switch (params.section) {
    case "products": {
      const { products } = await getProducts(request, {
        excludeCategory: BUNDLES_CATEGORY,
        limit: 6,
      });
      return data({ section: "products" as const, products: products.slice(0, 6) }, { headers });
    }
    case "bundles": {
      const { products } = await getProducts(request, { category: BUNDLES_CATEGORY });
      return data({ section: "bundles" as const, products }, { headers });
    }
    case "reviews": {
      const { reviews } = await getFeaturedReviews(request);
      return data({ section: "reviews" as const, reviews }, { headers });
    }
    default:
      throw data(null, { status: 404 });
  }
}

export type HomeSectionData = Awaited<ReturnType<typeof loader>>["data"];
