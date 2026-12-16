import { ORDER_STATUSES, type OrderStatus } from "@ox/backend/contracts";
import { Link, useSearchParams } from "react-router";
import { EmptyOrdersBanner } from "~/components/account/empty-orders-banner";
import { AccountError } from "~/components/account/error";
import { StatusBadge } from "~/components/admin/status-badge";
import { FilterPills } from "~/components/layout/filter-pills";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { Stars } from "~/components/product/stars";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "~/components/ui/item";
import { getAccountOrders } from "~/lib/account.server";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { formatDate, pluralize } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { storeTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/orders";

export function meta() {
  return [{ title: storeTitle("Orders") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAccountOrders(request);
}

export default function Orders({ loaderData }: Route.ComponentProps) {
  const { orders, total, allTotal, counts, page, pageCount } = loaderData;
  const { userName } = useAuthDrawer();
  const [params] = useSearchParams();
  const { hrefFor, pageHref } = useListUrl();
  const rawStatus = params.get("status");
  const status = (ORDER_STATUSES as readonly string[]).includes(rawStatus ?? "")
    ? (rawStatus as OrderStatus)
    : null;
  const filtered = Boolean(status);

  const pills = [
    {
      key: "all",
      label: "All",
      to: hrefFor({ status: null }),
      active: !status,
      count: allTotal,
    },
    ...ORDER_STATUSES.map((s) => ({
      key: s,
      label: s,
      to: hrefFor({ status: s }),
      active: status === s,
      count: counts[s],
      capitalize: true,
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Orders"
        action={
          allTotal > 0 && (
            <p className="text-muted-foreground tabular-nums">
              {filtered ? `${total} of ${allTotal}` : `${total} total`}
            </p>
          )
        }
      />
      {allTotal === 0 ? (
        <EmptyOrdersBanner userName={userName} />
      ) : (
        <>
          <FilterPills items={pills} />
          {orders.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No matching orders</EmptyTitle>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  render={<Link to="/account/orders" />}
                  nativeButton={false}
                  variant="outline"
                >
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <ItemGroup>
                {orders.map((order) => (
                  <div key={order.number} className="flex flex-col gap-2">
                    <Item
                      variant="outline"
                      render={<Link to={`/account/orders/${order.number}`} />}
                    >
                      <ItemContent>
                        <ItemTitle>{order.number}</ItemTitle>
                        <ItemDescription>
                          {formatDate(order.createdAt)} · {pluralize(order.itemCount, "item")}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions className="flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                        <span className="tabular-nums">{formatEGP(order.total)}</span>
                        <StatusBadge status={order.status} />
                      </ItemActions>
                    </Item>
                    {order.reviews.length > 0 ? (
                      <ul className="bg-surface flex flex-col gap-2 rounded-xl border px-4 py-3">
                        {order.reviews.map((rev) => (
                          <li
                            key={`${order.number}-${rev.itemName}-${rev.createdAt}`}
                            className="flex flex-col gap-1 border-b pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-medium">{rev.itemName}</span>
                              <Stars rating={rev.rating} />
                            </div>
                            {rev.body ? (
                              <p className="text-muted-foreground line-clamp-2 text-sm break-words">
                                “{rev.body}”
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </ItemGroup>
              <Pagination page={page} pageCount={pageCount} hrefFor={pageHref} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export function ErrorBoundary() {
  return <AccountError />;
}
