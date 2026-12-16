import { getProducts } from "~/lib/catalog.server";
import { getSiteUrl } from "~/lib/site.server";
import type { Route } from "./+types/sitemap";

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function loader({ request }: Route.LoaderArgs) {
  const siteUrl = getSiteUrl(request);
  const { products } = await getProducts(request);
  const lastmod = new Date().toISOString().slice(0, 10);
  const paths = [
    "/",
    "/products",
    ...products.map((p) => `/products/${encodeURIComponent(p.slug)}`),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths
  .map((p) => `  <url><loc>${escapeXml(siteUrl + p)}</loc><lastmod>${lastmod}</lastmod></url>`)
  .join("\n")}
</urlset>
`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "CDN-Cache-Control": "public, max-age=86400",
      "Cloudflare-CDN-Cache-Control": "public, max-age=86400",
    },
  });
}
