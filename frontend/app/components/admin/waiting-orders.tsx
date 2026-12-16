import type { WaitingOrder } from "@ox/backend/contracts";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { OrderList } from "./order-list";

export function WaitingOrders({ orders, total }: { orders: WaitingOrder[]; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Waiting for a call</CardTitle>
        {total > 0 ? (
          <CardAction>
            <Button
              variant="link"
              nativeButton={false}
              render={<Link to="/admin/orders?status=pending" />}
            >
              View all
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No orders waiting</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <OrderList orders={orders} variant="waiting" />
        )}
      </CardContent>
    </Card>
  );
}
