import { z } from "zod";
import { uuidSchema } from "../../common/utils/validation";
import type { ReviewStatus } from "./reviews.model";

export interface ProductReviewResponse {
  reviewsId: string;
  productId: string;
  customerId: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  reviewDate: string;
}

export interface ProductReviewItem extends ProductReviewResponse {
  customerName: string;
}

export interface BundleReviewResponse {
  reviewsId: string;
  bundleId: string;
  customerId: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  reviewDate: string;
}

export interface BundleReviewItem extends BundleReviewResponse {
  customerName: string;
}

export type CustomerProductReviewItem = Omit<ProductReviewResponse, "status"> & {
  productTitle: string;
};

export type CustomerBundleReviewItem = Omit<BundleReviewResponse, "status"> & {
  bundleTitle: string;
};

export interface CustomerReviewsResponse {
  productReviews: CustomerProductReviewItem[];
  bundleReviews: CustomerBundleReviewItem[];
}

export interface AdminReviewItem {
  kind: "product" | "bundle";
  targetId: string;
  targetTitle: string;
  reviewsId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  reviewDate: string;
}

export interface AdminReviewsResponse {
  reviews: AdminReviewItem[];
  counts: Record<ReviewStatus, number>;
}

export const productIdParamSchema = z.object({
  productId: uuidSchema("Product ID"),
});

export const productReviewParamsSchema = z.object({
  productId: uuidSchema("Product ID"),
  id: uuidSchema("Review ID"),
});

export const bundleIdParamSchema = z.object({
  bundleId: uuidSchema("Bundle ID"),
});

export const bundleReviewParamsSchema = z.object({
  bundleId: uuidSchema("Bundle ID"),
  id: uuidSchema("Review ID"),
});

const ratingFieldSchema = z
  .number({
    error: (issue) =>
      issue.input === undefined
        ? "Rating is required"
        : "Rating must be a number",
  })
  .int("Rating must be an integer")
  .min(1, "Rating must be between 1 and 5")
  .max(5, "Rating must be between 1 and 5");

const commentFieldSchema = z
  .string({ error: "Comment must be a string" })
  .trim()
  .max(1000, "Comment must be at most 1000 characters");

export const reviewCreateSchema = z
  .object({
    rating: ratingFieldSchema,
    comment: commentFieldSchema.default(""),
  })
  .strip();

export type ReviewCreateDto = z.infer<typeof reviewCreateSchema>;

export const reviewStatusUpdateSchema = z
  .object({
    status: z.enum(["approved", "rejected"]),
  })
  .strip();

export type ReviewStatusUpdateDto = z.infer<typeof reviewStatusUpdateSchema>;
