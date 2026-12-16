import { StarIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ProductDetail, ProductVariant } from "@ox/backend/contracts";
import { useState } from "react";
import { useNavigate } from "react-router";
import { SectionTitle } from "~/components/layout/section-title";
import { Button } from "~/components/ui/button";
import { FieldLegend, FieldSet } from "~/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { bundleLineId } from "~/lib/bundle-line";
import { useCart } from "~/lib/cart";
import { formatEGP } from "~/lib/money";

type Axis = "size" | "color";

const unique = (values: (string | null)[]) => [
  ...new Set(values.filter((v): v is string => v !== null)),
];

type Part = { key: string; name: string | null; variants: ProductVariant[] };

const firstInStock = (variants: ProductVariant[]) => variants.find((v) => v.stock > 0)?.id ?? null;

export function BuyBox({ product }: { product: ProductDetail }) {
  const isBundle = product.bundleParts.length > 0;
  const parts: Part[] = isBundle
    ? product.bundleParts.map((part) => ({
        key: part.productId,
        name: part.name,
        variants: part.variants,
      }))
    : [{ key: product.slug, name: null, variants: product.variants }];

  const [picks, setPicks] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(parts.map((part) => [part.key, firstInStock(part.variants)])),
  );
  const [quantity, setQuantity] = useState(1);

  const picked = parts.map((part) => part.variants.find((v) => v.id === picks[part.key]) ?? null);
  const soldOut = parts.some((part) => firstInStock(part.variants) === null);
  const complete = picked.every((v): v is ProductVariant => v !== null);
  const maxQuantity = complete ? Math.min(...picked.map((v) => v.stock)) : 1;
  let lineId: string | null = null;
  if (complete) {
    lineId = isBundle
      ? bundleLineId(
          product.slug.slice("bundle-".length),
          picked.map((v) => v.id),
        )
      : (picked[0]?.id ?? null);
  }

  const onSale = product.salePrice !== null;
  const price = product.salePrice ?? product.price;

  const pick = (part: Part, variant: ProductVariant) => {
    setPicks((current) => ({ ...current, [part.key]: variant.id }));
    setQuantity((q) => Math.min(q, variant.stock));
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 border-b border-[#939393] pb-8">
        <div className="flex flex-col gap-2">
          <SectionTitle as="h1" className="text-balance wrap-break-word text-[#292929]">
            {product.name}
          </SectionTitle>
          <span className="text-brand text-base font-semibold tracking-widest uppercase">
            UNIQUE
          </span>
        </div>

        <p className="mt-4 text-base leading-relaxed wrap-break-word whitespace-pre-line text-[#665E5E]">
          {product.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
            <span className="text-2xl font-bold text-[#550101] sm:text-[32px]">
              {formatEGP(price)}
            </span>
            {onSale && (
              <s className="text-[18px] text-[#858585]">
                <span className="sr-only">Was </span>
                {formatEGP(product.price)}
              </s>
            )}
          </p>

          {product.rating !== null && (
            <a
              href="#reviews"
              className="flex shrink-0 items-center gap-1.5 text-base font-medium whitespace-nowrap text-[#575757]"
            >
              <span>{product.rating.toFixed(1)}</span>
              <HugeiconsIcon
                icon={StarIcon}
                className="fill-star text-star size-5"
                strokeWidth={1.5}
              />
              <span className="sr-only">({product.reviewCount} reviews)</span>
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {parts.map((part, index) => (
          <VariantOptions
            key={part.key}
            title={part.name}
            variants={part.variants}
            selected={picked[index] ?? null}
            onPick={(variant) => pick(part, variant)}
          />
        ))}

        {!soldOut && (
          <FieldSet>
            <FieldLegend className="text-[#5B5B5B]">Quantity:</FieldLegend>
            <div className="inline-flex h-14 w-fit items-center rounded-full border border-[#727272] px-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex size-10 items-center justify-center text-lg font-medium text-[#5B5B5B] disabled:opacity-40"
              >
                -
              </button>
              <span className="min-w-10 text-center text-base font-semibold text-[#5B5B5B] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= maxQuantity}
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                className="flex size-10 items-center justify-center text-lg font-medium text-[#5B5B5B] disabled:opacity-40"
              >
                +
              </button>
            </div>
          </FieldSet>
        )}
      </div>

      <Actions soldOut={soldOut} lineId={lineId} quantity={quantity} productSlug={product.slug} />
    </div>
  );
}

function Actions({
  soldOut,
  lineId,
  quantity,
  productSlug,
}: {
  soldOut: boolean;
  lineId: string | null;
  quantity: number;
  productSlug: string;
}) {
  const { add, setOpen: setCartOpen } = useCart();
  const navigate = useNavigate();
  const { isAdmin } = useAuthDrawer();
  const productId = productSlug.startsWith("bundle-") ? undefined : productSlug;

  if (isAdmin) return null;

  if (soldOut || !lineId) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button disabled size="lg" className="flex-none sm:flex-1">
          Sold out
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
      <Button
        type="button"
        size="lg"
        className="h-16 flex-none rounded-3xl bg-[#8F0302] text-[#F8FAFC] hover:bg-[#750202] sm:flex-1"
        onClick={() => {
          add(lineId, quantity, productId);
          setCartOpen(true);
        }}
      >
        Add To Cart
      </Button>
      <Button
        type="button"
        size="lg"
        className="h-16 flex-none rounded-3xl bg-[#10213A] text-[#F8FAFC] hover:bg-[#0c192d] sm:flex-1"
        onClick={() => {
          add(lineId, quantity, productId);
          void navigate("/checkout");
        }}
      >
        Buy Now
      </Button>
    </div>
  );
}

function VariantOptions({
  title,
  variants,
  selected,
  onPick,
}: {
  title: string | null;
  variants: ProductVariant[];
  selected: ProductVariant | null;
  onPick: (variant: ProductVariant) => void;
}) {
  const inStock = variants.filter((v) => v.stock > 0);
  const sizes = unique(variants.map((v) => v.size));
  const colors = unique(variants.map((v) => v.color));
  const available = (axis: Axis, value: string) => inStock.some((v) => v[axis] === value);
  const availableForSelected = (axis: Axis, value: string) => {
    if (!selected) return false;
    const other: Axis = axis === "size" ? "color" : "size";
    return inStock.some((v) => v[axis] === value && v[other] === selected[other]);
  };

  const choose = (axis: Axis, value: string) => {
    const other: Axis = axis === "size" ? "color" : "size";
    const next =
      inStock.find((v) => v[axis] === value && v[other] === selected?.[other]) ??
      inStock.find((v) => v[axis] === value);
    if (next) onPick(next);
  };

  if (sizes.length === 0 && colors.length === 0 && title === null) return null;

  return (
    <div
      className="flex flex-col gap-4"
      {...(title !== null && { role: "group", "aria-label": title })}
    >
      {title !== null && <p className="text-lg font-semibold text-[#292929]">{title}</p>}
      {sizes.length > 0 && (
        <Picker
          label="Size"
          options={sizes.map((value) => ({
            value,
            selected: selected?.size === value,
            disabled: !available("size", value),
            unavailable: !availableForSelected("size", value),
          }))}
          onChoose={(value) => choose("size", value)}
        />
      )}
      {colors.length > 0 && (
        <Picker
          label="Color"
          options={colors.map((value) => ({
            value,
            selected: selected?.color === value,
            disabled: !available("color", value),
            unavailable: !availableForSelected("color", value),
          }))}
          onChoose={(value) => choose("color", value)}
        />
      )}
    </div>
  );
}

function Picker({
  label,
  options,
  onChoose,
}: {
  label: string;
  options: { value: string; selected: boolean; disabled: boolean; unavailable: boolean }[];
  onChoose: (value: string) => void;
}) {
  const selected = options.find((option) => option.selected)?.value;
  return (
    <FieldSet>
      <FieldLegend className="text-[#5B5B5B]">{label}:</FieldLegend>
      <ToggleGroup
        variant="outline"
        className="flex-wrap gap-3"
        value={selected ? [selected] : []}
        onValueChange={(next) => {
          const value = next[0];
          if (value) onChoose(value);
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={`h-12 rounded-full px-6 text-base text-[#5B5B5B] ${
              option.selected
                ? "border-brand border-2 bg-transparent font-medium text-[#5B5B5B]"
                : "border border-[#656565] bg-transparent"
            } ${option.unavailable ? "line-through opacity-40" : ""}`}
          >
            {option.value}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FieldSet>
  );
}
