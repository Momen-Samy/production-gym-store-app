import { StarIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ProductListItem } from "@ox/backend/contracts";
import { Link } from "react-router";
import { Badge } from "~/components/ui/badge";
import { formatEGP } from "~/lib/money";
import { cn } from "~/lib/utils";

export function ProductCard({
  product,
  wide = false,
}: {
  product: ProductListItem;
  wide?: boolean;
}) {
  const onSale = product.salePrice !== null;
  const price = product.salePrice ?? product.price;

  return (
    <Link
      to={`/products/${product.slug}`}
      className={cn(
        "group ring-ring/50 flex flex-col overflow-hidden rounded-xl bg-white outline-none focus-visible:ring-3",
        wide
          ? "h-[370px] min-w-0"
          : "h-[375px] max-h-[375px] min-h-[375px] w-[260px] max-w-[260px] min-w-[260px]",
      )}
    >
      <div
        className={cn(
          "bg-surface relative overflow-hidden",
          wide ? "min-h-0 flex-1" : "h-[260px] w-[260px] shrink-0",
        )}
      >
        <img
          src={product.image}
          alt={product.name}
          width={900}
          height={900}
          loading="lazy"
          className={cn(
            "size-full object-cover transition-transform group-hover:scale-[1.04]",
            !product.inStock && "opacity-50 grayscale",
          )}
        />
        <div className="absolute top-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] flex-col items-start gap-1.5 sm:top-4 sm:left-4">
          {!product.inStock ? (
            <Badge variant="secondary" className="max-w-full truncate rounded-full">
              Sold out
            </Badge>
          ) : (
            <>
              {product.limitedEdition ? (
                <Badge className="max-w-full truncate rounded-full bg-[#111111] text-white">
                  Limited edition
                </Badge>
              ) : null}
              {onSale && (
                <Badge className="max-w-full truncate rounded-full">
                  Save {formatEGP(product.price - price)}
                </Badge>
              )}
            </>
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col gap-2 p-3 sm:p-4",
          wide ? "shrink-0" : "min-h-0 flex-1 justify-between",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            title={product.name}
            className="line-clamp-2 min-w-0 text-base leading-snug font-semibold break-words text-[#202020] sm:text-lg"
          >
            {product.name}
          </h3>
          {product.rating !== null && (
            <p className="flex shrink-0 items-center gap-1 text-sm text-[#575757] tabular-nums">
              <span>{product.rating.toFixed(1)}</span>
              <HugeiconsIcon icon={StarIcon} className="fill-star text-star size-4" aria-hidden />
              <span className="sr-only">rating</span>
            </p>
          )}
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className={cn("text-base font-bold", onSale ? "text-[#8F0302]" : "text-[#202020]")}>
            {formatEGP(price)}
          </span>
          {onSale && (
            <s className="text-sm text-[#383838]">
              <span className="sr-only">Was </span>
              {formatEGP(product.price)}
            </s>
          )}
        </p>
      </div>
    </Link>
  );
}
