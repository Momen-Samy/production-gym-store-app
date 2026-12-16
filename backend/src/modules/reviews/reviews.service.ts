import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors/app-error";
import type { SessionUser } from "../../common/types/express";
import {
  catalogRepository,
  type CatalogRepository,
} from "../catalog/catalog.repository";
import type {
  AdminReviewsResponse,
  BundleReviewItem,
  BundleReviewResponse,
  CustomerReviewsResponse,
  ProductReviewItem,
  ProductReviewResponse,
  ReviewCreateDto,
  ReviewStatusUpdateDto,
} from "./reviews.dto";
import {
  reviewsRepository,
  type ReviewsRepository,
} from "./reviews.repository";

export class ReviewsService {
  constructor(
    private readonly repo: ReviewsRepository,
    private readonly catalogRepo: CatalogRepository,
  ) {}

  private async ensureProductVisible(
    productId: string,
    user: SessionUser | undefined,
  ): Promise<void> {
    const product = await this.catalogRepo.getProductById(productId);
    if (!product || (!product.isActive && user?.role !== "admin")) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }
  }

  private async ensureBundleVisible(
    bundleId: string,
    user: SessionUser | undefined,
  ): Promise<void> {
    const bundle = await this.catalogRepo.getBundleById(bundleId);
    if (!bundle || (!bundle.isActive && user?.role !== "admin")) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }
  }

  public async getCustomerReviews(
    customerId: string,
  ): Promise<CustomerReviewsResponse> {
    const [productReviews, bundleReviews] = await Promise.all([
      this.repo.getProductReviewsByCustomerId(customerId),
      this.repo.getBundleReviewsByCustomerId(customerId),
    ]);

    return { productReviews, bundleReviews };
  }

  public async getAdminReviews(): Promise<AdminReviewsResponse> {
    const reviews = await this.repo.getAllReviewsForAdmin();
    const counts = { pending: 0, approved: 0, rejected: 0 };
    for (const review of reviews) {
      counts[review.status] += 1;
    }
    return { reviews, counts };
  }

  // ___products___

  public async getProductReviews(
    productId: string,
    user: SessionUser | undefined,
  ): Promise<ProductReviewItem[]> {
    await this.ensureProductVisible(productId, user);
    return this.repo.getProductReviewsByProductId(productId);
  }

  public async createProductReview(
    productId: string,
    customerId: string,
    dto: ReviewCreateDto,
  ): Promise<ProductReviewResponse> {
    const product = await this.catalogRepo.getProductById(productId);
    if (!product || !product.isActive) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }

    const existing = await this.repo.findProductReviewByCustomer(
      productId,
      customerId,
    );
    if (existing) {
      throw new ConflictError(
        "You have already reviewed this product",
        "REVIEW_ALREADY_EXISTS",
      );
    }

    return this.repo.createProductReview(productId, customerId, dto);
  }

  public async updateProductReviewStatus(
    productId: string,
    reviewId: string,
    dto: ReviewStatusUpdateDto,
  ): Promise<ProductReviewResponse> {
    const updated = await this.repo.updateProductReviewStatus(
      productId,
      reviewId,
      dto.status,
    );
    if (!updated) {
      throw new NotFoundError("Review not found", "REVIEW_NOT_FOUND");
    }
    return updated;
  }

  public async deleteProductReview(
    productId: string,
    reviewId: string,
    user: SessionUser,
  ): Promise<ProductReviewResponse> {
    if (user.role !== "admin") {
      throw new ForbiddenError("Only admins can delete reviews");
    }
    const deleted = await this.repo.deleteProductReview(productId, reviewId);

    if (!deleted) {
      throw new NotFoundError("Review not found", "REVIEW_NOT_FOUND");
    }

    return deleted;
  }

  // ___bundles___

  public async getBundleReviews(
    bundleId: string,
    user: SessionUser | undefined,
  ): Promise<BundleReviewItem[]> {
    await this.ensureBundleVisible(bundleId, user);
    return this.repo.getBundleReviewsByBundleId(bundleId);
  }

  public async createBundleReview(
    bundleId: string,
    customerId: string,
    dto: ReviewCreateDto,
  ): Promise<BundleReviewResponse> {
    const bundle = await this.catalogRepo.getBundleById(bundleId);
    if (!bundle || !bundle.isActive) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }

    const existing = await this.repo.findBundleReviewByCustomer(
      bundleId,
      customerId,
    );
    if (existing) {
      throw new ConflictError(
        "You have already reviewed this bundle",
        "REVIEW_ALREADY_EXISTS",
      );
    }

    return this.repo.createBundleReview(bundleId, customerId, dto);
  }

  public async updateBundleReviewStatus(
    bundleId: string,
    reviewId: string,
    dto: ReviewStatusUpdateDto,
  ): Promise<BundleReviewResponse> {
    const updated = await this.repo.updateBundleReviewStatus(
      bundleId,
      reviewId,
      dto.status,
    );
    if (!updated) {
      throw new NotFoundError("Review not found", "REVIEW_NOT_FOUND");
    }
    return updated;
  }

  public async deleteBundleReview(
    bundleId: string,
    reviewId: string,
    user: SessionUser,
  ): Promise<BundleReviewResponse> {
    if (user.role !== "admin") {
      throw new ForbiddenError("Only admins can delete reviews");
    }
    const deleted = await this.repo.deleteBundleReview(bundleId, reviewId);

    if (!deleted) {
      throw new NotFoundError("Review not found", "REVIEW_NOT_FOUND");
    }

    return deleted;
  }
}

export const reviewsService = new ReviewsService(
  reviewsRepository,
  catalogRepository,
);
