import type { AdminOrderListItem } from "@ox/backend/contracts";
import { Link } from "react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { pluralize, timeAgo } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { ContactButtons } from "./contact-buttons";
import { StatusBadge } from "./status-badge";

type OrderVariant = "list" | "waiting";

export function OrderList({
  orders,
  variant = "list",
}: {
  orders: AdminOrderListItem[];
  variant?: OrderVariant;
}) {
  const list = variant === "list";
  return (
    <Table>
      <TableHeader className="max-lg:hidden">
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Customer</TableHead>
          {list ? <TableHead>Status</TableHead> : null}
          <TableHead className="text-right">Total</TableHead>
          {list ? null : <TableHead>Waiting</TableHead>}
          <TableHead>
            <span className="sr-only">Contact</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <OrderRow key={order.number} order={order} list={list} />
        ))}
      </TableBody>
    </Table>
  );
}

function OrderRow({ order: o, list }: { order: AdminOrderListItem; list: boolean }) {
  const age = timeAgo(o.createdAt);
  const href = `/admin/orders/${o.number}`;
  const items = pluralize(o.itemCount, "item");

  return (
    <TableRow className="relative">
      <TableCell className="whitespace-normal">
        <div className="flex flex-col gap-2 lg:gap-0">
          <div className="flex items-center justify-between gap-4">
            <Link to={href} className="font-semibold after:absolute after:inset-0">
              {o.number}
            </Link>
            <span className="lg:hidden">
              {list ? (
                <StatusBadge status={o.status} />
              ) : (
                <span suppressHydrationWarning className="text-muted-foreground">
                  {age}
                </span>
              )}
            </span>
          </div>
          {list ? (
            <span suppressHydrationWarning className="text-muted-foreground max-lg:hidden">
              {age}
            </span>
          ) : null}
          <div className="flex flex-col lg:hidden">
            <span>{o.customerName}</span>
            <span className="text-muted-foreground">
              {o.governorate} · {items}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
            <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
              {formatEGP(o.total)}
            </span>
            <ContactButtons
              phone={o.phone}
              customerName={o.customerName}
              orderNumber={o.number}
              size="sm"
              className="relative z-10"
            />
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden whitespace-normal lg:table-cell">
        <div className="flex flex-col">
          <span>{o.customerName}</span>
          <span className="text-muted-foreground">
            {o.governorate} · {items}
          </span>
        </div>
      </TableCell>
      {list ? (
        <TableCell className="hidden lg:table-cell">
          <StatusBadge status={o.status} />
        </TableCell>
      ) : null}
      <TableCell className="hidden text-right font-semibold tabular-nums lg:table-cell">
        {formatEGP(o.total)}
      </TableCell>
      {list ? null : (
        <TableCell suppressHydrationWarning className="text-muted-foreground hidden lg:table-cell">
          {age}
        </TableCell>
      )}
      <TableCell className="hidden lg:table-cell">
        <ContactButtons
          phone={o.phone}
          customerName={o.customerName}
          orderNumber={o.number}
          className="relative z-10 justify-end"
        />
      </TableCell>
    </TableRow>
  );
}
