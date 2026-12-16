import { and, desc, eq } from "drizzle-orm";
import { formatDateOnly } from "../../common/utils/date";
import { db } from "../../config/database";
import { user } from "../auth/auth.model";
import { bundles, products } from "../catalog/catalog.model";
import type {
  AdminReviewItem,
  BundleReviewItem,
  BundleReviewResponse,
  CustomerBundleReviewItem,
  CustomerProductReviewItem,
  ProductReviewItem,
  ProductReviewResponse,
  ReviewCreateDto,
} from "./reviews.dto";
import {
  bundleReviews,
  productReviews,
  type ReviewStatus,
} from "./reviews.model";

export interface ReviewsRepository {
  getProductReviewsByProductId(productId: string): Promise<ProductReviewItem[]>;
  findProductReviewByCustomer(
    productId: string,
    customerId: string,
  ): Promise<ProductReviewResponse | null>;
  createProductReview(
    productId: string,
    customerId: string,
    data: ReviewCreateDto,
  ): Promise<ProductReviewResponse>;
  updateProductReviewStatus(
    productId: string,
    reviewId: string,
    status: Exclude<ReviewStatus, "pending">,
  ): Promise<ProductReviewResponse | null>;
  deleteProductReview(
    productId: string,
    reviewId: string,
    customerId?: string | undefined,
  ): Promise<ProductReviewResponse | null>;

  getBundleReviewsByBundleId(bundleId: string): Promise<BundleReviewItem[]>;
  findBundleReviewByCustomer(
    bundleId: string,
    customerId: string,
  ): Promise<BundleReviewResponse | null>;
  createBundleReview(
    bundleId: string,
    customerId: string,
    data: ReviewCreateDto,
  ): Promise<BundleReviewResponse>;
  updateBundleReviewStatus(
    bundleId: string,
    reviewId: string,
    status: Exclude<ReviewStatus, "pending">,
  ): Promise<BundleReviewResponse | null>;
  deleteBundleReview(
    bundleId: string,
    reviewId: string,
    customerId?: string | undefined,
  ): Promise<BundleReviewResponse | null>;

  getProductReviewsByCustomerId(
    customerId: string,
  ): Promise<CustomerProductReviewItem[]>;
  getBundleReviewsByCustomerId(
    customerId: string,
  ): Promise<CustomerBundleReviewItem[]>;
  getAllReviewsForAdmin(): Promise<AdminReviewItem[]>;
}

const productReviewReturningColumns = {
  reviewsId: productReviews.reviewsId,
  productId: productReviews.productId,
  customerId: productReviews.customerId,
  rating: productReviews.rating,
  comment: productReviews.comment,
  status: productReviews.status,
  reviewDate: productReviews.reviewDate,
};

const bundleReviewReturningColumns = {
  reviewsId: bundleReviews.reviewsId,
  bundleId: bundleReviews.bundleId,
  customerId: bundleReviews.customerId,
  rating: bundleReviews.rating,
  comment: bundleReviews.comment,
  status: bundleReviews.status,
  reviewDate: bundleReviews.reviewDate,
};

function formatReviewDate<T extends { reviewDate: Date }>(
  row: T,
): Omit<T, "reviewDate"> & { reviewDate: string } {
  return {
    ...row,
    reviewDate: formatDateOnly(row.reviewDate),
  };
}

export class PostgresReviewsRepository implements ReviewsRepository {
  async getProductReviewsByProductId(
    productId: string,
  ): Promise<ProductReviewItem[]> {
    const rows = await db
      .select({
        ...productReviewReturningColumns,
        customerName: user.name,
      })
      .from(productReviews)
      .innerJoin(user, eq(productReviews.customerId, user.id))
      .where(
        and(
          eq(productReviews.productId, productId),
          eq(productReviews.status, "approved"),
        ),
      )
      .orderBy(desc(productReviews.reviewDate), desc(productReviews.reviewsId));

    return rows.map(formatReviewDate);
  }

  async findProductReviewByCustomer(
    productId: string,
    customerId: string,
  ): Promise<ProductReviewResponse | null> {
    const [row] = await db
      .select(productReviewReturningColumns)
      .from(productReviews)
      .where(
        and(
          eq(productReviews.productId, productId),
          eq(productReviews.customerId, customerId),
        ),
      )
      .limit(1);

    return row ? formatReviewDate(row) : null;
  }

  async createProductReview(
    productId: string,
    customerId: string,
    data: ReviewCreateDto,
  ): Promise<ProductReviewResponse> {
    const [created] = await db
      .insert(productReviews)
      .values({
        productId,
        customerId,
        rating: data.rating,
        comment: data.comment,
        status: "pending",
      })
      .returning(productReviewReturningColumns);

    if (!created) {
      throw new Error("Failed to create product review");
    }

    return formatReviewDate(created);
  }

  async updateProductReviewStatus(
    productId: string,
    reviewId: string,
    status: Exclude<ReviewStatus, "pending">,
  ): Promise<ProductReviewResponse | null> {
    const [updated] = await db
      .update(productReviews)
      .set({ status })
      .where(
        and(
          eq(productReviews.reviewsId, reviewId),
          eq(productReviews.productId, productId),
        ),
      )
      .returning(productReviewReturningColumns);

    return updated ? formatReviewDate(updated) : null;
  }

  async deleteProductReview(
    productId: string,
    reviewId: string,
    customerId?: string | undefined,
  ): Promise<ProductReviewResponse | null> {
    const conditions = [
      eq(productReviews.reviewsId, reviewId),
      eq(productReviews.productId, productId),
    ];
    if (customerId !== undefined) {
      conditions.push(eq(productReviews.customerId, customerId));
    }

    const [deleted] = await db
      .delete(productReviews)
      .where(and(...conditions))
      .returning(productReviewReturningColumns);

    return deleted ? formatReviewDate(deleted) : null;
  }

  async getBundleReviewsByBundleId(
    bundleId: string,
  ): Promise<BundleReviewItem[]> {
    const rows = await db
      .select({
        ...bundleReviewReturningColumns,
        customerName: user.name,
      })
      .from(bundleReviews)
      .innerJoin(user, eq(bundleReviews.customerId, user.id))
      .where(
        and(
          eq(bundleReviews.bundleId, bundleId),
          eq(bundleReviews.status, "approved"),
        ),
      )
      .orderBy(desc(bundleReviews.reviewDate), desc(bundleReviews.reviewsId));

    return rows.map(formatReviewDate);
  }

  async findBundleReviewByCustomer(
    bundleId: string,
    customerId: string,
  ): Promise<BundleReviewResponse | null> {
    const [row] = await db
      .select(bundleReviewReturningColumns)
      .from(bundleReviews)
      .where(
        and(
          eq(bundleReviews.bundleId, bundleId),
          eq(bundleReviews.customerId, customerId),
        ),
      )
      .limit(1);

    return row ? formatReviewDate(row) : null;
  }

  async createBundleReview(
    bundleId: string,
    customerId: string,
    data: ReviewCreateDto,
  ): Promise<BundleReviewResponse> {
    const [created] = await db
      .insert(bundleReviews)
      .values({
        bundleId,
        customerId,
        rating: data.rating,
        comment: data.comment,
        status: "pending",
      })
      .returning(bundleReviewReturningColumns);

    if (!created) {
      throw new Error("Failed to create bundle review");
    }

    return formatReviewDate(created);
  }

  async updateBundleReviewStatus(
    bundleId: string,
    reviewId: string,
    status: Exclude<ReviewStatus, "pending">,
  ): Promise<BundleReviewResponse | null> {
    const [updated] = await db
      .update(bundleReviews)
      .set({ status })
      .where(
        and(
          eq(bundleReviews.reviewsId, reviewId),
          eq(bundleReviews.bundleId, bundleId),
        ),
      )
      .returning(bundleReviewReturningColumns);

    return updated ? formatReviewDate(updated) : null;
  }

  async deleteBundleReview(
    bundleId: string,
    reviewId: string,
    customerId?: string | undefined,
  ): Promise<BundleReviewResponse | null> {
    const conditions = [
      eq(bundleReviews.reviewsId, reviewId),
      eq(bundleReviews.bundleId, bundleId),
    ];
    if (customerId !== undefined) {
      conditions.push(eq(bundleReviews.customerId, customerId));
    }

    const [deleted] = await db
      .delete(bundleReviews)
      .where(and(...conditions))
      .returning(bundleReviewReturningColumns);

    return deleted ? formatReviewDate(deleted) : null;
  }

  async getProductReviewsByCustomerId(
    customerId: string,
  ): Promise<CustomerProductReviewItem[]> {
    const rows = await db
      .select({
        reviewsId: productReviews.reviewsId,
        productId: productReviews.productId,
        customerId: productReviews.customerId,
        rating: productReviews.rating,
        comment: productReviews.comment,
        reviewDate: productReviews.reviewDate,
        productTitle: products.title,
      })
      .from(productReviews)
      .innerJoin(products, eq(productReviews.productId, products.productId))
      .where(eq(productReviews.customerId, customerId))
      .orderBy(desc(productReviews.reviewDate), desc(productReviews.reviewsId));

    return rows.map(formatReviewDate);
  }

  async getBundleReviewsByCustomerId(
    customerId: string,
  ): Promise<CustomerBundleReviewItem[]> {
    const rows = await db
      .select({
        reviewsId: bundleReviews.reviewsId,
        bundleId: bundleReviews.bundleId,
        customerId: bundleReviews.customerId,
        rating: bundleReviews.rating,
        comment: bundleReviews.comment,
        reviewDate: bundleReviews.reviewDate,
        bundleTitle: bundles.title,
      })
      .from(bundleReviews)
      .innerJoin(bundles, eq(bundleReviews.bundleId, bundles.bundleId))
      .where(eq(bundleReviews.customerId, customerId))
      .orderBy(desc(bundleReviews.reviewDate), desc(bundleReviews.reviewsId));

    return rows.map(formatReviewDate);
  }

  async getAllReviewsForAdmin(): Promise<AdminReviewItem[]> {
    const [productRows, bundleRows] = await Promise.all([
      db
        .select({
          targetId: productReviews.productId,
          targetTitle: products.title,
          reviewsId: productReviews.reviewsId,
          customerId: productReviews.customerId,
          customerName: user.name,
          rating: productReviews.rating,
          comment: productReviews.comment,
          status: productReviews.status,
          reviewDate: productReviews.reviewDate,
        })
        .from(productReviews)
        .innerJoin(products, eq(productReviews.productId, products.productId))
        .innerJoin(user, eq(productReviews.customerId, user.id)),
      db
        .select({
          targetId: bundleReviews.bundleId,
          targetTitle: bundles.title,
          reviewsId: bundleReviews.reviewsId,
          customerId: bundleReviews.customerId,
          customerName: user.name,
          rating: bundleReviews.rating,
          comment: bundleReviews.comment,
          status: bundleReviews.status,
          reviewDate: bundleReviews.reviewDate,
        })
        .from(bundleReviews)
        .innerJoin(bundles, eq(bundleReviews.bundleId, bundles.bundleId))
        .innerJoin(user, eq(bundleReviews.customerId, user.id)),
    ]);

    const combined: AdminReviewItem[] = [
      ...productRows.map((row) => ({
        kind: "product" as const,
        ...formatReviewDate(row),
      })),
      ...bundleRows.map((row) => ({
        kind: "bundle" as const,
        ...formatReviewDate(row),
      })),
    ];

    combined.sort(
      (a, b) =>
        b.reviewDate.localeCompare(a.reviewDate) ||
        b.reviewsId.localeCompare(a.reviewsId),
    );

    return combined;
  }
}

export const reviewsRepository = new PostgresReviewsRepository();
