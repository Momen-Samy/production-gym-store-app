import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CartQuoteLine } from "@ox/backend/contracts";
import { QuantityStepper } from "~/components/cart/quantity-stepper";
import { Button } from "~/components/ui/button";
import { useCart } from "~/lib/cart";

export function LineControls({ line }: { line: CartQuoteLine }) {
  const { setQuantity, remove } = useCart();
  return (
    <div className="flex w-full items-center justify-between">
      {line.problem === "unavailable" ? (
        <span aria-hidden />
      ) : (
        <QuantityStepper
          value={line.quantity}
          max={line.stock}
          onChange={(value) => setQuantity(line.variantId, value)}
        />
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${line.productName}`}
        onClick={() => remove(line.variantId)}
      >
        <HugeiconsIcon icon={Delete02Icon} />
      </Button>
    </div>
  );
}
