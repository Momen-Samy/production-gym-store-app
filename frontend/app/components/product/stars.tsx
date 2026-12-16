import { StarIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "~/lib/utils";

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <HugeiconsIcon
          icon={StarIcon}
          key={n}
          className={cn(
            "size-4",
            n <= Math.round(rating) ? "fill-star text-star" : "text-line",
            className,
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}
