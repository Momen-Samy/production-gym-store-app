import type { CartQuote, CartQuoteLine } from "@ox/backend/contracts";
import { LineControls } from "~/components/cart/line-controls";
import { RetryAlert } from "~/components/layout/retry-alert";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Collapsible, CollapsibleTrigger } from "~/components/ui/collapsible";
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
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import { lineProblemText, QUOTE_ERROR, useQuoteLines } from "~/lib/cart";
import { formatEGP } from "~/lib/money";
import { SummaryTotals } from "./summary-parts";

export function OrderSummary({
  quote,
  failed,
  busy,
  onRetry,
}: {
  quote: CartQuote | null;
  failed: boolean;
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <Card role="region" aria-label="Order summary">
      <CardHeader className="hidden lg:grid">
        <CardTitle>Order summary</CardTitle>
      </CardHeader>
      <CardContent>
        <Collapsible className="group/summary">
          <CollapsibleTrigger className="flex w-full items-center justify-between gap-4 font-semibold lg:hidden">
            <span>Order summary{quote ? ` · ${formatEGP(quote.total)}` : null}</span>
          </CollapsibleTrigger>
          <div className="hidden flex-col gap-6 pt-6 group-data-open/summary:flex lg:flex lg:pt-0">
            {failed ? (
              <RetryAlert message={QUOTE_ERROR} onRetry={onRetry} busy={busy} />
            ) : (
              <SummaryBody quote={quote} />
            )}
          </div>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

function SummaryBody({ quote }: { quote: CartQuote | null }) {
  const lines = useQuoteLines(quote);
  if (!quote) return <SummarySkeleton />;

  return (
    <>
      <ItemGroup className="max-h-[28rem] gap-0 overflow-y-auto">
        {lines.map((line, i) => (
          <div key={line.variantId}>
            {i > 0 ? <ItemSeparator className="my-6" /> : null}
            <EditableLine line={line} />
          </div>
        ))}
      </ItemGroup>
      <Separator />
      <SummaryTotals
        subtotal={quote.subtotal}
        discount={quote.discount}
        shipping={quote.shipping}
        total={quote.total}
      />
    </>
  );
}

function EditableLine({ line }: { line: CartQuoteLine }) {
  const problem = lineProblemText(line);

  return (
    <Item className="p-0">
      {line.image ? (
        <ItemMedia variant="image" className="size-16">
          <img src={line.image} alt="" width={64} height={64} />
        </ItemMedia>
      ) : null}
      <ItemContent>
        <ItemTitle className="break-words">{line.productName}</ItemTitle>
        {line.variantLabel ? <ItemDescription>{line.variantLabel}</ItemDescription> : null}
        {problem && <p className="text-destructive">{problem}</p>}
      </ItemContent>
      {line.problem === "unavailable" ? null : (
        <p className="shrink-0 tabular-nums">{formatEGP(line.lineTotal)}</p>
      )}
      <ItemFooter>
        <LineControls line={line} />
      </ItemFooter>
    </Item>
  );
}

export function SummarySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
