import { StarIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AccountOrderItemReview } from "@ox/backend/contracts";
import { useState } from "react";
import { useFetcher } from "react-router";
import { Stars } from "~/components/product/stars";
import { Button } from "~/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "~/components/ui/field";
import { Textarea } from "~/components/ui/textarea";
import { formatDate, pluralize } from "~/lib/format";
import { useFormResult } from "~/lib/use-form-result";
import { cn } from "~/lib/utils";

export function ReviewForm({
  orderNumber,
  productSlug,
  onClose,
}: {
  orderNumber: string;
  productSlug: string;
  onClose: () => void;
}) {
  const fetcher = useFetcher();
  const { busy, errors } = useFormResult(fetcher);
  const [rating, setRating] = useState(0);
  const id = `review-${productSlug}`;

  return (
    <fetcher.Form method="post" noValidate>
      <input type="hidden" name="intent" value="review" />
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <input type="hidden" name="productSlug" value={productSlug} />

      <FieldGroup>
        <FieldSet data-invalid={Boolean(errors.rating)}>
          <FieldLegend variant="label">Rating</FieldLegend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="has-focus-visible:ring-ring/50 flex size-9 cursor-pointer items-center justify-center rounded-4xl has-focus-visible:ring-[3px]"
              >
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={rating === n}
                  onChange={() => setRating(n)}
                  className="sr-only"
                  aria-label={pluralize(n, "star")}
                />
                <HugeiconsIcon
                  icon={StarIcon}
                  strokeWidth={1.5}
                  className={cn(
                    "size-7 transition-colors",
                    n <= rating ? "fill-star text-star" : "text-border",
                  )}
                />
              </label>
            ))}
          </div>
          <FieldError>{errors.rating}</FieldError>
        </FieldSet>

        <Field data-invalid={Boolean(errors.body)}>
          <FieldLabel htmlFor={`${id}-body`}>Your review</FieldLabel>
          <Textarea
            id={`${id}-body`}
            name="body"
            rows={4}
            maxLength={1000}
            aria-invalid={Boolean(errors.body)}
          />
          <FieldError>{errors.body}</FieldError>
        </Field>

        <FieldError>{errors.form}</FieldError>
        <Field orientation="horizontal">
          <Button type="submit" disabled={busy}>
            Send review
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </Field>
      </FieldGroup>
    </fetcher.Form>
  );
}

export function OrderItemReview({ review }: { review: AccountOrderItemReview }) {
  return (
    <div className="bg-surface flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Stars rating={review.rating} />
        <time dateTime={review.createdAt} className="text-muted-foreground text-sm">
          {formatDate(review.createdAt)}
        </time>
      </div>
      {review.body ? (
        <p className="text-sm break-words whitespace-pre-line">{review.body}</p>
      ) : null}
    </div>
  );
}
