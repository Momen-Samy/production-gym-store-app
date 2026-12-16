jest.mock("../../../src/modules/reviews/reviews.repository", () => ({
  reviewsRepository: {},
}));

jest.mock("../../../src/modules/catalog/catalog.repository", () => ({
  catalogRepository: {},
}));

import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../../src/common/errors/app-error";
import type { SessionUser } from "../../../src/common/types/express";
import type { CatalogRepository } from "../../../src/modules/catalog/catalog.repository";
import { reviewCreateSchema } from "../../../src/modules/reviews/reviews.dto";
import type { ReviewsRepository } from "../../../src/modules/reviews/reviews.repository";
import { ReviewsService } from "../../../src/modules/reviews/reviews.service";

function makeReviewsRepoMock(): jest.Mocked<ReviewsRepository> {
  return {
    getProductReviewsByCustomerId: jest.fn(),
    getBundleReviewsByCustomerId: jest.fn(),
    getProductReviewsByProductId: jest.fn(),
    findProductReviewByCustomer: jest.fn(),
    createProductReview: jest.fn(),
    updateProductReviewStatus: jest.fn(),
    deleteProductReview: jest.fn(),
    getBundleReviewsByBundleId: jest.fn(),
    findBundleReviewByCustomer: jest.fn(),
    createBundleReview: jest.fn(),
    updateBundleReviewStatus: jest.fn(),
    deleteBundleReview: jest.fn(),
    getAllReviewsForAdmin: jest.fn(),
  };
}

function makeCatalogRepoMock(): jest.Mocked<CatalogRepository> {
  return {
    getAllProducts: jest.fn(),
    getProductById: jest.fn(),
    getProductsByIds: jest.fn(),
    getVariantsByIds: jest.fn(),
    createProduct: jest.fn(),
    updateProduct: jest.fn(),
    deleteProduct: jest.fn(),
    addProductImages: jest.fn(),
    getAllBundles: jest.fn(),
    getBundleById: jest.fn(),
    createBundle: jest.fn(),
    updateBundle: jest.fn(),
    addBundleImages: jest.fn(),
  };
}

describe("ReviewsService & DTOs (unit)", () => {
  it("validates rating bounds", () => {
    expect(reviewCreateSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(reviewCreateSchema.safeParse({ rating: 6 }).success).toBe(false);
    expect(
      reviewCreateSchema.parse({ rating: 5, comment: "  Great!  " }),
    ).toEqual({
      rating: 5,
      comment: "Great!",
    });
  });

  it("prevents duplicate product reviews by the same customer", async () => {
    const repo = makeReviewsRepoMock();
    const catalogRepo = makeCatalogRepoMock();
    const service = new ReviewsService(repo, catalogRepo);
    const prodId = "11111111-1111-4111-8111-111111111111";
    const revId = "22222222-2222-4222-8222-222222222222";

    catalogRepo.getProductById.mockResolvedValue({
      productId: prodId,
      title: "Belt",
      description: "",
      price: 200,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: true,
      variants: [],
      images: [],
      rating: 0,
    });
    repo.findProductReviewByCustomer.mockResolvedValue({
      reviewsId: revId,
      productId: prodId,
      customerId: "user-1",
      rating: 5,
      comment: "Nice",
      status: "pending",
      reviewDate: "2026-12-01",
    });

    await expect(
      service.createProductReview(prodId, "user-1", {
        rating: 4,
        comment: "Again",
      }),
    ).rejects.toThrow(ConflictError);
  });

  it("forbids non-admins from deleting a review and allows admins", async () => {
    const repo = makeReviewsRepoMock();
    const catalogRepo = makeCatalogRepoMock();
    const service = new ReviewsService(repo, catalogRepo);
    const prodId = "11111111-1111-4111-8111-111111111111";
    const revId = "22222222-2222-4222-8222-222222222222";

    const existingReviewDate = "2026-12-01";

    const otherUser = { id: "user-2", role: "user" } as SessionUser;
    await expect(
      service.deleteProductReview(prodId, revId, otherUser),
    ).rejects.toThrow(ForbiddenError);
    expect(repo.deleteProductReview).not.toHaveBeenCalled();

    const adminUser = { id: "admin-1", role: "admin" } as SessionUser;
    repo.deleteProductReview.mockResolvedValueOnce({
      reviewsId: revId,
      productId: prodId,
      customerId: "owner-1",
      rating: 5,
      comment: "Solid",
      status: "approved",
      reviewDate: existingReviewDate,
    });

    const deleted = await service.deleteProductReview(prodId, revId, adminUser);
    expect(deleted.reviewsId).toBe(revId);
    expect(repo.deleteProductReview).toHaveBeenCalledWith(prodId, revId);
  });
});
