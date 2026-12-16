import { ORDER_STATUSES } from "@ox/backend/contracts";
import { useSearchParams } from "react-router";
import { OrderList } from "~/components/admin/order-list";
import { AdminRouteError } from "~/components/admin/route-error";
import { SearchBar } from "~/components/admin/search-bar";
import { FilterPills } from "~/components/layout/filter-pills";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { getAdminOrders } from "~/lib/admin.server";
import { pluralize } from "~/lib/format";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/orders";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Orders") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminOrders(request);
}

export default function Orders({ loaderData: list }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const { hrefFor, pageHref } = useListUrl();
  const status = params.get("status");
  const q = params.get("q") ?? "";
  const today = params.get("date") === "today";
  const filtered = Boolean(status || q || today);

  const pills = [
    {
      key: "all",
      label: "All",
      to: hrefFor({ status: null, date: null, q: null }),
      active: !status && !today && !q,
    },
    ...ORDER_STATUSES.map((s) => ({
      key: s,
      label: s,
      to: hrefFor({ status: s, q: null }),
      active: status === s,
      capitalize: true,
    })),
    {
      key: "today",
      label: "Today",
      to: hrefFor({ date: today && !q ? null : "today", q: null }),
      active: today,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Orders" />

      <div className="flex flex-col gap-4">
        <SearchBar
          value={q}
          label="Search orders"
          placeholder="Order number, name or phone"
          carry={{ status, date: today ? "today" : null }}
          debounceMs={300}
        />
        <FilterPills items={pills} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{pluralize(list.total, "order")}</CardTitle>
        </CardHeader>
        <CardContent>
          {list.orders.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{filtered ? "No matching orders" : "No orders yet"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <OrderList orders={list.orders} />
          )}
        </CardContent>
        {list.pageCount > 1 ? (
          <CardFooter>
            <Pagination page={list.page} pageCount={list.pageCount} hrefFor={pageHref} />
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Orders" message="Couldn't load the orders" />;
}
