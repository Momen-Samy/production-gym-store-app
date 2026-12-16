import type { OrderStatus } from "@ox/backend/contracts";
import { Badge } from "~/components/ui/badge";

const tone: Record<OrderStatus | "active" | "inactive", string> = {
  pending: "bg-status-pending/10 text-status-pending",
  confirmed: "bg-status-confirmed/10 text-status-confirmed",
  shipped: "bg-status-shipped/10 text-status-shipped",
  delivered: "bg-status-delivered/10 text-status-delivered",
  returned: "bg-status-refused/10 text-status-refused",
  canceled: "bg-status-cancelled/10 text-status-cancelled",
  active: "bg-status-delivered/10 text-status-delivered",
  inactive: "bg-status-cancelled/10 text-status-cancelled",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge variant="secondary" className={`${tone[status]} capitalize`}>
      {status}
    </Badge>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <Badge variant="secondary" className={tone[active ? "active" : "inactive"]}>
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}
