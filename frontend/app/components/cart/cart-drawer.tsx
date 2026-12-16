import type { CartQuote, CartQuoteLine } from "@ox/backend/contracts";
import { useEffect, useRef } from "react";
import { Link, useFetcher } from "react-router";
import { LineControls } from "~/components/cart/line-controls";
import { RetryAlert } from "~/components/layout/retry-alert";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "~/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "~/components/ui/item";
import { Progress } from "~/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { Skeleton } from "~/components/ui/skeleton";
import {
  lineProblemText,
  QUOTE_ERROR,
  type QuoteResult,
  quoteOf,
  useCart,
  useQuoteLines,
} from "~/lib/cart";
import { formatEGP } from "~/lib/money";
import { usePublicSettings } from "~/lib/public-settings";
import { cn } from "~/lib/utils";

function useDropUnavailableOnClose(
  open: boolean,
  quote: ReturnType<typeof quoteOf>,
  remove: (variantId: string) => void,
) {
  const dropUnavailable = useRef(remove);
  dropUnavailable.current = remove;
  useEffect(() => {
    if (open || !quote) return;
    for (const line of quote.lines) {
      if (line.problem === "unavailable") dropUnavailable.current(line.variantId);
    }
  }, [open, quote]);
}

export function CartDrawer() {
  const { items, count, open, setOpen, remove } = useCart();
  const fetcher = useFetcher<QuoteResult>();
  const quote = quoteOf(fetcher.data);
  const failed = fetcher.data !== undefined && "error" in fetcher.data;
  const busy = fetcher.state !== "idle";
  const itemsKey = JSON.stringify(items);
  const { freeShippingThreshold } = usePublicSettings();
  const hasFreeShipping = quote
    ? quote.freeShippingThreshold !== null
    : freeShippingThreshold !== null;

  const requestQuote = () =>
    fetcher.submit(
      { items },
      { method: "post", action: "/cart/quote", encType: "application/json" },
    );

  // biome-ignore lint/correctness/useExhaustiveDependencies: itemsKey stands for items; fetcher.submit is stable.
  useEffect(() => {
    if (!open || items.length === 0) return;
    void requestQuote();
  }, [open, itemsKey]);

  useDropUnavailableOnClose(open, quote, remove);

  const lines = useQuoteLines(quote);
  const loadingFirst = items.length > 0 && lines.length === 0 && !failed;
  const blocked = loadingFirst || failed || lines.some((line) => line.problem !== null);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:max-w-[375px] data-[side=right]:sm:max-w-[375px]">
        <SheetHeader>
          <SheetTitle className={cn("flex items-baseline gap-2", items.length === 0 && "sr-only")}>
            Cart
            {count > 0 && (
              <span className="text-muted-foreground font-normal tabular-nums">{count}</span>
            )}
          </SheetTitle>
          <SheetDescription className="sr-only">Items in your cart</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <div className="relative inline-flex items-center justify-center">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-8"
                    aria-hidden="true"
                  >
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                    <path d="M3 6h18" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                  <span className="bg-foreground text-background absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums">
                    0
                  </span>
                </div>
              </EmptyMedia>
              <EmptyTitle>Your cart is empty</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button
                nativeButton={false}
                size="lg"
                className="rounded-full px-6"
                render={<Link to="/products" onClick={close} />}
              >
                Continue shopping
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            {hasFreeShipping && !failed ? (
              <div className="px-6" aria-busy={busy}>
                {quote ? <ShippingProgress quote={quote} /> : <ProgressSkeleton />}
              </div>
            ) : null}

            <ItemGroup
              aria-busy={busy}
              className={cn(
                "flex-1 gap-0 overflow-y-auto px-6 pt-6 transition-opacity",
                busy && "opacity-50",
              )}
            >
              {failed ? (
                <RetryAlert message={QUOTE_ERROR} onRetry={() => void requestQuote()} busy={busy} />
              ) : null}
              {loadingFirst
                ? items.map((item) => <Skeleton key={item.variantId} className="h-24 w-full" />)
                : null}
              {failed || loadingFirst
                ? null
                : lines.map((line, i) => (
                    <div key={line.variantId}>
                      {i > 0 ? <ItemSeparator className="my-6" /> : null}
                      <Line line={line} onNavigate={close} />
                    </div>
                  ))}
            </ItemGroup>

            <SheetFooter>
              <p
                aria-busy={busy}
                className={cn(
                  "flex items-center justify-between text-lg font-semibold tabular-nums transition-opacity",
                  busy && "opacity-50",
                )}
              >
                <span>Subtotal</span>
                <span>{quote ? formatEGP(quote.subtotal) : " "}</span>
              </p>
              <CheckoutButton blocked={blocked} onNavigate={close} />
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CheckoutButton({ blocked, onNavigate }: { blocked: boolean; onNavigate: () => void }) {
  if (blocked) {
    return (
      <Button disabled size="lg">
        Checkout
      </Button>
    );
  }
  return (
    <Button nativeButton={false} render={<Link to="/checkout" onClick={onNavigate} />} size="lg">
      Checkout
    </Button>
  );
}

function ShippingProgress({ quote }: { quote: CartQuote }) {
  const { freeShippingThreshold, amountToFreeShipping, subtotal } = quote;
  if (freeShippingThreshold === null || amountToFreeShipping === null) return null;
  const unlocked = amountToFreeShipping === 0;
  const percent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));
  return (
    <div className="flex flex-col gap-3">
      <p>
        {unlocked ? (
          <span className="font-semibold">Free shipping unlocked</span>
        ) : (
          <>
            <span className="font-semibold tabular-nums">{formatEGP(amountToFreeShipping)}</span>{" "}
            away from free shipping
          </>
        )}
      </p>
      <Progress value={percent} aria-label="Progress to free shipping" />
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <p>&nbsp;</p>
      <Skeleton className="h-3 w-full" />
    </div>
  );
}

function Line({ line, onNavigate }: { line: CartQuoteLine; onNavigate: () => void }) {
  const problem = lineProblemText(line);

  return (
    <Item className="p-0">
      {line.image ? (
        <ItemMedia variant="image" className="size-20">
          <img src={line.image} alt="" />
        </ItemMedia>
      ) : null}
      <ItemContent>
        <ItemTitle className="w-full">
          {line.productSlug ? (
            <Link
              to={`/products/${line.productSlug}`}
              onClick={onNavigate}
              className="break-words hover:underline"
            >
              {line.productName}
            </Link>
          ) : (
            <span className="break-words">{line.productName}</span>
          )}
        </ItemTitle>
        {line.variantLabel ? <ItemDescription>{line.variantLabel}</ItemDescription> : null}
        {line.problem === "unavailable" ? null : (
          <p className="tabular-nums">{formatEGP(line.unitPrice)}</p>
        )}
        {problem && <p className="text-destructive">{problem}</p>}
      </ItemContent>
      <ItemFooter>
        <LineControls line={line} />
      </ItemFooter>
    </Item>
  );
}
