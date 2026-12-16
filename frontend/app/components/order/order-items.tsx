import { SummaryLine, SummaryTotals } from "~/components/checkout/summary-parts";
import { Separator } from "~/components/ui/separator";
import { cn } from "~/lib/utils";

export type OrderItemLine = {
  image: string;
  productName: string;
  variantLabel: string | null;
  quantity: number;
  lineTotal: number;
};

export function OrderItems({
  lines,
  totals,
  totalLabel,
  scroll,
}: {
  lines: OrderItemLine[];
  totals: { subtotal: number; discount: number; shipping: number | null; total: number };
  totalLabel?: string;
  scroll?: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      <ul className={cn("flex flex-col", scroll && "max-h-[28rem] overflow-y-auto")}>
        {lines.map((line) => (
          <SummaryLine
            key={`${line.productName}-${line.variantLabel}`}
            image={line.image}
            name={line.productName}
            variant={line.variantLabel}
            quantity={line.quantity}
            lineTotal={line.lineTotal}
          />
        ))}
      </ul>
      <Separator />
      <SummaryTotals {...totals} totalLabel={totalLabel} />
    </div>
  );
}
