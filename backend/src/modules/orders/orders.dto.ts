import { z } from "zod";
import { uuidSchema } from "../../common/utils/validation";
import type { Size } from "../catalog/catalog.model";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type OrderStatusActor,
  type PaymentMethod,
  type PaymentStatus,
} from "./orders.model";

export interface OrderListItem {
  orderId: string;
  recipientName: string;
  phone: string;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  status: OrderStatus;
  statusUpdatedBy: OrderStatusActor | null;
  method: PaymentMethod;
  orderDate: string;
  totalAmount: string;
}

export interface OrderVariantSummary {
  variantId: string;
  size: Size;
  color: string;
}

export interface OrderProductOrderItemResponse {
  orderItemId: string;
  productId: string;
  productTitle: string;
  imageUrl: string | null;
  variant: OrderVariantSummary;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface OrderBundleProductResponse {
  productId: string;
  title: string;
  imageUrl: string | null;
  variants: OrderVariantSummary[];
}

export interface OrderBundleOrderItemResponse {
  orderItemId: string;
  bundleId: string;
  bundleTitle: string;
  imageUrl: string | null;
  products: OrderBundleProductResponse[];
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface OrderStatusHistoryEntry {
  historyId: string;
  status: OrderStatus;
  actorRole: OrderStatusActor;
  actorId: string | null;
  actorName: string;
  createdAt: string;
}

export interface OrderByIdResponse {
  orderId: string;
  recipientName: string;
  phone: string;
  email: string | null;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  status: OrderStatus;
  statusUpdatedBy: OrderStatusActor | null;
  statusUpdatedByName: string | null;
  method: PaymentMethod;
  orderDate: string;
  updatedAt: string;
  totalAmount: string;
  productOrderItems: OrderProductOrderItemResponse[];
  bundleOrderItems: OrderBundleOrderItemResponse[];
  statusHistory: OrderStatusHistoryEntry[];
}

export interface OrderByIdRow extends OrderByIdResponse {
  userId: string;
}

export interface OrderProductItemResponse {
  orderItemId: string;
  productId: string;
  variantId: string;
  productTitle: string;
  size: Size;
  color: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface OrderBundlePick {
  productId: string;
  productTitle: string;
  variantId: string;
  size: Size;
  color: string;
}

export interface OrderBundleItemResponse {
  orderItemId: string;
  bundleId: string;
  bundleTitle: string;
  imageUrl: string | null;
  picks: OrderBundlePick[];
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface OrderPaymentResponse {
  paymentId: string;
  orderId: string;
  amount: string;
  method: PaymentMethod;
  status: PaymentStatus;
  providerRef: string | null;
  paymentDate: string;
  updatedAt: string;
}

export interface OrderDetails {
  orderId: string;
  userId: string;
  recipientName: string;
  phone: string;
  email: string | null;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  totalAmount: string;
  status: OrderStatus;
  statusUpdatedBy: OrderStatusActor | null;
  statusUpdatedByName: string | null;
  method: PaymentMethod;
  orderDate: string;
  updatedAt: string;
  productItems: OrderProductItemResponse[];
  bundleItems: OrderBundleItemResponse[];
  payments: OrderPaymentResponse[];
}

// ___repository helper types___

export interface OrderListFilter {
  userId?: string | undefined;
  status?: OrderStatus | undefined;
}

export interface UserOrderStats {
  userId: string;
  total: number;
  delivered: number;
  returned: number;
  canceled: number;
}

export interface LockedOrderSummary {
  orderId: string;
  userId: string;
  status: OrderStatus;
}

export interface CustomerAddressRow {
  addressId: string;
  address: string;
  name: string;
  phone: string | null;
  cityId: string;
}

export interface OrderCityRow {
  cityId: string;
  cityName: string;
  shippingPrice: string;
  isActive: boolean;
}

export interface LockedVariantProductRow {
  variantId: string;
  productId: string;
  size: Size;
  color: string;
  stock: number;
  variantIsActive: boolean;
  productTitle: string;
  productPrice: string;
  productPriceAfterDiscount: string | null;
  productIsActive: boolean;
}

export interface OrderBundleRow {
  bundleId: string;
  title: string;
  price: string;
  priceAfterDiscount: string | null;
  isActive: boolean;
}

export interface BundleComponentRow {
  bundleId: string;
  productId: string;
  variantId: string;
  stock: number;
  isAvailable: boolean;
}

export interface OrderStockItem {
  variantId: string;
  quantity: number;
}

export interface CreatedOrder {
  orderId: string;
  accessToken: string;
}

export interface InsertOrderInput {
  userId: string;
  recipientName: string;
  phone: string;
  email: string | null;
  address: string;
  cityName: string;
  subtotal: string;
  shippingPrice: string;
  method: PaymentMethod;
}

export interface InsertProductOrderItemInput {
  productId: string;
  variantId: string;
  quantity: number;
  unitPrice: string;
}

export interface InsertBundleOrderItemInput {
  bundleId: string;
  quantity: number;
  unitPrice: string;
  variants: { productId: string; variantId: string }[];
}

export interface InsertPaymentInput {
  orderId: string;
  amount: string;
  method: PaymentMethod;
  status: PaymentStatus;
  providerRef?: string | null | undefined;
}

export interface InsertOrderStatusHistoryInput {
  orderId: string;
  status: OrderStatus;
  actorRole: OrderStatusActor;
  actorId: string | null;
  actorName: string;
}

export interface UpdateOrderRepoInput {
  recipientName?: string | undefined;
  phone?: string | undefined;
  email?: string | null | undefined;
  address?: string | undefined;
  cityName?: string | undefined;
  subtotal?: string | undefined;
  shippingPrice?: string | undefined;
  method?: PaymentMethod | undefined;
}

export interface PaymentUpdateRepoInput {
  status?: PaymentStatus | undefined;
  providerRef?: string | null | undefined;
}

// ___validation schemas___

export const ORDER_ID_REGEX = /^po-[1-9]\d{3,}$/i;

export function orderIdSchema(label = "Order ID") {
  return z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? `${label} is required`
          : `${label} must be a string`,
    })
    .trim()
    .regex(
      ORDER_ID_REGEX,
      `${label} must be a valid order number (e.g. po-1000)`,
    )
    .transform((v) => v.toLowerCase());
}

export const idParamSchema = z.object({
  id: orderIdSchema("Order ID"),
});

export const accessTokenParamSchema = z.object({
  token: uuidSchema("Order link"),
});

export const orderPaymentParamsSchema = z.object({
  id: orderIdSchema("Order ID"),
  paymentId: uuidSchema("Payment ID"),
});

export const orderListQuerySchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    userId: uuidSchema("User ID").optional(),
  })
  .strip();

export const userOrderStatsQuerySchema = z
  .object({
    userIds: z
      .union([z.string(), z.array(z.string())])
      .transform((val) => {
        const raw = Array.isArray(val) ? val.join(",") : val;
        return raw
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);
      })
      .pipe(z.array(uuidSchema("User ID")).max(100))
      .optional(),
  })
  .strip();

const orderProductItemSchema = z
  .object({
    variantId: uuidSchema("Variant ID"),
    quantity: z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Quantity is required"
            : "Quantity must be a number",
      })
      .int("Quantity must be an integer")
      .min(1, "Quantity must be at least 1")
      .max(1000, "Quantity must be at most 1000"),
    productId: uuidSchema("Product ID").optional(),
  })
  .strip();

const orderBundleItemSchema = z
  .object({
    bundleId: uuidSchema("Bundle ID"),
    quantity: z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Quantity is required"
            : "Quantity must be a number",
      })
      .int("Quantity must be an integer")
      .min(1, "Quantity must be at least 1")
      .max(1000, "Quantity must be at most 1000"),
    /** One picked variant per product of the bundle; may be left out when every product has one allowed variant. */
    variantIds: z.array(uuidSchema("Variant ID")).max(50).optional(),
  })
  .strip();

/** Two bundle lines are the same line when the bundle and the picked variants match. */
export function bundleLineKey(item: { bundleId: string; variantIds?: string[] | undefined }): string {
  return `${item.bundleId}:${[...(item.variantIds ?? [])].sort().join(",")}`;
}

/** The store is cash on delivery only; other stored methods are kept for old rows. */
export const ACCEPTED_PAYMENT_METHODS = ["cash"] as const;

const acceptedPaymentMethodSchema = z.enum(ACCEPTED_PAYMENT_METHODS, {
  error: "Only cash on delivery is accepted",
});

export const orderCreateSchema = z
  .object({
    addressId: uuidSchema("Address ID"),
    method: acceptedPaymentMethodSchema.default("cash"),
    productItems: z.array(orderProductItemSchema).default([]),
    bundleItems: z.array(orderBundleItemSchema).default([]),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (data.productItems.length + data.bundleItems.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["productItems"],
        message: "Order must contain at least one product or bundle item",
      });
    }

    const seenVariants = new Set<string>();
    data.productItems.forEach((item, idx) => {
      if (seenVariants.has(item.variantId)) {
        ctx.addIssue({
          code: "custom",
          path: ["productItems", idx, "variantId"],
          message: `Duplicate variantId ${item.variantId} in productItems`,
        });
      }
      seenVariants.add(item.variantId);
    });

    const seenBundles = new Set<string>();
    data.bundleItems.forEach((item, idx) => {
      const key = bundleLineKey(item);
      if (seenBundles.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["bundleItems", idx, "bundleId"],
          message: `Duplicate bundle line ${item.bundleId} in bundleItems`,
        });
      }
      seenBundles.add(key);
    });
  });

export const orderStatusUpdateSchema = z
  .object({
    status: z.enum(ORDER_STATUSES),
  })
  .strip();

export const orderUpdateSchema = z
  .object({
    addressId: uuidSchema("Address ID").optional(),
    method: acceptedPaymentMethodSchema.optional(),
    productItems: z.array(orderProductItemSchema).optional(),
    bundleItems: z.array(orderBundleItemSchema).optional(),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (
      data.addressId === undefined &&
      data.method === undefined &&
      data.productItems === undefined &&
      data.bundleItems === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        message: "At least one field must be provided for update",
      });
    }

    if (
      data.productItems !== undefined &&
      data.bundleItems !== undefined &&
      data.productItems.length + data.bundleItems.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["productItems"],
        message: "Order must contain at least one product or bundle item",
      });
    }

    if (data.productItems) {
      const seenVariants = new Set<string>();
      data.productItems.forEach((item, idx) => {
        if (seenVariants.has(item.variantId)) {
          ctx.addIssue({
            code: "custom",
            path: ["productItems", idx, "variantId"],
            message: `Duplicate variantId ${item.variantId} in productItems`,
          });
        }
        seenVariants.add(item.variantId);
      });
    }

    if (data.bundleItems) {
      const seenBundles = new Set<string>();
      data.bundleItems.forEach((item, idx) => {
        const key = bundleLineKey(item);
        if (seenBundles.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["bundleItems", idx, "bundleId"],
            message: `Duplicate bundle line ${item.bundleId} in bundleItems`,
          });
        }
        seenBundles.add(key);
      });
    }
  });

export const orderPaymentUpdateSchema = z
  .object({
    status: z.enum(PAYMENT_STATUSES).optional(),
    providerRef: z
      .string({ error: "Provider reference must be a string" })
      .trim()
      .min(1, "Provider reference cannot be empty")
      .max(255, "Provider reference must be at most 255 characters")
      .nullable()
      .optional(),
  })
  .strip()
  .refine(
    (data) => data.status !== undefined || data.providerRef !== undefined,
    {
      message: "At least one field must be provided for update",
    },
  );

export type OrderListQueryDto = z.infer<typeof orderListQuerySchema>;
export type UserOrderStatsQueryDto = z.infer<typeof userOrderStatsQuerySchema>;
export type OrderCreateDto = z.infer<typeof orderCreateSchema>;
export type OrderUpdateDto = z.infer<typeof orderUpdateSchema>;
export type OrderStatusUpdateDto = z.infer<typeof orderStatusUpdateSchema>;
export type OrderPaymentUpdateDto = z.infer<typeof orderPaymentUpdateSchema>;
