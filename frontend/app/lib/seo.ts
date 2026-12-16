import type { MetaDescriptor } from "react-router";
import { STORE_NAME, storeTitle } from "./store-info";

const DEFAULT_DESCRIPTION =
  "Wraps, straps, sleeves and bags for heavy lifting. Cash on delivery across Egypt.";
const DEFAULT_OG_IMAGE = "/og-default.png";
export const NOINDEX = "noindex,nofollow";

type MatchLike = { id: string; loaderData?: unknown } | undefined;

export function siteUrlOf(matches: readonly MatchLike[]): string {
  const root = matches.find((m) => m?.id === "root")?.loaderData as
    | { siteUrl?: string }
    | undefined;
  return root?.siteUrl ?? "";
}

export const absoluteUrl = (siteUrl: string, path: string) =>
  /^https?:\/\//.test(path) ? path : `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;

export const piastersToAmount = (piasters: number) => (piasters / 100).toFixed(2);

export const jsonLd = (data: Record<string, unknown>): MetaDescriptor => ({
  "script:ld+json": data,
});

export function noindexMeta(title: string): MetaDescriptor[] {
  return [{ title: storeTitle(title) }, { name: "robots", content: NOINDEX }];
}

type SeoInput = {
  siteUrl: string;
  path: string;
  title: string;
  fullTitle?: boolean;
  description?: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "product";
  extra?: MetaDescriptor[];
};

export function seoMeta({
  siteUrl,
  path,
  title,
  fullTitle,
  description = DEFAULT_DESCRIPTION,
  image = DEFAULT_OG_IMAGE,
  imageAlt,
  type = "website",
  extra = [],
}: SeoInput): MetaDescriptor[] {
  const pageTitle = fullTitle ? title : storeTitle(title);
  const url = absoluteUrl(siteUrl, path);
  const imageUrl = absoluteUrl(siteUrl, image);
  const isDefaultImage = image === DEFAULT_OG_IMAGE;
  return [
    { title: pageTitle },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:site_name", content: STORE_NAME },
    { property: "og:locale", content: "en_EG" },
    { property: "og:type", content: type },
    { property: "og:title", content: pageTitle },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: imageUrl },
    { property: "og:image:alt", content: imageAlt ?? (isDefaultImage ? STORE_NAME : title) },
    ...(isDefaultImage
      ? [
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
        ]
      : []),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: pageTitle },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: imageUrl },
    ...extra,
  ];
}
