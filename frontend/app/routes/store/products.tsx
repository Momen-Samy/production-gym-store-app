import {
  STORE_CATALOG_FILTERS,
  STORE_PRODUCTS_PAGE_SIZE,
  type StoreCatalogFilter,
  type StoreCatalogPage,
} from "@ox/backend/contracts";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import { SearchBar } from "~/components/admin/search-bar";
import { Container } from "~/components/layout/container";
import { FilterPills } from "~/components/layout/filter-pills";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { ProductCard } from "~/components/store/product-card";
import { StoreRouteError } from "~/components/store/route-error";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import {
  getCachedRouteData,
  setCachedRouteData,
  updateStoreCacheVersion,
} from "~/lib/browser-cache.client";
import { getStoreCatalog } from "~/lib/catalog.server";
import { seoMeta, siteUrlOf } from "~/lib/seo";
import { getCacheVersion } from "~/lib/settings.server";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/products";

type ProductsLoaderData = {
  catalog: StoreCatalogPage;
  cacheVersion: number;
};

function cacheKeyForUrl(requestUrl: string): string {
  const url = new URL(requestUrl);
  return `products:${url.search}`;
}

export function meta({ matches }: Route.MetaArgs) {
  const siteUrl = siteUrlOf(matches);
  return seoMeta({
    siteUrl,
    path: "/products",
    title: "Products",
    description: "Browse OX gym gear, straps, wraps, and bundles.",
  });
}

export async function loader({ request }: Route.LoaderArgs): Promise<ProductsLoaderData> {
  const [catalog, cacheVersion] = await Promise.all([
    getStoreCatalog(request),
    getCacheVersion(request),
  ]);
  return { catalog, cacheVersion };
}

export async function clientLoader({ request, serverLoader }: Route.ClientLoaderArgs) {
  const key = cacheKeyForUrl(request.url);
  const cached = getCachedRouteData<ProductsLoaderData>(key);
  if (cached) return cached;
  const fresh = await serverLoader();
  updateStoreCacheVersion(fresh.cacheVersion);
  setCachedRouteData(key, fresh);
  return fresh;
}

const FILTER_LABELS: Record<StoreCatalogFilter, string> = {
  all: "All",
  products: "Products",
  bundles: "Bundles",
};

export default function Products({ loaderData }: Route.ComponentProps) {
  const { catalog, cacheVersion } = loaderData;
  const [params] = useSearchParams();
  const { hrefFor, pageHref } = useListUrl();

  const rawCategory = params.get("category") ?? "all";
  const activeCategory: StoreCatalogFilter = (STORE_CATALOG_FILTERS as readonly string[]).includes(
    rawCategory,
  )
    ? (rawCategory as StoreCatalogFilter)
    : "all";
  const q = params.get("q") ?? "";
  const filtered = Boolean(q || activeCategory !== "all");
  const rangeStart = (catalog.page - 1) * STORE_PRODUCTS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(catalog.page * STORE_PRODUCTS_PAGE_SIZE, catalog.total);

  useEffect(() => {
    updateStoreCacheVersion(cacheVersion);
    const key = cacheKeyForUrl(window.location.href);
    setCachedRouteData(key, { catalog, cacheVersion });
  }, [catalog, cacheVersion]);

  return (
    <section className="bg-[#f6f5f5] py-10 md:py-16">
      <Container className="flex flex-col gap-8">
        <PageHeader title="Products" />

        <div className="flex flex-col gap-4">
          <SearchBar
            value={q}
            label="Search products and bundles"
            placeholder="Search products and bundles..."
            carry={{ category: activeCategory === "all" ? null : activeCategory }}
            debounceMs={300}
            className="sm:max-w-md"
          />
          <FilterPills
            items={STORE_CATALOG_FILTERS.map((filter) => ({
              key: filter,
              label: FILTER_LABELS[filter],
              to: hrefFor({ category: filter === "all" ? null : filter }),
              active: activeCategory === filter,
              count: catalog.counts[filter],
            }))}
          />
        </div>

        {catalog.items.length === 0 ? (
          <Empty className="border bg-white">
            <EmptyHeader>
              <EmptyTitle>{filtered ? "No matching products" : "Nothing here yet"}</EmptyTitle>
            </EmptyHeader>
            {filtered ? (
              <EmptyContent>
                <Button variant="outline" render={<Link to="/products" />} nativeButton={false}>
                  Clear filters
                </Button>
              </EmptyContent>
            ) : null}
          </Empty>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,260px)] justify-center gap-x-4 gap-y-8 sm:justify-start md:gap-x-6">
            {catalog.items.map((item) => (
              <li key={item.slug} className="min-w-0">
                <ProductCard product={item} />
              </li>
            ))}
          </ul>
        )}

        {catalog.total > 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground text-sm tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {catalog.total}
            </span>
            <Pagination
              page={catalog.page}
              pageCount={catalog.pageCount}
              hrefFor={pageHref}
              alwaysShow
            />
          </div>
        ) : null}
      </Container>
    </section>
  );
}

export function ErrorBoundary() {
  return <StoreRouteError message="Couldn't load products" />;
}
