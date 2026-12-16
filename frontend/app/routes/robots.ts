import { getSiteUrl } from "~/lib/site.server";
import type { Route } from "./+types/robots";

export function loader({ request }: Route.LoaderArgs) {
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /account",
    "Disallow: /login",
    "Disallow: /register",
    "Disallow: /forgot-password",
    "Disallow: /reset-password",
    "Disallow: /checkout",
    "Disallow: /order/",
    "Disallow: /cart/",
    "Disallow: /api/",
    "",
    `Sitemap: ${getSiteUrl(request)}/sitemap.xml`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "CDN-Cache-Control": "public, max-age=86400",
      "Cloudflare-CDN-Cache-Control": "public, max-age=86400",
    },
  });
}
