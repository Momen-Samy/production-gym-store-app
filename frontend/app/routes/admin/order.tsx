import { adminOrderStatusBody, type OrderStatus, SUBLIST_PAGE_SIZE } from "@ox/backend/contracts";
import { data, Link, useFetcher, useSearchParams } from "react-router";
import { ContactButtons } from "~/components/admin/contact-buttons";
import { AdminRouteError } from "~/components/admin/route-error";
import { StatusBadge } from "~/components/admin/status-badge";
import { BackLink } from "~/components/layout/back-link";
import { Detail } from "~/components/layout/detail";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { FieldError } from "~/components/ui/field";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "~/components/ui/item";
import { Separator } from "~/components/ui/separator";
import { getAdminOrder, setAdminOrderStatus } from "~/lib/admin.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { formatDateTime } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import { useFormResult } from "~/lib/use-form-result";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/order";

export function meta({ params }: Route.MetaArgs) {
  return [{ title: adminTitle(params.number) }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  return getAdminOrder(request, params.number);
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent === "status") {
    const body = adminOrderStatusBody.safeParse({ to: form.get("to") });
    if (!body.success) return data({ error: "Pick a valid status." }, { status: 400 });
    const result = await apiOrFieldErrors(
      () => setAdminOrderStatus(request, params.number, body.data),
      {
        INVALID_STATUS_TRANSITION: "This order can't move to that status.",
        INSUFFICIENT_STOCK: "Not enough stock to deliver this order. Update the stock first.",
      },
    );
    if (!result.ok) return result.response;
    return { ok: true as const };
  }
  return data({ error: "Unknown action." }, { status: 400 });
}

const actionLabel: Record<OrderStatus, string> = {
  pending: "Mark pending",
  confirmed: "Confirm order",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  returned: "Mark returned",
  canceled: "Cancel order",
};

const confirmCopy: Partial<Record<OrderStatus, { prompt: string; confirm: string }>> = {
  canceled: { prompt: "Cancel this order?", confirm: "Yes, cancel" },
  delivered: {
    prompt: "Mark as delivered? This takes the items out of stock.",
    confirm: "Yes, delivered",
  },
  returned: { prompt: "Mark as returned? The items go back into stock.", confirm: "Yes, returned" },
};

export default function AdminOrder({ loaderData: order }: Route.ComponentProps) {
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/admin/orders">Orders</BackLink>
      <PageHeader title={order.number} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <ItemsPanel order={order} />
          <HistoryPanel order={order} />
        </div>

        <div className="flex flex-col gap-6 lg:col-start-2 lg:row-start-1">
          <StatusPanel key={`${order.number}-${order.status}`} order={order} />
          <CustomerPanel order={order} />
        </div>
      </div>
    </div>
  );
}

type Order = Route.ComponentProps["loaderData"];

function useSublist<T>(all: T[], key: "itemsPage" | "historyPage") {
  const { hrefFor } = useListUrl();
  const [params] = useSearchParams();
  const pageCount = Math.max(1, Math.ceil(all.length / SUBLIST_PAGE_SIZE));
  const page = Math.min(Math.max(Number(params.get(key)) || 1, 1), pageCount);
  const pageHref = (n: number) => hrefFor({ [key]: n > 1 ? String(n) : null });
  const start = (page - 1) * SUBLIST_PAGE_SIZE;
  return { rows: all.slice(start, start + SUBLIST_PAGE_SIZE), page, pageCount, hrefFor: pageHref };
}

function StatusPanel({ order }: { order: Order }) {
  const fetcher = useFetcher<typeof action>();
  const { busy, error } = useFormResult(fetcher);

  const submit = (to: OrderStatus) => {
    void fetcher.submit({ intent: "status", to }, { method: "post" });
  };

  return (
    <Card role="region" aria-label="Status">
      <CardHeader>
        <CardTitle className="text-lg">Status</CardTitle>
        <CardAction>
          <StatusBadge status={order.status} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {order.nextStatuses.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {order.nextStatuses.map((to) => {
              const copy = confirmCopy[to];
              if (!copy)
                return (
                  <Button key={to} disabled={busy} onClick={() => submit(to)}>
                    {actionLabel[to]}
                  </Button>
                );
              return (
                <AlertDialog key={to}>
                  <AlertDialogTrigger
                    render={
                      <Button
                        variant={to === "delivered" ? "default" : "destructive"}
                        disabled={busy}
                      />
                    }
                  >
                    {actionLabel[to]}
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{copy.prompt}</AlertDialogTitle>
                      <AlertDialogDescription>{order.number}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Back</AlertDialogCancel>
                      <AlertDialogAction
                        variant={to === "delivered" ? "default" : "destructive"}
                        onClick={() => submit(to)}
                      >
                        {copy.confirm}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              );
            })}
          </div>
        )}
        <FieldError>{error}</FieldError>
      </CardContent>
    </Card>
  );
}

function CustomerPanel({ order }: { order: Order }) {
  return (
    <Card role="region" aria-label="Customer">
      <CardHeader>
        <CardTitle className="text-lg">Customer</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ContactButtons
          phone={order.phone}
          customerName={order.customerName}
          orderNumber={order.number}
        />
        <ItemGroup className="gap-0 has-data-[size=sm]:gap-0">
          <Detail label="Name">{order.customerName}</Detail>
          <Detail label="Phone">
            <span className="tabular-nums">{order.phone}</span>
          </Detail>
          {order.email ? <Detail label="Email">{order.email}</Detail> : null}
          <Detail label="Address">
            {order.addressLine}
            {order.apartment ? `, ${order.apartment}` : null}
            <br />
            {order.governorate}
          </Detail>
          {order.customerNotes ? (
            <Detail label="Customer note">{order.customerNotes}</Detail>
          ) : null}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}

function ItemsPanel({ order }: { order: Order }) {
  const totals: [label: string, value: string, strong?: boolean][] = [
    ["Subtotal", formatEGP(order.subtotal)],
    ...(order.discount > 0
      ? [
          [
            `Discount${order.promoCode ? ` (${order.promoCode})` : ""}`,
            `- ${formatEGP(order.discount)}`,
          ] as [string, string],
        ]
      : []),
    ["Shipping", order.shippingFee === 0 ? "Free" : formatEGP(order.shippingFee)],
    ["Total", formatEGP(order.total), true],
  ];
  const list = useSublist(order.items, "itemsPage");
  return (
    <Card role="region" aria-label="Items">
      <CardHeader>
        <CardTitle className="text-lg">Items ({order.items.length})</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ItemGroup className="gap-0 has-data-[size=sm]:gap-0">
          {list.rows.map((item, i) => {
            const adminHref =
              item.kind === "bundle"
                ? `/admin/bundles/${item.targetId}`
                : `/admin/products/${item.targetId}`;
            return (
              <div key={item.id}>
                {i > 0 ? <ItemSeparator className="my-6" /> : null}
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-4">
                    <Link
                      to={adminHref}
                      className="bg-surface size-20 shrink-0 overflow-hidden rounded-xl border"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        width={80}
                        height={80}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <Link
                            to={adminHref}
                            className="font-semibold break-words underline-offset-4 hover:underline"
                          >
                            {item.name}
                          </Link>
                          <Badge variant="outline" className="capitalize">
                            {item.kind}
                          </Badge>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {formatEGP(item.lineTotal)}
                        </span>
                      </div>
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        {item.size !== null ? (
                          <span>
                            Size: <span className="text-foreground capitalize">{item.size}</span>
                          </span>
                        ) : null}
                        {item.color ? (
                          <span>
                            Color: <span className="text-foreground capitalize">{item.color}</span>
                          </span>
                        ) : null}
                        <span className="tabular-nums">
                          Unit price:{" "}
                          <span className="text-foreground">{formatEGP(item.unitPrice)}</span>
                        </span>
                        <span className="tabular-nums">
                          Qty: <span className="text-foreground">{item.quantity}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  {item.bundleParts.length > 0 ? (
                    <div className="bg-surface ml-0 flex flex-col gap-2 rounded-xl border p-3 sm:ml-24">
                      <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                        Included products
                      </p>
                      <ul className="flex flex-col gap-2">
                        {item.bundleParts.map((part) => (
                          <li
                            key={`${item.id}-${part.productId}`}
                            className="flex items-center gap-3"
                          >
                            <Link
                              to={`/admin/products/${part.productId}`}
                              className="bg-background size-12 shrink-0 overflow-hidden rounded-lg border"
                            >
                              <img
                                src={part.image}
                                alt={part.name}
                                width={48}
                                height={48}
                                loading="lazy"
                                className="size-full object-cover"
                              />
                            </Link>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <Link
                                to={`/admin/products/${part.productId}`}
                                className="truncate text-sm font-medium underline-offset-4 hover:underline"
                              >
                                {part.name}
                              </Link>
                              <p className="text-muted-foreground flex flex-wrap gap-x-2 text-xs capitalize">
                                {part.size !== null ? <span>Size: {part.size}</span> : null}
                                {part.color ? <span>Color: {part.color}</span> : null}
                                {part.size === null && !part.color ? <span>Standard</span> : null}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </ItemGroup>
        <Pagination
          label="Item pages"
          page={list.page}
          pageCount={list.pageCount}
          hrefFor={list.hrefFor}
          preventScrollReset
        />
        <Separator />
        <dl className="flex flex-col gap-2">
          {totals.map(([label, value, strong]) => (
            <div
              key={label}
              className={cn("flex justify-between gap-4", strong && "font-semibold")}
            >
              <dt className={cn("min-w-0 break-words", !strong && "text-muted-foreground")}>
                {label}
              </dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function HistoryPanel({ order }: { order: Order }) {
  const list = useSublist(order.history, "historyPage");
  return (
    <Card role="region" aria-label="History">
      <CardHeader>
        <CardTitle className="text-lg">History</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ItemGroup className="gap-0 has-data-[size=sm]:gap-0">
          {list.rows.map((h, i) => (
            <div key={`${h.status}-${h.at}`}>
              {i > 0 ? <ItemSeparator className="my-6" /> : null}
              <Item size="sm" className="p-0">
                <ItemContent>
                  <ItemTitle>
                    <StatusBadge status={h.status} />
                  </ItemTitle>
                  <ItemDescription>
                    {formatDateTime(h.at)} · {h.by}
                  </ItemDescription>
                  {h.note ? <p className="break-words">{h.note}</p> : null}
                </ItemContent>
              </Item>
            </div>
          ))}
        </ItemGroup>
        <Pagination
          label="History pages"
          page={list.page}
          pageCount={list.pageCount}
          hrefFor={list.hrefFor}
          preventScrollReset
        />
      </CardContent>
    </Card>
  );
}

export function ErrorBoundary() {
  return (
    <AdminRouteError
      title="Order"
      message="Couldn't load the order"
      notFound={{ message: "Order not found", to: "/admin/orders", label: "Back to orders" }}
    />
  );
}
