import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ADMIN_BUNDLES_PAGE_SIZE,
  type AdminBundleItemSummary,
  type AdminBundleListItem,
} from "@ox/backend/contracts";
import { Link, useSearchParams } from "react-router";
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
import { getAdminBundles } from "~/lib/admin-bundles.server";
import { pluralize } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/bundles";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Bundles") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminBundles(request);
}

export default function Bundles({
  loaderData: { bundles, page, pageCount, total },
}: Route.ComponentProps) {
  const [params] = useSearchParams();
  const { hrefFor, pageHref } = useListUrl();
  const q = params.get("q") ?? "";
  const lowOnly = params.get("stock") === "low";
  const filtered = q !== "" || lowOnly;
  const rangeStart = (page - 1) * ADMIN_BUNDLES_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_BUNDLES_PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Bundles"
        action={
          <Button size="lg" nativeButton={false} render={<Link to="/admin/bundles/new" />}>
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.5} data-icon="inline-start" />
            Add bundle
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          value={q}
          label="Search bundles"
          placeholder="Search by bundle name"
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
          <CardTitle className="text-lg">{pluralize(total, "bundle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {bundles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{filtered ? "No bundles match" : "No bundles yet"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader className="max-lg:hidden">
                <TableRow>
                  <TableHead className="text-center">Image</TableHead>
                  <TableHead className="text-center">Bundle</TableHead>
                  <TableHead className="text-center">Collection</TableHead>
                  <TableHead className="text-center">Price</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bundles.map((b) => (
                  <Row key={b.id} bundle={b} />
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

function Thumb({ bundle: b }: { bundle: AdminBundleListItem }) {
  return b.image ? (
    <img
      src={b.image}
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

function Price({ bundle: b }: { bundle: AdminBundleListItem }) {
  return b.salePrice === null ? (
    <span className="font-semibold tabular-nums">{formatEGP(b.price)}</span>
  ) : (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 font-semibold tabular-nums lg:whitespace-nowrap">
      <span className="whitespace-nowrap">{formatEGP(b.salePrice)}</span>
      <span className="text-muted-foreground font-normal whitespace-nowrap line-through">
        {formatEGP(b.price)}
      </span>
    </span>
  );
}

function formatItemVariant(item: AdminBundleItemSummary): string {
  const parts = [item.size, item.color].filter((part) => part !== "standard");
  return parts.length > 0 ? parts.join(" / ") : "Standard";
}

function BundleItemsList({
  bundle: b,
  centered = false,
}: {
  bundle: AdminBundleListItem;
  centered?: boolean;
}) {
  if (b.items.length === 0) {
    return <span className="text-muted-foreground text-sm">No items</span>;
  }

  return (
    <div
      className={
        centered ? "mx-auto flex w-full max-w-72 flex-col gap-2 py-1" : "flex flex-col gap-2"
      }
    >
      {b.items.map((item) => (
        <div
          key={item.id}
          className={`grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-3 ${item.active ? "" : "opacity-60"}`}
        >
          <div
            className={`flex flex-col gap-0.5 text-sm ${centered ? "items-center text-center" : ""}`}
          >
            <span className="font-medium break-words">{item.productName}</span>
            <span className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs capitalize">
              <span>{formatItemVariant(item)}</span>
              {!item.active ? (
                <Badge variant="outline" className="h-4 px-1.5 text-xs normal-case">
                  Inactive
                </Badge>
              ) : null}
            </span>
          </div>
          <div className="flex justify-center">
            <StockBadge stock={item.stock} low={item.lowStock} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({ bundle: b }: { bundle: AdminBundleListItem }) {
  const to = `/admin/bundles/${b.id}`;
  return (
    <TableRow className="relative">
      <TableCell className="w-16 align-top max-lg:px-0 max-lg:pr-3">
        <Thumb bundle={b} />
      </TableCell>
      <TableCell className="whitespace-normal lg:text-center">
        <div className="flex flex-col gap-2 lg:items-center">
          <Link to={to} className="font-semibold break-words after:absolute after:inset-0">
            {b.name}
          </Link>
          <div className="text-muted-foreground flex flex-col gap-2 lg:hidden">
            <span>{b.collectionName}</span>
            <Price bundle={b} />
            <BundleItemsList bundle={b} />
            <span>
              <ActiveBadge active={b.active} />
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground hidden text-center lg:table-cell">
        {b.collectionName}
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <Price bundle={b} />
      </TableCell>
      <TableCell className="hidden min-w-56 whitespace-normal lg:table-cell">
        <BundleItemsList bundle={b} centered />
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <ActiveBadge active={b.active} />
      </TableCell>
    </TableRow>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Bundles" message="Couldn't load bundles" />;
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
