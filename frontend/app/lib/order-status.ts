import { ORDER_STATUSES, type OrderStatus } from "@ox/backend/contracts";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  returned: "Returned",
  canceled: "Canceled",
};

export const CUSTOMER_FLOW: OrderStatus[] = ORDER_STATUSES.filter(
  (status) => status !== "canceled" && status !== "returned",
);

export const customerStatus = (status: OrderStatus): OrderStatus => status;

export const isTerminalStatus = (status: OrderStatus) =>
  status === "canceled" || status === "returned";
