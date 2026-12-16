import { useEffect } from "react";
import { data, Link, useFetcher, useSearchParams } from "react-router";
import { Container } from "~/components/layout/container";
import { Detail } from "~/components/layout/detail";
import { HelpLine } from "~/components/layout/help-line";
import { SectionTitle } from "~/components/layout/section-title";
import { OrderItems } from "~/components/order/order-items";
import { StoreRouteError } from "~/components/store/route-error";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { ItemGroup } from "~/components/ui/item";
import { claimOrder, getOrderClaim } from "~/lib/account.server";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { useCart } from "~/lib/cart";
import { getOrder } from "~/lib/checkout.server";
import { joinAddress } from "~/lib/format";
import { customerStatus, ORDER_STATUS_LABEL } from "~/lib/order-status";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/order";

export function meta() {
  return [{ title: storeTitle("Order placed") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const order = await getOrder(request, params.token);
  if (!order) throw data(null, { status: 404 });
  return { order, ...(await getOrderClaim(request, params.token)) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  if (form.get("intent") !== "claim") throw data(null, { status: 400 });
  await claimOrder(request, params.token);
  return { ok: true as const };
}

export default function Order({ loaderData }: Route.ComponentProps) {
  const { order, signedIn, claimed } = loaderData;
  const [params, setParams] = useSearchParams();
  const { clear } = useCart();
  const justPlaced = params.get("placed") === "1";

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear and setParams are stable.
  useEffect(() => {
    if (!justPlaced) return;
    clear();
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("placed");
        return next;
      },
      { replace: true },
    );
  }, [justPlaced]);

  const status = customerStatus(order.status);

  return (
    <Container className="flex flex-col gap-8 py-8 md:py-12">
      <div className="flex flex-col gap-4">
        <SectionTitle as="h1">{ORDER_STATUS_LABEL[status]}</SectionTitle>
        <div className="flex flex-col gap-1 text-lg">
          <p>
            Order <span className="font-semibold">{order.number}</span>
          </p>
          {status === "pending" ? <p>We'll call you to confirm your order.</p> : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
        <Card role="region" aria-label="Items">
          <CardHeader>
            <CardTitle className="text-lg">Items</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderItems
              scroll
              lines={order.lines}
              totals={{
                subtotal: order.subtotal,
                discount: order.discount,
                shipping: order.shippingFee,
                total: order.total,
              }}
            />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card role="region" aria-label="Delivery">
            <CardHeader>
              <CardTitle className="text-lg">Delivery</CardTitle>
            </CardHeader>
            <CardContent>
              <ItemGroup className="gap-0">
                <Detail label="Status">{ORDER_STATUS_LABEL[status]}</Detail>
                <Detail label="Name">{order.customerName}</Detail>
                <Detail label="Mobile">{order.phone}</Detail>
                <Detail label="Delivery address">
                  {joinAddress(order.address, order.apartment, order.governorateName)}
                </Detail>
                {order.notes ? <Detail label="Order note">{order.notes}</Detail> : null}
              </ItemGroup>
            </CardContent>
          </Card>
          <ClaimOrder signedIn={signedIn} claimed={claimed} orderNumber={order.number} />
          <HelpLine orderNumber={order.number} />
        </div>
      </div>
    </Container>
  );
}

function ClaimOrder({
  signedIn,
  claimed,
  orderNumber,
}: {
  signedIn: boolean;
  claimed: boolean;
  orderNumber: string;
}) {
  const { openAuth } = useAuthDrawer();
  const fetcher = useFetcher();
  const busy = fetcher.state !== "idle";

  if (claimed) {
    return (
      <div className="flex flex-col gap-3">
        <p>This order is in your account.</p>
        <Button
          variant="outline"
          render={<Link to={`/account/orders/${orderNumber}`} />}
          nativeButton={false}
        >
          Manage order
        </Button>
      </div>
    );
  }

  if (signedIn) {
    return (
      <fetcher.Form method="post">
        <input type="hidden" name="intent" value="claim" />
        <Button type="submit" variant="outline" disabled={busy} className="w-full">
          Add this order to my account
        </Button>
      </fetcher.Form>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" variant="outline" onClick={() => openAuth("register")}>
        Create an account to track this order
      </Button>
      <p className="text-center">
        Have an account?{" "}
        <Button
          type="button"
          variant="link"
          onClick={() => openAuth("login")}
          className="h-auto p-0"
        >
          Sign in
        </Button>
      </p>
    </div>
  );
}

export function ErrorBoundary() {
  return (
    <StoreRouteError
      message="Couldn't load this order"
      notFound={{ message: "Order not found" }}
      action={{ to: "/", label: "Back to the store" }}
    />
  );
}
