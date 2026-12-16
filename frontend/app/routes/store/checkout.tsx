import { placeOrderBody } from "@ox/backend/contracts";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { data, Link, redirect, useFetcher } from "react-router";
import { OrderSummary, SummarySkeleton } from "~/components/checkout/order-summary";
import { NEW_ADDRESS, SavedAddresses } from "~/components/checkout/saved-addresses";
import { Turnstile } from "~/components/checkout/turnstile";
import { BackLink } from "~/components/layout/back-link";
import { Container } from "~/components/layout/container";
import { SectionTitle } from "~/components/layout/section-title";
import { StoreRouteError } from "~/components/store/route-error";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select";
import { Skeleton } from "~/components/ui/skeleton";
import { type QuoteResult, quoteOf, useCart } from "~/lib/cart";
import { getCheckoutData, placeOrder } from "~/lib/checkout.server";
import { fieldErrors, formText } from "~/lib/form";
import { formatEGP } from "~/lib/money";
import { getSession } from "~/lib/session.server";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/checkout";

export function meta() {
  return [{ title: storeTitle("Checkout") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request);
  if (session?.user.role === "admin") throw redirect("/admin");
  return getCheckoutData(request);
}

type PlaceErrors = {
  errors: Partial<Record<string, string>>;
};

export async function action({ request }: Route.ActionArgs) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = placeOrderBody.safeParse(body);
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error.issues, { nested: false });
    return data({ errors } satisfies PlaceErrors, { status: 400 });
  }
  const outcome = await placeOrder(request, parsed.data);
  if (!outcome.ok) return data({ errors: outcome.errors } satisfies PlaceErrors, { status: 400 });
  const headers = new Headers();
  for (const cookie of outcome.setCookies) {
    headers.append("Set-Cookie", cookie);
  }
  return redirect(`/order/${outcome.result.order.token}?placed=1`, { headers });
}

function useHydrated() {
  return useSyncExternalStore<boolean>(
    () => () => {},
    () => true,
    () => false,
  );
}

export default function Checkout({ loaderData }: Route.ComponentProps) {
  const { governorates, saved, turnstileSiteKey } = loaderData;
  const hydrated = useHydrated();
  const { items } = useCart();

  if (hydrated && items.length === 0) {
    return (
      <Container className="py-16 md:py-24">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <SectionTitle as="h1">Your cart is empty</SectionTitle>
            </EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button render={<Link to="/products" />} nativeButton={false}>
              Shop products
            </Button>
          </EmptyContent>
        </Empty>
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8 md:py-12">
      <div className="flex flex-col gap-2">
        <BackLink to="/products">Continue shopping</BackLink>
        <SectionTitle as="h1">Checkout</SectionTitle>
      </div>
      <div>
        {hydrated ? (
          <CheckoutForm
            governorates={governorates}
            saved={saved}
            turnstileSiteKey={turnstileSiteKey}
          />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
            <Skeleton className="h-96 lg:col-start-1 lg:row-start-1" />
            <Card className="lg:col-start-2 lg:row-start-1">
              <CardContent>
                <SummarySkeleton />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </Container>
  );
}

type PlaceInput = {
  customerName: string;
  phone: string;
  address: string;
};

function CheckoutForm({
  governorates,
  saved,
  turnstileSiteKey,
}: {
  governorates: Route.ComponentProps["loaderData"]["governorates"];
  saved: Route.ComponentProps["loaderData"]["saved"];
  turnstileSiteKey: Route.ComponentProps["loaderData"]["turnstileSiteKey"];
}) {
  const { items } = useCart();
  const quoteFetcher = useFetcher<QuoteResult>();
  const placeFetcher = useFetcher<PlaceErrors>();
  const addresses = saved?.addresses ?? [];
  const canSave = saved !== null && addresses.length < saved.limit;
  const [choice, setChoice] = useState(() => {
    const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
    return preferred ? String(preferred.id) : NEW_ADDRESS;
  });
  const picked = addresses.find((a) => String(a.id) === choice);
  const [newGovernorateId, setNewGovernorateId] = useState("");
  const governorateId = picked ? String(picked.governorateId) : newGovernorateId;
  const [saveAddress, setSaveAddress] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [seenPlace, setSeenPlace] = useState(placeFetcher.data);
  const [widgetKey, setWidgetKey] = useState(0);
  const itemsKey = JSON.stringify(items);

  if (seenPlace !== placeFetcher.data) {
    setSeenPlace(placeFetcher.data);
    setTurnstileToken("");
    setWidgetKey((key) => key + 1);
  }

  const quoteSubmit = quoteFetcher.submit;
  const requestQuote = useCallback(
    () =>
      quoteSubmit(
        {
          items: JSON.parse(itemsKey),
          ...(governorateId && { governorateId }),
        },
        { method: "post", action: "/cart/quote", encType: "application/json" },
      ),
    [quoteSubmit, itemsKey, governorateId],
  );

  useEffect(() => {
    void requestQuote();
  }, [requestQuote]);

  const quote = quoteOf(quoteFetcher.data);
  const quoteFailed = quoteFetcher.data !== undefined && "error" in quoteFetcher.data;
  const quoting = quoteFetcher.state !== "idle";
  const submitting = placeFetcher.state !== "idle";
  const hasProblem = quote?.lines.some((line) => line.problem) ?? false;
  const placeErrors = placeFetcher.data?.errors ?? {};
  const undeliverable =
    picked !== undefined && !governorates.some((g) => g.id === picked.governorateId);
  const pickedError = undeliverable
    ? `We don't deliver to ${picked.governorateName} right now. Choose another address.`
    : undefined;
  const errors: Partial<Record<string, string>> = placeErrors;

  const placeSubmit = placeFetcher.submit;
  const place = useCallback(
    (input: PlaceInput) => {
      void placeSubmit(
        {
          intent: "place",
          items,
          ...(picked && { addressId: picked.id }),
          ...input,
          ...(governorateId && { governorateId }),
          ...(!picked && canSave && saveAddress && { saveAddress: true }),
          ...(turnstileToken && { turnstileToken }),
        },
        { method: "post", encType: "application/json" },
      );
    },
    [placeSubmit, items, governorateId, picked, canSave, saveAddress, turnstileToken],
  );

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (undeliverable) return;
    const text = formText(new FormData(event.currentTarget));
    const input: PlaceInput = picked
      ? {
          customerName: picked.fullName,
          phone: picked.phone,
          address: picked.address,
        }
      : {
          customerName: text("customerName"),
          phone: text("phone"),
          address: text("address"),
        };
    place(input);
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
      <div className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
        <OrderSummary
          quote={quote}
          failed={quoteFailed}
          busy={quoting}
          onRetry={() => void requestQuote()}
        />
      </div>

      <form onSubmit={onSubmit} noValidate className="lg:col-start-1 lg:row-start-1">
        <FieldGroup>
          {addresses.length > 0 ? (
            <SavedAddresses
              addresses={addresses}
              value={choice}
              onChange={setChoice}
              error={pickedError ?? errors.governorateId}
            />
          ) : null}
          {picked ? (
            <FieldError>{errors.customerName ?? errors.phone ?? errors.address}</FieldError>
          ) : (
            <>
              <Field data-invalid={Boolean(errors.customerName)}>
                <FieldLabel htmlFor="customerName">Full name</FieldLabel>
                <Input
                  id="customerName"
                  name="customerName"
                  aria-invalid={Boolean(errors.customerName)}
                  autoComplete="name"
                />
                <FieldError>{errors.customerName}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.phone)}>
                <FieldLabel htmlFor="phone">Mobile</FieldLabel>
                <Input
                  id="phone"
                  name="phone"
                  aria-invalid={Boolean(errors.phone)}
                  type="tel"
                  autoComplete="tel"
                />
                <FieldError>{errors.phone}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.governorateId)}>
                <FieldLabel htmlFor="governorateId">Governorate</FieldLabel>
                <NativeSelect
                  id="governorateId"
                  name="governorateId"
                  value={governorateId}
                  onChange={(e) => setNewGovernorateId(e.target.value)}
                  aria-invalid={Boolean(errors.governorateId)}
                  className="w-full"
                >
                  <NativeSelectOption value="">
                    {governorates.length === 0
                      ? "No delivery areas available"
                      : "Select governorate"}
                  </NativeSelectOption>
                  {governorates.map((g) => (
                    <NativeSelectOption key={g.id} value={g.id}>
                      {g.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError>{errors.governorateId}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.address)}>
                <FieldLabel htmlFor="address">Address</FieldLabel>
                <Input
                  id="address"
                  name="address"
                  aria-invalid={Boolean(errors.address)}
                  autoComplete="street-address"
                />
                <FieldError>{errors.address}</FieldError>
              </Field>
              {canSave ? (
                <Field orientation="horizontal">
                  <Checkbox
                    id="saveAddress"
                    checked={saveAddress}
                    onCheckedChange={(checked) => setSaveAddress(checked)}
                  />
                  <FieldLabel htmlFor="saveAddress">Save this address</FieldLabel>
                </Field>
              ) : null}
            </>
          )}
          <FieldError>{errors.items}</FieldError>
          {turnstileSiteKey ? (
            <Field data-invalid={Boolean(errors.turnstileToken)}>
              <Turnstile key={widgetKey} siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
              <FieldError>{errors.turnstileToken}</FieldError>
            </Field>
          ) : null}
          <div className="flex flex-col gap-3">
            {quote ? (
              <p className="flex items-baseline justify-between gap-4 text-lg font-semibold tabular-nums lg:hidden">
                <span>Total to pay on delivery</span>
                <span className="shrink-0 whitespace-nowrap">{formatEGP(quote.total)}</span>
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              disabled={submitting || quoting || hasProblem || undeliverable}
            >
              Place order
            </Button>
          </div>
        </FieldGroup>
      </form>
    </div>
  );
}

export function ErrorBoundary() {
  return (
    <StoreRouteError
      message="Couldn't load checkout"
      action={{ to: "/", label: "Back to the store" }}
    />
  );
}
