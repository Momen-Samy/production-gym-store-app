import {
  CallRinging01Icon,
  PackageRemove01Icon,
  ShoppingBag01Icon,
  StarIcon,
} from "@hugeicons/core-free-icons";
import { LowStock } from "~/components/admin/low-stock";
import { PendingReviews } from "~/components/admin/pending-reviews";
import { AdminRouteError } from "~/components/admin/route-error";
import { StatCard } from "~/components/admin/stat-card";
import { WaitingOrders } from "~/components/admin/waiting-orders";
import { PageHeader } from "~/components/layout/page-header";
import { getDashboard } from "~/lib/admin.server";
import { adminTitle } from "~/lib/store-info";
import type { Route } from "./+types/dashboard";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Dashboard") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getDashboard(request);
}

export default function Dashboard({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
        <StatCard
          to="/admin/orders?date=today"
          label="New orders today"
          value={d.counts.newToday}
          icon={ShoppingBag01Icon}
        />
        <StatCard
          to="/admin/orders?status=pending"
          label="Pending"
          value={d.counts.pending}
          icon={CallRinging01Icon}
        />
        <StatCard
          to="/admin/products?stock=low"
          label="Low-stock variants"
          value={d.counts.lowStock}
          icon={PackageRemove01Icon}
        />
        <StatCard
          to="/admin/reviews"
          label="Reviews to approve"
          value={d.counts.pendingReviews}
          icon={StarIcon}
        />
      </div>

      <WaitingOrders orders={d.waitingOrders} total={d.counts.pending} />

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <LowStock items={d.lowStock} total={d.counts.lowStock} />
        <PendingReviews items={d.pendingReviews} total={d.counts.pendingReviews} />
      </div>
    </div>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Dashboard" message="Couldn't load the dashboard" retry="/admin" />;
}
