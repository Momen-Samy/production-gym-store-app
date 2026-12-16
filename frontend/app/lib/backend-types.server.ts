import { bundleLineId } from "~/lib/bundle-line";

export type BackendCatalogCollection = "unique" | "legacy";

export type BackendCatalogSize = "x-small" | "small" | "medium" | "large" | "x-large" | "standard";

export type BackendColor = {
  colorId: string;
  name: string;
};

export type BackendAuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "user" | "admin" | null;
  isAnonymous: boolean | null;
  createdAt?: string;
};

export type BackendUserOrderStats = {
  userId: string;
  total: number;
  delivered: number;
  returned: number;
  canceled: number;
};

export type BackendCatalogImage = {
  imageId: number;
  key: string;
  url: string;
  position: number;
};

export type BackendProductVariant = {
  variantId: string;
  size: BackendCatalogSize;
  color: string;
  stock: number;
  isActive?: boolean;
};

export type BackendProductListItem = {
  productId: string;
  title: string;
  price: string;
  priceAfterDiscount: string | null;
  savedMoney: string | null;
  collection: BackendCatalogCollection;
  isActive: boolean;
  imageUrl: string | null;
  rating: number;
  stock: number;
};

export type BackendProductDetails = {
  productId: string;
  title: string;
  description: string;
  price: number;
  priceAfterDiscount: number | null;
  collection: BackendCatalogCollection;
  isActive?: boolean;
  variants: BackendProductVariant[];
  images: BackendCatalogImage[];
  rating: number;
  returnPolicy?: { name: string; value: string }[];
};

export type BackendBundleListItem = {
  bundleId: string;
  title: string;
  price: string;
  priceAfterDiscount: string | null;
  savedMoney: string | null;
  collection: BackendCatalogCollection;
  isActive: boolean;
  imageUrl: string | null;
  rating: number;
  stock: number;
};

export type BackendBundleItem = {
  bundleItemId: string;
  productId: string;
  productTitle: string;
  productImageUrl: string | null;
  variantId: string;
  size: BackendCatalogSize;
  color: string;
  stock: number;
  isActive: boolean;
};

export type BackendBundleDetails = {
  bundleId: string;
  title: string;
  description: string;
  price: number;
  priceAfterDiscount: number | null;
  collection: BackendCatalogCollection;
  isActive?: boolean;
  bundleImage?: BackendCatalogImage | null;
  images: BackendCatalogImage[];
  items?: BackendBundleItem[];
  rating: number;
  returnPolicy?: { name: string; value: string }[];
};

export type BackendCity = {
  cityId: string;
  cityName: string;
  shippingPrice: string;
  isActive: boolean;
};

export type BackendCityListItem = {
  cityId: string;
  cityName: string;
};

export type BackendAddress = {
  addressId: string;
  address: string;
  name: string;
  phone: string | null;
  cityId: string;
};

export type BackendAddressListItem = BackendAddress & {
  cityName: string;
};

export type BackendOrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "returned"
  | "canceled";

export type BackendOrderListItem = {
  orderId: string;
  recipientName?: string;
  phone: string;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  status: BackendOrderStatus;
  statusUpdatedBy?: "customer" | "admin" | null;
  method: "cash" | "card" | "wallet";
  orderDate: string;
  totalAmount: string;
};

export type BackendOrderProductOrderItem = {
  orderItemId: string;
  productId: string;
  productTitle: string;
  imageUrl: string | null;
  variant: {
    variantId: string;
    size: BackendCatalogSize;
    color: string;
  };
  quantity: number;
  unitPrice: string;
  lineTotal: string;
};

export type BackendOrderBundleOrderItem = {
  orderItemId: string;
  bundleId: string;
  bundleTitle: string;
  imageUrl: string | null;
  products: {
    productId: string;
    title: string;
    imageUrl: string | null;
    variants: { variantId: string; size: BackendCatalogSize; color: string }[];
  }[];
  quantity: number;
  unitPrice: string;
  lineTotal: string;
};

export type BackendOrderStatusHistoryEntry = {
  historyId: string;
  status: BackendOrderStatus;
  actorRole: "customer" | "admin";
  actorId: string | null;
  actorName: string;
  createdAt: string;
};

export type BackendOrderById = {
  orderId: string;
  recipientName?: string;
  phone: string;
  email: string | null;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  status: BackendOrderStatus;
  statusUpdatedBy?: "customer" | "admin" | null;
  statusUpdatedByName?: string | null;
  method: "cash" | "card" | "wallet";
  orderDate: string;
  updatedAt: string;
  totalAmount: string;
  productOrderItems: BackendOrderProductOrderItem[];
  bundleOrderItems: BackendOrderBundleOrderItem[];
  statusHistory?: BackendOrderStatusHistoryEntry[];
};

export type BackendReviewStatus = "pending" | "approved" | "rejected";

export type BackendProductReviewItem = {
  reviewsId: string;
  productId: string;
  customerId: string;
  rating: number;
  comment: string;
  status: BackendReviewStatus;
  reviewDate: string;
  customerName: string;
};

export type BackendBundleReviewItem = {
  reviewsId: string;
  bundleId: string;
  customerId: string;
  rating: number;
  comment: string;
  status: BackendReviewStatus;
  reviewDate: string;
  customerName: string;
};

export type BackendCustomerReviews = {
  productReviews: (Omit<BackendProductReviewItem, "customerName" | "status"> & {
    productTitle: string;
  })[];
  bundleReviews: (Omit<BackendBundleReviewItem, "customerName" | "status"> & {
    bundleTitle: string;
  })[];
};

export type BackendAdminReviewItem = {
  kind: "product" | "bundle";
  targetId: string;
  targetTitle: string;
  reviewsId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  status: BackendReviewStatus;
  reviewDate: string;
};

export type BackendAdminReviewsResponse = {
  reviews: BackendAdminReviewItem[];
  counts: Record<BackendReviewStatus, number>;
};

export function bundleStock(items: BackendBundleItem[] | undefined, picks: string[] = []): number {
  const active = (items ?? []).filter((item) => item.isActive);
  if (picks.length > 0) {
    const picked = active.filter((item) => picks.includes(item.variantId));
    return picked.length === picks.length ? Math.min(...picked.map((item) => item.stock)) : 0;
  }
  const byProduct = new Map<string, number>();
  for (const item of items ?? []) {
    const stock = item.isActive ? item.stock : 0;
    byProduct.set(item.productId, Math.max(byProduct.get(item.productId) ?? 0, stock));
  }
  return byProduct.size === 0 ? 0 : Math.min(...byProduct.values());
}

export const BUNDLE_SLUG_PREFIX = "bundle-";

export const isBundleSlug = (slug: string) => slug.startsWith(BUNDLE_SLUG_PREFIX);
export const bundleSlug = (bundleId: string) => `${BUNDLE_SLUG_PREFIX}${bundleId}`;
export const bundleIdFromSlug = (slug: string) => slug.slice(BUNDLE_SLUG_PREFIX.length);

export {
  bundleLineId,
  isBundleVariantId,
  parseBundleLineId,
} from "~/lib/bundle-line";

export function egpToPiasters(value: string | number): number {
  return Math.round(Number(value) * 100);
}

export function egpToPiastersOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  return egpToPiasters(value);
}

export function piastersToEgp(piasters: number): number {
  return Math.round(piasters) / 100;
}

const SIZE_MAP: Record<string, BackendCatalogSize> = {
  xs: "x-small",
  "x-small": "x-small",
  s: "small",
  small: "small",
  m: "medium",
  medium: "medium",
  l: "large",
  large: "large",
  xl: "x-large",
  "x-large": "x-large",
  standard: "standard",
};

export function normalizeBackendSize(raw: string | null | undefined): BackendCatalogSize {
  const key = raw?.trim().toLowerCase() ?? "";
  return SIZE_MAP[key] ?? "standard";
}

export function bundlePicksLabel(
  picks: { title: string; size: string | null; color: string | null }[],
): string | null {
  const parts = picks.map((pick) => {
    const label = formatVariantLabel(pick.size, pick.color);
    return label ? `${pick.title}: ${label}` : pick.title;
  });
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function orderBundleLabel(
  item: Pick<BackendOrderBundleOrderItem, "products">,
): string | null {
  return bundlePicksLabel(
    item.products.flatMap((p) =>
      p.variants.map((v) => ({ title: p.title, size: v.size, color: v.color })),
    ),
  );
}

export function bundleParts(items: BackendBundleItem[] | undefined) {
  const parts = new Map<
    string,
    { productId: string; title: string; image: string | null; variants: BackendBundleItem[] }
  >();
  for (const item of items ?? []) {
    const part = parts.get(item.productId) ?? {
      productId: item.productId,
      title: item.productTitle,
      image: item.productImageUrl,
      variants: [],
    };
    part.variants.push(item);
    parts.set(item.productId, part);
  }
  return [...parts.values()];
}

const MAX_BUNDLE_OPTIONS = 100;

export function bundleOptions(
  bundle: Pick<BackendBundleDetails, "bundleId" | "items">,
): { id: string; label: string | null; stock: number }[] {
  let combos: BackendBundleItem[][] = [[]];
  for (const part of bundleParts(bundle.items)) {
    const offered = part.variants.filter((v) => v.isActive && v.stock > 0);
    combos = combos
      .flatMap((combo) => offered.map((v) => [...combo, v]))
      .slice(0, MAX_BUNDLE_OPTIONS);
  }
  return combos
    .filter((combo) => combo.length > 0)
    .map((combo) => ({
      id: bundleLineId(
        bundle.bundleId,
        combo.map((v) => v.variantId),
      ),
      label: bundlePicksLabel(
        combo.map((v) => ({ title: v.productTitle, size: v.size, color: v.color })),
      ),
      stock: Math.min(...combo.map((v) => v.stock)),
    }));
}

export function formatVariantLabel(
  size: string | null | undefined,
  color: string | null | undefined,
): string | null {
  const parts = [size, color].filter((v): v is string => Boolean(v && v !== "standard"));
  return parts.length > 0 ? parts.join(" / ") : null;
}
