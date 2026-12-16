import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "~/components/ui/item";
import { Separator } from "~/components/ui/separator";
import { formatEGP } from "~/lib/money";
import { cn } from "~/lib/utils";

export function SummaryLine({
  image,
  name,
  variant,
  quantity,
  lineTotal,
}: {
  image: string;
  name: string;
  variant: string | null;
  quantity: number;
  lineTotal: number;
}) {
  return (
    <Item size="sm" className="p-0" render={<li />}>
      <ItemMedia variant="image" className="size-16">
        <img src={image} alt="" width={64} height={64} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="break-words">{name}</ItemTitle>
        <ItemDescription>
          {variant ? `${variant} · ` : ""}Qty {quantity}
        </ItemDescription>
      </ItemContent>
      <p className="shrink-0 tabular-nums">{formatEGP(lineTotal)}</p>
    </Item>
  );
}

function shippingLabel(shipping: number | null) {
  if (shipping === null) return "Select governorate";
  if (shipping === 0) return "Free";
  return formatEGP(shipping);
}

export function SummaryTotals({
  subtotal,
  discount,
  shipping,
  total,
  totalLabel = "Total to pay on delivery",
}: {
  totalLabel?: string;
  subtotal: number;
  discount: number;
  shipping: number | null;
  total: number;
}) {
  return (
    <dl className="flex flex-col gap-3 tabular-nums">
      <Row label="Subtotal" value={formatEGP(subtotal)} />
      {discount > 0 && <Row label="Discount" value={`- ${formatEGP(discount)}`} />}
      <Row label="Shipping" value={shippingLabel(shipping)} muted={shipping === null} />
      <Separator />
      <div className="flex items-baseline justify-between gap-4 text-lg font-semibold">
        <dt>{totalLabel}</dt>
        <dd className="shrink-0 whitespace-nowrap">{formatEGP(total)}</dd>
      </div>
    </dl>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd className={cn("shrink-0 whitespace-nowrap", muted && "text-muted-foreground")}>
        {value}
      </dd>
    </div>
  );
}
