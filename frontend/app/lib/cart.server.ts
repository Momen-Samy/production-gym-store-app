import type {
  CartLineProblem,
  CartQuote,
  CartQuoteBody,
  CartQuoteLine,
  CartQuotePromo,
} from "@ox/backend/contracts";
import { api } from "./api.server";
import {
  type BackendBundleDetails,
  type BackendCity,
  type BackendProductDetails,
  type BackendProductListItem,
  bundleParts,
  bundlePicksLabel,
  bundleSlug,
  bundleStock,
  egpToPiasters,
  formatVariantLabel,
  isBundleVariantId,
  parseBundleLineId,
} from "./backend-types.server";
import { getPublicSettings } from "./settings.server";

function stockProblem(
  stock: number,
  quantity: number,
): Extract<CartLineProblem, "out_of_stock" | "not_enough_stock"> | null {
  if (stock === 0) return "out_of_stock";
  if (quantity > stock) return "not_enough_stock";
  return null;
}

function unavailableLine(variantId: string, quantity: number): CartQuoteLine {
  return {
    variantId,
    productSlug: "",
    productName: "Unavailable item",
    variantLabel: null,
    image: "",
    unitPrice: 0,
    quantity,
    lineTotal: 0,
    stock: 0,
    problem: "unavailable",
  };
}

function sortedMainImage(images: { url: string; position: number }[]) {
  if (images.length === 0) return "";
  return [...images].sort((a, b) => a.position - b.position)[0]?.url ?? "";
}

async function resolveProductsMap(
  request: Request,
  items: CartQuoteBody["items"],
): Promise<Map<string, BackendProductDetails>> {
  const knownIds = [
    ...new Set(
      items
        .filter((i) => !isBundleVariantId(i.variantId) && i.productId)
        .map((i) => i.productId as string),
    ),
  ];
  const needsScan = items.some((i) => !isBundleVariantId(i.variantId) && !i.productId);

  const idsToFetch = new Set(knownIds);
  if (needsScan) {
    const { products } = await api<{ products: BackendProductListItem[] }>(
      request,
      "/api/products",
    ).catch(() => ({ products: [] }));
    for (const p of products) {
      if (p.isActive) idsToFetch.add(p.productId);
    }
  }

  const details = await Promise.all(
    [...idsToFetch].map((id) =>
      api<{ product: BackendProductDetails }>(request, `/api/products/${id}`)
        .then((res) => res.product)
        .catch(() => null),
    ),
  );

  const byVariant = new Map<string, BackendProductDetails>();
  for (const product of details) {
    if (!product || product.isActive === false) continue;
    for (const variant of product.variants) {
      byVariant.set(variant.variantId, product);
    }
  }
  return byVariant;
}

async function resolveBundlesMap(
  request: Request,
  items: CartQuoteBody["items"],
): Promise<Map<string, BackendBundleDetails>> {
  const bundleIds = [
    ...new Set(
      items
        .filter((i) => isBundleVariantId(i.variantId))
        .map((i) => parseBundleLineId(i.variantId).bundleId),
    ),
  ];
  const entries = await Promise.all(
    bundleIds.map(async (id) => {
      const bundle = await api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${id}`)
        .then((res) => res.bundle)
        .catch(() => null);
      return [id, bundle] as const;
    }),
  );
  const map = new Map<string, BackendBundleDetails>();
  for (const [id, bundle] of entries) {
    if (bundle && bundle.isActive !== false) map.set(id, bundle);
  }
  return map;
}

export async function quoteCart(request: Request, body: CartQuoteBody): Promise<CartQuote> {
  const [{ freeShippingThreshold }, productByVariant, bundleById, city] = await Promise.all([
    getPublicSettings(request).catch(() => ({ freeShippingThreshold: null })),
    resolveProductsMap(request, body.items),
    resolveBundlesMap(request, body.items),
    body.governorateId
      ? api<{ city: BackendCity }>(request, `/api/cities/${body.governorateId}`)
          .then((res) => res.city)
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const lines: CartQuoteLine[] = body.items.map(({ variantId, quantity }) => {
    if (isBundleVariantId(variantId)) {
      const { bundleId, variantIds } = parseBundleLineId(variantId);
      const bundle = bundleById.get(bundleId);
      const needsPicks = bundleParts(bundle?.items).some((part) => part.variants.length > 1);
      if (!bundle || (needsPicks && variantIds.length === 0)) {
        return unavailableLine(variantId, quantity);
      }
      const picked = (bundle.items ?? []).filter((item) => variantIds.includes(item.variantId));
      const unitPrice = egpToPiasters(bundle.priceAfterDiscount ?? bundle.price);
      const stock = bundleStock(bundle.items, variantIds);
      return {
        variantId,
        productSlug: bundleSlug(bundle.bundleId),
        productName: bundle.title,
        variantLabel: bundlePicksLabel(
          picked.map((item) => ({ title: item.productTitle, size: item.size, color: item.color })),
        ),
        image: sortedMainImage(bundle.images),
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
        stock,
        problem: stockProblem(stock, quantity),
      };
    }

    const product = productByVariant.get(variantId);
    const variant = product?.variants.find((v) => v.variantId === variantId);
    if (!product || !variant) return unavailableLine(variantId, quantity);
    const unitPrice = egpToPiasters(product.priceAfterDiscount ?? product.price);
    return {
      variantId,
      productSlug: product.productId,
      productName: product.title,
      variantLabel: formatVariantLabel(variant.size, variant.color),
      image: sortedMainImage(product.images),
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
      stock: variant.stock,
      problem: stockProblem(variant.stock, quantity),
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const code = body.promoCode?.trim() ?? "";
  const promo: CartQuotePromo | null = code
    ? { code, status: "invalid", message: "Promo codes are not supported yet" }
    : null;
  const discount = 0;

  const payable = subtotal - discount;
  const amountToFreeShipping =
    freeShippingThreshold === null ? null : Math.max(freeShippingThreshold - payable, 0);

  let shipping: number | null = null;
  if (city) {
    const fee = egpToPiasters(city.shippingPrice);
    shipping = amountToFreeShipping === 0 ? 0 : fee;
  }

  return {
    lines,
    subtotal,
    discount,
    shipping,
    total: payable + (shipping ?? 0),
    freeShippingThreshold,
    amountToFreeShipping,
    promo,
  };
}
