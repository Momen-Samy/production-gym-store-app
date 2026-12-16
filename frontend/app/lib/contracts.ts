import { z } from "zod";

export const BUNDLES_CATEGORY = "bundles";
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_CART_QUANTITY = 99;
export const MAX_PRODUCT_IMAGES = 10;
export const MAX_BUNDLE_IMAGES = 1;
export const MAX_PRODUCT_VARIANTS = 50;
export const MAX_SAVED_ADDRESSES = 10;
export const MIN_SHIPPING_FEE = 0;
export const MAX_SHIPPING_FEE = 10_000_000;

export const STORE_PRODUCTS_PAGE_SIZE = 9;
export const PRODUCT_REVIEWS_PAGE_SIZE = 10;
export const ACCOUNT_ORDERS_PAGE_SIZE = 5;
export const ADMIN_ORDERS_PAGE_SIZE = 10;
export const ADMIN_PRODUCTS_PAGE_SIZE = 6;
export const ADMIN_BUNDLES_PAGE_SIZE = 6;
export const ADMIN_GOVERNORATES_PAGE_SIZE = 10;
export const ADMIN_REVIEWS_PAGE_SIZE = 20;
export const ADMIN_USERS_PAGE_SIZE = 10;
export const ADMIN_CATEGORIES_PAGE_SIZE = 20;
export const ADMIN_PROMO_CODES_PAGE_SIZE = 20;
export const SUBLIST_PAGE_SIZE = 10;

export const UPLOAD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const UPLOAD_ICON_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
] as const;
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "canceled"],
  confirmed: ["shipped", "canceled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  returned: [],
  canceled: [],
};

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const PRODUCT_SIZES = [
  "x-small",
  "small",
  "medium",
  "large",
  "x-large",
  "standard",
] as const;
export type ProductSize = (typeof PRODUCT_SIZES)[number];

export type ReviewState = "available" | "reviewed" | "unavailable";
export type UserRole = "user" | "admin";

export const ERROR_CODES = {
  INTERNAL_ERROR: "INTERNAL_ERROR",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  WRONG_PASSWORD: "WRONG_PASSWORD",
  REVIEW_NOT_ALLOWED: "REVIEW_NOT_ALLOWED",
  ALREADY_REVIEWED: "ALREADY_REVIEWED",
  ADDRESS_LIMIT: "ADDRESS_LIMIT",
  INVALID_DISCOUNT_PRICE: "INVALID_DISCOUNT_PRICE",
  COLOR_ALREADY_EXISTS: "COLOR_ALREADY_EXISTS",
  COLOR_NOT_FOUND: "COLOR_NOT_FOUND",
  COLOR_PROTECTED: "COLOR_PROTECTED",
  CATEGORY_PROTECTED: "CATEGORY_PROTECTED",
  CATEGORY_HAS_PRODUCTS: "CATEGORY_HAS_PRODUCTS",
  CODE_TAKEN: "CODE_TAKEN",
  PROMO_END_IN_PAST: "PROMO_END_IN_PAST",
  PROMO_MAX_USES_BELOW_USED: "PROMO_MAX_USES_BELOW_USED",
  SAVE_FAILED: "SAVE_FAILED",
  CANNOT_CHANGE_OWN_ROLE: "CANNOT_CHANGE_OWN_ROLE",
  INVALID_STATUS_TRANSITION: "INVALID_STATUS_TRANSITION",
  INSUFFICIENT_STOCK: "INSUFFICIENT_STOCK",
  ORDER_CANCELED: "ORDER_CANCELED",
  ORDER_CANNOT_BE_UPDATED: "ORDER_CANNOT_BE_UPDATED",
  ORDER_CANNOT_BE_CANCELED: "ORDER_CANNOT_BE_CANCELED",
  ORDER_EMPTY: "ORDER_EMPTY",
  ORDER_TOTAL_EXCEEDED: "ORDER_TOTAL_EXCEEDED",
  VARIANT_NOT_FOUND: "VARIANT_NOT_FOUND",
  BUNDLE_NOT_FOUND: "BUNDLE_NOT_FOUND",
  ADDRESS_NOT_FOUND: "ADDRESS_NOT_FOUND",
  CITY_NOT_FOUND: "CITY_NOT_FOUND",
  CITY_ALREADY_EXISTS: "CITY_ALREADY_EXISTS",
  PHONE_REQUIRED: "PHONE_REQUIRED",
  BUNDLE_UNAVAILABLE: "BUNDLE_UNAVAILABLE",
  TOO_MANY_OPEN_ORDERS: "TOO_MANY_OPEN_ORDERS",
  IMAGE_UPLOAD_FAILED: "IMAGE_UPLOAD_FAILED",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: unknown } };

export type Category = {
  slug: string;
  name: string;
};

export type ProductListItem = {
  slug: string;
  name: string;
  categorySlug: string;
  price: number;
  salePrice: number | null;
  image: string;
  rating: number | null;
  reviewCount: number;
  inStock: boolean;
  limitedEdition: boolean;
};

export const LIMITED_EDITION_STOCK = 10;

export const productListQuery = z.object({
  category: z.string().trim().optional(),
  excludeCategory: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).optional(),
});
export type ProductListQuery = z.infer<typeof productListQuery>;

export const STORE_CATALOG_FILTERS = ["all", "products", "bundles"] as const;
export type StoreCatalogFilter = (typeof STORE_CATALOG_FILTERS)[number];

export const storeCatalogQuery = z.object({
  category: z.enum(["all", "products", "bundles", "unique", "legacy"]).optional().catch(undefined),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});
export type StoreCatalogQuery = z.infer<typeof storeCatalogQuery>;

export type StoreCatalogPage = {
  items: ProductListItem[];
  total: number;
  page: number;
  pageCount: number;
  counts: Record<StoreCatalogFilter, number>;
};

export type ProductVariant = {
  id: string;
  size: string | null;
  color: string | null;
  stock: number;
};

export type ProductDetail = {
  slug: string;
  name: string;
  categorySlug: string;
  price: number;
  salePrice: number | null;
  rating: number | null;
  reviewCount: number;
  description: string;
  images: { url: string; alt: string }[];
  variants: ProductVariant[];
  bundleParts: BundlePart[];
  related: ProductListItem[];
  returnPolicy: { name: string; value: string }[];
};

export type BundlePart = {
  productId: string;
  name: string;
  image: string | null;
  variants: ProductVariant[];
};

export type ProductReview = {
  id: string;
  rating: number;
  body: string;
  authorName: string;
  createdAt: string;
};

export type ReviewSummary = {
  average: number | null;
  count: number;
  breakdown: { stars: number; count: number }[];
};

export type ProductReviewsResponse = {
  reviews: ProductReview[];
  page: number;
  pageCount: number;
  summary: ReviewSummary;
};

export const productReviewsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
});
export type ProductReviewsQuery = z.infer<typeof productReviewsQuery>;

export type FeaturedReview = {
  id: string;
  rating: number;
  body: string;
  authorName: string;
  productName: string;
  productSlug: string;
  image: string;
};

export type CartLineProblem = "out_of_stock" | "not_enough_stock" | "unavailable";

export type CartQuoteLine = {
  variantId: string;
  productSlug: string;
  productName: string;
  variantLabel: string | null;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  problem: CartLineProblem | null;
};

export type CartQuotePromo = {
  code: string;
  status: "applied" | "invalid" | "expired" | "used_up" | "below_min";
  message: string;
};

export type CartQuote = {
  lines: CartQuoteLine[];
  subtotal: number;
  discount: number;
  shipping: number | null;
  total: number;
  freeShippingThreshold: number | null;
  amountToFreeShipping: number | null;
  promo: CartQuotePromo | null;
};

const cartItemSchema = z.object({
  variantId: z.string().min(1),
  productId: z.string().min(1).optional(),
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
});

export const cartQuoteBody = z.object({
  items: z.array(cartItemSchema),
  governorateId: z.string().min(1).optional(),
  promoCode: z.string().trim().optional(),
});
export type CartQuoteBody = z.infer<typeof cartQuoteBody>;

export type Governorate = {
  id: string;
  name: string;
  shippingFee: number;
};

export type SavedAddress = {
  id: string;
  fullName: string;
  phone: string;
  governorateId: string;
  governorateName: string;
  address: string;
  apartment: string | null;
  isDefault: boolean;
};

export const savedAddressBody = z.object({
  fullName: z.string().trim().min(1, "Enter full name").max(100),
  phone: z.string().trim().min(1, "Enter mobile number").max(30),
  governorateId: z.string().min(1, "Select a governorate"),
  address: z.string().trim().min(1, "Enter address").max(500),
  apartment: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  isDefault: z.boolean().optional(),
});
export type SavedAddressBody = z.infer<typeof savedAddressBody>;

export const placeOrderBody = z.object({
  intent: z.literal("place").optional(),
  items: z.array(cartItemSchema).min(1, "Your cart is empty"),
  addressId: z.string().min(1).optional(),
  customerName: z.string().trim().min(1, "Enter your full name").max(100),
  phone: z.string().trim().min(1, "Enter your mobile number").max(30),
  governorateId: z.string().min(1, "Select a governorate"),
  address: z.string().trim().min(1, "Enter your address").max(500),
  apartment: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
  saveAddress: z.boolean().optional(),
  promoCode: z.string().trim().optional(),
  turnstileToken: z.string().optional(),
});
export type PlaceOrderBody = z.infer<typeof placeOrderBody>;

export type PlaceOrderResult = {
  order: {
    number: string;
    token: string;
  };
};

export type OrderView = {
  number: string;
  token: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  governorateName: string;
  address: string;
  apartment: string | null;
  notes: string | null;
  lines: {
    productName: string;
    variantLabel: string | null;
    image: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
};

export const trackOrderQuery = z.object({
  number: z.string().trim().min(1, "Enter your order number"),
  phone: z.string().trim().min(1, "Enter your mobile number"),
});
export type TrackOrderQuery = z.infer<typeof trackOrderQuery>;

export type TrackOrder = {
  number: string;
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
  lines: OrderView["lines"];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
};

export type AccountShell = {
  user: { name: string; email: string };
  isAdmin: boolean;
};

export type Profile = {
  name: string;
  email: string;
  phone: string | null;
};

export const updateProfileBody = z.object({
  name: z.string().trim().min(1, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email"),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => (v ? v : null)),
});
export type UpdateProfileBody = z.infer<typeof updateProfileBody>;

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
export type ChangePasswordBody = z.infer<typeof changePasswordBody>;

export const accountOrdersQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});

export type AccountOrderListReview = {
  itemName: string;
  rating: number;
  body: string;
  createdAt: string;
};

export type AccountOrderList = {
  orders: {
    number: string;
    status: OrderStatus;
    itemCount: number;
    total: number;
    createdAt: string;
    reviews: AccountOrderListReview[];
  }[];
  total: number;
  allTotal: number;
  counts: Record<OrderStatus, number>;
  page: number;
  pageCount: number;
};

export type AccountOrderItemReview = {
  rating: number;
  body: string;
  createdAt: string;
};

export type AccountOrderItem = {
  productSlug: string;
  variantId: string;
  name: string;
  variantLabel: string | null;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  reviewState: ReviewState;
  review: AccountOrderItemReview | null;
};

export type OrderAddableVariant = {
  id: string;
  label: string | null;
  stock: number;
};

export type OrderAddableItem = {
  productSlug: string;
  name: string;
  image: string;
  unitPrice: number;
  variants: OrderAddableVariant[];
};

export const saveOrderChangesBody = z
  .object({
    addressId: z.string().min(1).optional(),
    newAddress: savedAddressBody.optional(),
    saveAddress: z.boolean().optional(),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1),
          productId: z.string().min(1).optional(),
          quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
        }),
      )
      .min(1, "Order must contain at least one item")
      .optional(),
  })
  .refine((d) => d.addressId !== undefined || d.newAddress !== undefined || d.items !== undefined, {
    message: "No changes to save",
  });
export type SaveOrderChangesBody = z.infer<typeof saveOrderChangesBody>;

export type AccountOrder = {
  number: string;
  status: OrderStatus;
  createdAt: string;
  customerName: string;
  phone: string;
  governorate: string;
  addressLine: string;
  apartment: string | null;
  notes: string | null;
  items: AccountOrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  history: { status: OrderStatus; at: string }[];
};

export const createReviewBody = z.object({
  orderNumber: z.string().min(1),
  productSlug: z.string().min(1),
  rating: z.coerce.number().int().min(1, "Pick a rating").max(5),
  body: z.string().trim().max(1000).default(""),
});
export type CreateReviewBody = z.infer<typeof createReviewBody>;

export const SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "x",
  "snapchat",
  "threads",
  "telegram",
  "website",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  snapchat: "Snapchat",
  threads: "Threads",
  telegram: "Telegram",
  website: "Website",
};

export const MAX_SOCIAL_LINKS = 10;
export const MAX_HERO_IMAGES = 10;
export const MAX_WHY_OX_ITEMS = 4;
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type SocialLink = { platform: SocialPlatform; url: string };
export type WhyOxItem = { iconUrl: string; title: string; description: string };

export type PublicSettings = {
  freeShippingThreshold: number | null;
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
  socialLinks: SocialLink[];
  show57357Banner: boolean;
  exchangeWindowDays: number;
  exchangeFee: number;
  maxOpenOrdersPerPhone: number;
  logoUrl: string | null;
  heroImages: string[];
  whyOxImage: string | null;
  whyOxItems: WhyOxItem[];
  returnPolicyText: string | null;
  exchangePolicyText: string | null;
};

export type AdminSettings = PublicSettings & {
  lowStockThreshold: number;
};

export const DEFAULT_SETTINGS: AdminSettings = {
  freeShippingThreshold: null,
  whatsappNumber: null,
  phone: null,
  email: null,
  socialLinks: [],
  show57357Banner: false,
  exchangeWindowDays: 14,
  exchangeFee: 12000,
  maxOpenOrdersPerPhone: 3,
  lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  logoUrl: null,
  heroImages: [],
  whyOxImage: null,
  whyOxItems: [],
  returnPolicyText: null,
  exchangePolicyText: null,
};

const emptyWhenNull = (value: unknown) => value ?? "";

const optionalNullableString = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v)),
);

const isHttpUrl = (v: string) =>
  /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v) && z.string().url().safeParse(v).success;

const isPendingUrl = (v: string) => /^pending:\d+$/.test(v);

const httpUrl = z.string().trim().refine(isHttpUrl, "Enter a full link starting with https://");

const optionalNullableHttpUrl = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://")
    .transform((v) => (v === "" ? null : v)),
);

const optionalNullableUploadUrl = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .refine(
      (v) => v === "" || isHttpUrl(v) || isPendingUrl(v),
      "Enter a full link starting with https://",
    )
    .transform((v) => (v === "" ? null : v)),
);

const optionalPolicyText = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .max(1000, "Policy text is too long")
    .transform((v) => (v === "" ? null : v)),
);

export const socialLinkInput = z.object({
  platform: z.enum(SOCIAL_PLATFORMS, { error: "Pick a platform" }),
  url: httpUrl,
});

export const whyOxItemInput = z.object({
  iconUrl: z.preprocess(
    emptyWhenNull,
    z
      .string()
      .trim()
      .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://"),
  ),
  title: z.string().trim().min(1, "Enter a title").max(100, "Title is too long"),
  description: z.string().trim().min(1, "Enter a description").max(400, "Description is too long"),
});

const whyOxItemUploadInput = z.object({
  iconUrl: z.preprocess(
    emptyWhenNull,
    z
      .string()
      .trim()
      .refine(
        (v) => v === "" || isHttpUrl(v) || isPendingUrl(v),
        "Enter a full link starting with https://",
      ),
  ),
  title: z.string().trim().min(1, "Enter a title").max(100, "Title is too long"),
  description: z.string().trim().min(1, "Enter a description").max(400, "Description is too long"),
});

const baseSettingsFields = {
  freeShippingThreshold: z.number().int().min(0).nullable().default(null),
  whatsappNumber: optionalNullableString.default(null),
  phone: optionalNullableString.default(null),
  email: z
    .preprocess(
      emptyWhenNull,
      z
        .string()
        .trim()
        .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email")
        .transform((v) => (v === "" ? null : v)),
    )
    .default(null),
  socialLinks: z
    .array(socialLinkInput)
    .max(MAX_SOCIAL_LINKS, `At most ${MAX_SOCIAL_LINKS} social links`)
    .default([]),
  show57357Banner: z.boolean().default(false),
  exchangeWindowDays: z.number().int().min(0).max(365).default(14),
  exchangeFee: z.number().int().min(0).default(12000),
  maxOpenOrdersPerPhone: z.number().int().min(1).max(100).default(3),
  lowStockThreshold: z.number().int().min(0).max(1000).default(DEFAULT_LOW_STOCK_THRESHOLD),
  returnPolicyText: optionalPolicyText.default(null),
  exchangePolicyText: optionalPolicyText.default(null),
};

export const adminSettingsInput = z.object({
  ...baseSettingsFields,
  logoUrl: optionalNullableHttpUrl.default(null),
  whyOxImage: optionalNullableHttpUrl.default(null),
  heroImages: z
    .array(httpUrl)
    .max(MAX_HERO_IMAGES, `At most ${MAX_HERO_IMAGES} hero images`)
    .default([]),
  whyOxItems: z
    .array(whyOxItemInput)
    .max(MAX_WHY_OX_ITEMS, `At most ${MAX_WHY_OX_ITEMS} items`)
    .default([]),
});
export type AdminSettingsInput = z.input<typeof adminSettingsInput>;

export const adminSettingsUploadInput = z.object({
  ...baseSettingsFields,
  logoUrl: optionalNullableUploadUrl.default(null),
  whyOxImage: optionalNullableUploadUrl.default(null),
  heroImages: z
    .array(
      z
        .string()
        .trim()
        .refine((v) => isHttpUrl(v) || isPendingUrl(v), "Enter a full link starting with https://"),
    )
    .max(MAX_HERO_IMAGES, `At most ${MAX_HERO_IMAGES} hero images`)
    .default([]),
  whyOxItems: z
    .array(whyOxItemUploadInput)
    .max(MAX_WHY_OX_ITEMS, `At most ${MAX_WHY_OX_ITEMS} items`)
    .default([]),
});
export type AdminSettingsUploadInput = z.output<typeof adminSettingsUploadInput>;

export type AdminShell = {
  admin: { name: string; email: string };
  counts: { pendingOrders: number; pendingReviews: number };
};

export type WaitingOrder = {
  number: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  governorate: string;
  itemCount: number;
  total: number;
  createdAt: string;
};

export type LowStockVariant = {
  productId: string;
  productName: string;
  size: string | null;
  color: string | null;
  stock: number;
};

export type PendingReview = {
  id: string;
  rating: number;
  authorName: string;
  productName: string;
  body: string;
};

export type AdminDashboard = {
  counts: {
    newToday: number;
    pending: number;
    lowStock: number;
    pendingReviews: number;
  };
  waitingOrders: WaitingOrder[];
  lowStock: LowStockVariant[];
  pendingReviews: PendingReview[];
};

export const adminOrdersQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  date: z.literal("today").optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type AdminOrdersQuery = z.infer<typeof adminOrdersQuery>;

export type AdminOrderListItem = {
  number: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  governorate: string;
  itemCount: number;
  total: number;
  createdAt: string;
};

export type AdminOrderList = {
  orders: AdminOrderListItem[];
  total: number;
  page: number;
  pageCount: number;
};

export type AdminOrderHistory = {
  status: OrderStatus;
  at: string;
  by: string;
  note: string | null;
};

export type AdminOrderBundlePart = {
  productId: string;
  name: string;
  image: string;
  size: string | null;
  color: string | null;
  variantLabel: string | null;
};

export type AdminOrderItem = {
  id: string;
  kind: "product" | "bundle";
  targetId: string;
  name: string;
  image: string;
  size: string | null;
  color: string | null;
  variantLabel: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  bundleParts: AdminOrderBundlePart[];
};

export type AdminOrder = {
  number: string;
  status: OrderStatus;
  nextStatuses: OrderStatus[];
  customerName: string;
  phone: string;
  email: string | null;
  governorate: string;
  addressLine: string;
  apartment: string | null;
  customerNotes: string | null;
  promoCode: string | null;
  items: AdminOrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  adminNote: string | null;
  createdAt: string;
  history: AdminOrderHistory[];
};

export const adminOrderStatusBody = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});
export type AdminOrderStatusBody = z.infer<typeof adminOrderStatusBody>;

export const adminOrderNoteBody = z.object({
  adminNote: z.string().trim().max(1000),
});
export type AdminOrderNoteBody = z.infer<typeof adminOrderNoteBody>;

export type AdminColor = {
  id: string;
  name: string;
};

export const adminColorCreateBody = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a color name")
    .max(50, "Color name is too long")
    .transform((v) => v.toLowerCase()),
});

export type AdminProductListVariant = {
  id: string;
  size: ProductSize;
  color: string;
  stock: number;
  active: boolean;
  lowStock: boolean;
};

export type AdminProductListItem = {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  categoryName: string;
  image: string | null;
  price: number;
  salePrice: number | null;
  active: boolean;
  totalStock: number;
  lowStock: boolean;
  variants: AdminProductListVariant[];
};

export type AdminProductList = {
  products: AdminProductListItem[];
  total: number;
  page: number;
  pageCount: number;
  colors: AdminColor[];
};

export type AdminProductDetail = {
  id: string;
  name: string;
  categorySlug: string;
  description: string;
  price: number;
  salePrice: number | null;
  active: boolean;
  images: { url: string; alt: string }[];
  variants: {
    id: string;
    size: ProductSize;
    color: string;
    stock: number;
    active: boolean;
  }[];
};

export type AdminProductForm = {
  product: AdminProductDetail | null;
  categories: Category[];
  colors: AdminColor[];
};

export const adminProductListQuery = z.object({
  q: z.string().trim().optional(),
  stock: z.literal("low").optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const adminProductInput = z
  .object({
    name: z.string().trim().min(1, "Enter a name").max(200),
    categorySlug: z.string().trim().min(1, "Choose a category"),
    description: z.string().trim().default(""),
    price: z.number().int().min(1, "Enter a price"),
    salePrice: z.number().int().min(0).nullable(),
    active: z.boolean(),
    variants: z
      .array(
        z.object({
          id: z.string().min(1).optional(),
          size: z.enum(PRODUCT_SIZES),
          color: z
            .string()
            .trim()
            .min(1, "Choose a color")
            .max(50)
            .transform((v) => v.toLowerCase()),
          stock: z.number().int().min(0, "Enter stock"),
          active: z.boolean().default(true),
        }),
      )
      .min(1, "Add at least one variant")
      .max(MAX_PRODUCT_VARIANTS)
      .refine(
        (variants) =>
          new Set(variants.map((v) => `${v.size}::${v.color}`)).size === variants.length,
        {
          message: "Each variant must have a unique size and color",
        },
      ),
    images: z
      .array(
        z.object({
          url: z.string().min(1),
          alt: z.string().default(""),
        }),
      )
      .max(MAX_PRODUCT_IMAGES),
  })
  .refine((d) => d.salePrice === null || d.salePrice < d.price, {
    message: "Sale price must be less than price",
    path: ["salePrice"],
  });
export type AdminProductInput = z.infer<typeof adminProductInput>;

export type AdminBundleItemSummary = {
  id: string;
  productId: string;
  productName: string;
  productImage: string | null;
  variantId: string;
  size: ProductSize;
  color: string;
  stock: number;
  active: boolean;
  lowStock: boolean;
};

export type AdminBundleListItem = {
  id: string;
  name: string;
  collection: "unique" | "legacy";
  collectionName: string;
  image: string | null;
  price: number;
  salePrice: number | null;
  active: boolean;
  lowStock: boolean;
  items: AdminBundleItemSummary[];
};

export type AdminBundleList = {
  bundles: AdminBundleListItem[];
  total: number;
  page: number;
  pageCount: number;
};

export type AdminBundleSelectableVariant = {
  id: string;
  size: ProductSize;
  color: string;
  stock: number;
  active: boolean;
};

export type AdminBundleSelectableProduct = {
  id: string;
  name: string;
  collection: "unique" | "legacy";
  collectionName: string;
  image: string | null;
  active: boolean;
  variants: AdminBundleSelectableVariant[];
};

export type AdminBundleDetail = {
  id: string;
  name: string;
  collection: "unique" | "legacy";
  description: string;
  price: number;
  salePrice: number | null;
  active: boolean;
  bundleImage: { imageId: number; url: string; alt: string } | null;
  selectedVariantIds: string[];
};

export type AdminBundleForm = {
  bundle: AdminBundleDetail | null;
  collections: Category[];
  products: AdminBundleSelectableProduct[];
};

export const adminBundleListQuery = z.object({
  q: z.string().trim().optional(),
  stock: z.literal("low").optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const adminBundleInput = z
  .object({
    name: z.string().trim().min(1, "Enter a name").max(200),
    collection: z.enum(["unique", "legacy"], { error: "Choose a collection" }),
    description: z.string().trim().default(""),
    price: z.number().int().min(1, "Enter a price"),
    salePrice: z.number().int().min(0).nullable(),
    active: z.boolean(),
    variantIds: z
      .array(z.string().min(1))
      .min(1, "Select at least one product variant")
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Duplicate variant selected",
      }),
    bundleImage: z
      .object({
        url: z.string().min(1),
        alt: z.string().default(""),
      })
      .nullable(),
  })
  .refine((d) => d.salePrice === null || d.salePrice < d.price, {
    message: "Sale price must be less than price",
    path: ["salePrice"],
  });
export type AdminBundleInput = z.infer<typeof adminBundleInput>;

export type AdminGovernorate = {
  id: string;
  name: string;
  shippingFee: number;
  isActive: boolean;
};

export type AdminGovernorateList = {
  governorates: AdminGovernorate[];
  total: number;
  page: number;
  pageCount: number;
};

export const adminGovernoratesQuery = z.object({
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});

export const adminGovernorateBody = z.object({
  shippingFee: z.number().int().min(MIN_SHIPPING_FEE).max(MAX_SHIPPING_FEE),
  isActive: z.boolean(),
});
export type AdminGovernorateBody = z.infer<typeof adminGovernorateBody>;

export const adminGovernorateCreateBody = z.object({
  name: z.string().trim().min(1, "Enter a city name").max(100, "City name is too long"),
  shippingFee: z.number().int().min(MIN_SHIPPING_FEE).max(MAX_SHIPPING_FEE),
  isActive: z.boolean(),
});
export type AdminGovernorateCreateBody = z.infer<typeof adminGovernorateCreateBody>;

export type AdminReview = {
  id: string;
  status: ReviewStatus;
  rating: number;
  body: string;
  authorName: string;
  productName: string;
  createdAt: string;
};

export type AdminReviewList = {
  reviews: AdminReview[];
  total: number;
  page: number;
  pageCount: number;
  counts: Record<ReviewStatus, number>;
};

export const adminReviewsQuery = z.object({
  status: z.enum(REVIEW_STATUSES).default("pending"),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type AdminReviewsQuery = z.infer<typeof adminReviewsQuery>;

export type AdminUserOrderStats = {
  total: number;
  delivered: number;
  returned: number;
  canceled: number;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  orderStats: AdminUserOrderStats;
  isSelf: boolean;
};

export type AdminUserList = {
  users: AdminUser[];
  total: number;
  page: number;
  pageCount: number;
};

export const adminUsersQuery = z.object({
  role: z.enum(["user", "admin"]).optional().catch(undefined),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});
export type AdminUsersQuery = z.infer<typeof adminUsersQuery>;

export const adminSetRoleBody = z.object({
  role: z.enum(["user", "admin"]),
});

export type AdminCategory = {
  id: number;
  slug: string;
  name: string;
  active: boolean;
  productCount: number;
};

export type AdminCategoryList = {
  categories: AdminCategory[];
  total: number;
  page: number;
  pageCount: number;
};

export const adminCategoriesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export const adminCategoryInput = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  slug: z.string().trim().min(1, "Enter a slug").max(100),
  active: z.boolean(),
});
export type AdminCategoryInput = z.infer<typeof adminCategoryInput>;

export const adminCategoryMoveBody = z.object({
  direction: z.enum(["up", "down"]),
});
export type AdminCategoryMoveBody = z.infer<typeof adminCategoryMoveBody>;

export type AdminPromoCode = {
  id: number;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSubtotal: number | null;
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
};

export type AdminPromoCodeList = {
  promoCodes: AdminPromoCode[];
  total: number;
  page: number;
  pageCount: number;
};

export const adminPromoCodesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export const adminPromoCodeInput = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Enter a code")
      .max(50)
      .transform((v) => v.toUpperCase()),
    type: z.enum(["percent", "fixed"]),
    value: z.number().int().min(1, "Enter an amount"),
    minSubtotal: z.number().int().min(1).nullable(),
    startsAt: z.string().nullable(),
    endsAt: z.string().nullable(),
    maxUses: z.number().int().min(1).nullable(),
    active: z.boolean(),
  })
  .refine((d) => d.type !== "percent" || d.value <= 100, {
    message: "Percent can't exceed 100",
    path: ["value"],
  })
  .refine((d) => !d.startsAt || !d.endsAt || d.endsAt >= d.startsAt, {
    message: "End date must be after start date",
    path: ["endsAt"],
  });
export type AdminPromoCodeInput = z.infer<typeof adminPromoCodeInput>;
