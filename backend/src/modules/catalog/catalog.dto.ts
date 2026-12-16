import { z } from "zod";
import type { ReturnPolicyItem } from "../../common/constants/return-policy";
import { uuidSchema } from "../../common/utils/validation";
import {
  COLLECTIONS,
  SIZES,
  type Collection,
  type Size,
} from "./catalog.model";

export type ProductReturnPolicy = ReturnPolicyItem[];

export interface CatalogImage {
  imageId: number;
  key: string;
  url: string;
  position: number;
}

export interface ImagePositionInput {
  imageId: number;
  position: number;
}

export interface ProductVariantItem {
  variantId: string;
  size: Size;
  color: string;
  stock: number;
  isActive: boolean;
}

// ___products___

export interface ProductListItem {
  productId: string;
  title: string;
  price: string;
  priceAfterDiscount: string | null;
  savedMoney: string | null;
  collection: Collection;
  isActive: boolean;
  imageUrl: string | null;
  rating: number;
  /** Units on hand across the product's active variants. */
  stock: number;
}

export interface ProductDetailsRow {
  productId: string;
  title: string;
  description: string;
  price: number;
  priceAfterDiscount: number | null;
  collection: Collection;
  isActive: boolean;
  variants: ProductVariantItem[];
  images: CatalogImage[];
  rating: number;
}

export type ProductDetails = Omit<ProductDetailsRow, "isActive"> & {
  isActive?: boolean | undefined;
  returnPolicy: ProductReturnPolicy;
};

export type ProductDeleteMode = "hard" | "soft";

export interface DeleteProductResult {
  product: ProductDetailsRow;
  mode: ProductDeleteMode;
}

// ___bundles___

export interface BundleListItem {
  bundleId: string;
  title: string;
  price: string;
  priceAfterDiscount: string | null;
  savedMoney: string | null;
  collection: Collection;
  isActive: boolean;
  imageUrl: string | null;
  rating: number;
  /** How many bundles the offered variants can fill: the lowest product total. */
  stock: number;
}

export interface BundleItemDetails {
  bundleItemId: string;
  productId: string;
  productTitle: string;
  productImageUrl: string | null;
  variantId: string;
  size: Size;
  color: string;
  stock: number;
  isActive: boolean;
}

export interface BundleDetailsRow {
  bundleId: string;
  title: string;
  description: string;
  price: number;
  priceAfterDiscount: number | null;
  collection: Collection;
  isActive: boolean;
  bundleImage: CatalogImage | null;
  images: CatalogImage[];
  items: BundleItemDetails[];
  rating: number;
}

export type BundleDetails = Omit<BundleDetailsRow, "isActive"> & {
  isActive?: boolean | undefined;
  returnPolicy: ProductReturnPolicy;
};

// ___validation schemas___

export const idParamSchema = z.object({
  id: uuidSchema("ID"),
});

const positiveIntSchema = z
  .number({ error: "ID must be a number" })
  .int("ID must be an integer")
  .positive("ID must be a positive integer");

const removeImageIdsSchema = z.array(positiveIntSchema);

export const imagePositionInputSchema = z
  .object({
    imageId: positiveIntSchema,
    position: z
      .number({ error: "Position must be a number" })
      .int("Position must be an integer")
      .min(1, "Position must be at least 1"),
  })
  .strip();

const imagePositionsInputSchema = z
  .array(imagePositionInputSchema)
  .refine(
    (items) => new Set(items.map((item) => item.imageId)).size === items.length,
    { message: "Duplicate imageId in imagePositions" },
  );

const titleSchema = z
  .string({ error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(200, "Title must be at most 200 characters");

const descriptionSchema = z
  .string({ error: "Description must be a string" })
  .trim();

const priceSchema = z.preprocess(
  (val) =>
    typeof val === "string" && val.trim() !== "" ? Number(val.trim()) : val,
  z
    .number({ error: "Price must be a number" })
    .finite("Price must be a finite number")
    .positive("Price must be greater than 0")
    .max(99999999.99, "Price exceeds maximum allowed value"),
);

const priceAfterDiscountSchema = z.preprocess(
  (val) =>
    typeof val === "string" && val.trim() !== "" ? Number(val.trim()) : val,
  z
    .number({ error: "Discounted price must be a number" })
    .finite("Discounted price must be a finite number")
    .positive("Discounted price must be greater than 0")
    .max(99999999.99, "Discounted price exceeds maximum allowed value"),
);

const collectionSchema = z.enum(COLLECTIONS);
const sizeSchema = z.enum(SIZES);

const colorSchema = z
  .string({ error: "Color must be a string" })
  .trim()
  .min(1, "Color is required")
  .max(50, "Color must be at most 50 characters")
  .transform((val) => val.toLowerCase());

const stockSchema = z
  .number({ error: "Stock must be a number" })
  .int("Stock must be an integer")
  .min(0, "Stock must be non-negative");

export const productVariantInputSchema = z
  .object({
    size: sizeSchema.default("standard"),
    color: colorSchema.default("standard"),
    stock: stockSchema.default(0),
    isActive: z.boolean().default(true),
  })
  .strip();

function hasUniqueVariants(variants: { size: Size; color: string }[]): boolean {
  const seen = new Set<string>();
  for (const v of variants) {
    const key = `${v.size}::${v.color}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
  }
  return true;
}

const productVariantsInputSchema = z
  .array(productVariantInputSchema)
  .min(1, "Product must have at least one variant")
  .refine(hasUniqueVariants, {
    message: "Duplicate size and color combination in variants",
  });

const variantIdsSchema = z
  .array(uuidSchema("Variant ID"))
  .min(1, "Bundle must contain at least one product variant");

const baseCreateFields = {
  title: titleSchema,
  description: descriptionSchema.default(""),
  price: priceSchema,
  priceAfterDiscount: priceAfterDiscountSchema.nullable().default(null),
  collection: collectionSchema,
  isActive: z.boolean().default(true),
};

const baseUpdateFields = {
  title: titleSchema.optional(),
  description: descriptionSchema.optional(),
  price: priceSchema.optional(),
  priceAfterDiscount: priceAfterDiscountSchema.nullable().optional(),
  collection: collectionSchema.optional(),
  isActive: z.boolean().optional(),
  removeImageIds: removeImageIdsSchema.optional(),
  imagePositions: imagePositionsInputSchema.optional(),
};

function hasValidDiscountPair(data: {
  price?: number | undefined;
  priceAfterDiscount?: number | null | undefined;
}): boolean {
  if (
    data.price !== undefined &&
    data.priceAfterDiscount !== undefined &&
    data.priceAfterDiscount !== null
  ) {
    return data.priceAfterDiscount < data.price;
  }
  return true;
}

export const productCreateSchema = z
  .object({
    ...baseCreateFields,
    variants: productVariantsInputSchema.default([
      { size: "standard", color: "standard", stock: 0, isActive: true },
    ]),
  })
  .strip()
  .refine(
    (data) =>
      data.priceAfterDiscount === null || data.priceAfterDiscount < data.price,
    {
      message: "Discounted price must be less than price",
      path: ["priceAfterDiscount"],
    },
  );

export const productUpdateSchema = z
  .object({
    ...baseUpdateFields,
    variants: productVariantsInputSchema.optional(),
  })
  .strip()
  .refine(hasValidDiscountPair, {
    message: "Discounted price must be less than price",
    path: ["priceAfterDiscount"],
  });

export const bundleCreateSchema = z
  .object({
    ...baseCreateFields,
    variantIds: variantIdsSchema,
  })
  .strip()
  .refine(
    (data) =>
      data.priceAfterDiscount === null || data.priceAfterDiscount < data.price,
    {
      message: "Discounted price must be less than price",
      path: ["priceAfterDiscount"],
    },
  );

export const bundleUpdateSchema = z
  .object({
    ...baseUpdateFields,
    variantIds: variantIdsSchema.optional(),
  })
  .strip()
  .refine(hasValidDiscountPair, {
    message: "Discounted price must be less than price",
    path: ["priceAfterDiscount"],
  });

export type ProductVariantInput = z.infer<typeof productVariantInputSchema>;
export type ProductCreateDto = z.infer<typeof productCreateSchema>;
export type ProductUpdateDto = z.infer<typeof productUpdateSchema>;
export type BundleCreateDto = z.infer<typeof bundleCreateSchema>;
export type BundleUpdateDto = z.infer<typeof bundleUpdateSchema>;
