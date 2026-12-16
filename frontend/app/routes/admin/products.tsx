import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  type AdminProductListItem,
  type AdminProductListVariant,
} from "@ox/backend/contracts";
import { Link, useSearchParams } from "react-router";
import { ColorsDialog } from "~/components/admin/colors-dialog";
import { AdminRouteError } from "~/components/admin/route-error";
import { SearchBar } from "~/components/admin/search-bar";
import { ActiveBadge } from "~/components/admin/status-badge";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { getAdminProducts } from "~/lib/admin-products.server";
import { pluralize } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/products";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Products") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminProducts(request);
}

export default function Products({
  loaderData: { products, colors, page, pageCount, total },
}: Route.ComponentProps) {
  const [params] = useSearchParams();
  const { hrefFor, pageHref } = useListUrl();
  const q = params.get("q") ?? "";
  const lowOnly = params.get("stock") === "low";
  const filtered = q !== "" || lowOnly;
  const rangeStart = (page - 1) * ADMIN_PRODUCTS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_PRODUCTS_PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Products"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ColorsDialog colors={colors} triggerLabel="Colors" triggerSize="lg" />
            <Button size="lg" nativeButton={false} render={<Link to="/admin/products/new" />}>
              <HugeiconsIcon icon={Add01Icon} strokeWidth={1.5} data-icon="inline-start" />
              Add product
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          value={q}
          label="Search products"
          placeholder="Search by product name"
          carry={{ stock: lowOnly ? "low" : null }}
          debounceMs={300}
          className="sm:flex-1"
        />
        <Button
          nativeButton={false}
          render={<Link to={hrefFor({ stock: lowOnly ? null : "low" })} aria-pressed={lowOnly} />}
          variant={lowOnly ? "default" : "outline"}
        >
          Low stock
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{pluralize(total, "product")}</CardTitle>
        </CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{filtered ? "No products match" : "No products yet"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader className="max-lg:hidden">
                <TableRow>
                  <TableHead className="text-center">Image</TableHead>
                  <TableHead className="text-center">Product</TableHead>
                  <TableHead className="text-center">Category</TableHead>
                  <TableHead className="text-center">Price</TableHead>
                  <TableHead className="text-center">Stock</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <Row key={p.id} product={p} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {total > 0 ? (
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground text-sm tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {total}
            </span>
            <Pagination page={page} pageCount={pageCount} hrefFor={pageHref} alwaysShow />
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
}

function Thumb({ product: p }: { product: AdminProductListItem }) {
  return p.image ? (
    <img
      src={p.image}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      className="bg-surface block size-16 rounded-xl object-cover lg:mx-auto"
    />
  ) : (
    <span aria-hidden className="bg-surface block size-16 rounded-xl lg:mx-auto" />
  );
}

function Price({ product: p }: { product: AdminProductListItem }) {
  return p.salePrice === null ? (
    <span className="font-semibold tabular-nums">{formatEGP(p.price)}</span>
  ) : (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 font-semibold tabular-nums lg:whitespace-nowrap">
      <span className="whitespace-nowrap">{formatEGP(p.salePrice)}</span>
      <span className="text-muted-foreground font-normal whitespace-nowrap line-through">
        {formatEGP(p.price)}
      </span>
    </span>
  );
}

function formatVariantSummary(v: AdminProductListVariant): string {
  const parts = [v.size, v.color].filter((part) => part !== "standard");
  return parts.length > 0 ? parts.join(" / ") : "Standard";
}

function VariantStockList({
  product: p,
  centered = false,
}: {
  product: AdminProductListItem;
  centered?: boolean;
}) {
  if (p.variants.length === 0) {
    return (
      <div className={centered ? "flex justify-center" : undefined}>
        <StockBadge stock={p.totalStock} low={p.lowStock} />
      </div>
    );
  }

  return (
    <div
      className={
        centered ? "mx-auto flex w-full max-w-64 flex-col gap-2 py-1" : "flex flex-col gap-2"
      }
    >
      {p.variants.map((v) => (
        <div
          key={v.id}
          className={`grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-3 ${v.active ? "" : "opacity-60"}`}
        >
          <span
            className={`flex flex-wrap items-center gap-1.5 text-sm capitalize ${centered ? "justify-center text-center" : ""}`}
          >
            <span>{formatVariantSummary(v)}</span>
            {!v.active ? (
              <Badge variant="outline" className="h-4 px-1.5 text-xs normal-case">
                Inactive
              </Badge>
            ) : null}
          </span>
          <div className="flex justify-center">
            <StockBadge stock={v.stock} low={v.lowStock} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({ product: p }: { product: AdminProductListItem }) {
  const to = `/admin/products/${p.id}`;
  return (
    <TableRow className="relative">
      <TableCell className="w-16 align-top max-lg:px-0 max-lg:pr-3">
        <Thumb product={p} />
      </TableCell>
      <TableCell className="whitespace-normal lg:text-center">
        <div className="flex flex-col gap-2 lg:items-center">
          <Link to={to} className="font-semibold break-words after:absolute after:inset-0">
            {p.name}
          </Link>
          <div className="text-muted-foreground flex flex-col gap-2 lg:hidden">
            <span>{p.categoryName}</span>
            <Price product={p} />
            <VariantStockList product={p} />
            <span>
              <ActiveBadge active={p.active} />
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground hidden text-center lg:table-cell">
        {p.categoryName}
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <Price product={p} />
      </TableCell>
      <TableCell className="hidden min-w-48 whitespace-normal lg:table-cell">
        <VariantStockList product={p} centered />
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <ActiveBadge active={p.active} />
      </TableCell>
    </TableRow>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Products" message="Couldn't load products" />;
}

function StockBadge({ stock, low }: { stock: number; low?: boolean }) {
  const className = "min-w-10 justify-center tabular-nums";
  if (stock <= 0) {
    return (
      <Badge variant="destructive" className={className}>
        {stock}
      </Badge>
    );
  }
  return (
    <Badge variant={low ? "secondary" : "outline"} className={className}>
      {stock}
    </Badge>
  );
}
