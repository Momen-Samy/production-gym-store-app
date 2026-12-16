jest.mock("./reviews.repository", () => ({
  reviewsRepository: {},
}));

jest.mock("../catalog/catalog.repository", () => ({
  catalogRepository: {},
}));

import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors/app-error";
import type { SessionUser } from "../../common/types/express";
import type {
  BundleDetailsRow,
  ProductDetailsRow,
} from "../catalog/catalog.dto";
import type { CatalogRepository } from "../catalog/catalog.repository";
import {
  bundleIdParamSchema,
  bundleReviewParamsSchema,
  productIdParamSchema,
  productReviewParamsSchema,
  reviewCreateSchema,
  reviewStatusUpdateSchema,
  type AdminReviewItem,
  type BundleReviewItem,
  type BundleReviewResponse,
  type CustomerBundleReviewItem,
  type CustomerProductReviewItem,
  type ProductReviewItem,
  type ProductReviewResponse,
} from "./reviews.dto";
import type { ReviewsRepository } from "./reviews.repository";
import { ReviewsService } from "./reviews.service";

function makeReviewsRepoMock(): jest.Mocked<ReviewsRepository> {
  return {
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
    getProductReviewsByCustomerId: jest.fn(),
    getBundleReviewsByCustomerId: jest.fn(),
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

function makeUser(
  role: "user" | "admin" = "user",
  id = "user-1",
): SessionUser {
  return {
    id,
    email: `${id}@test.com`,
    name: "Test User",
    role,
  } as SessionUser;
}

const PROD_1 = "11111111-1111-4111-8111-111111111111";
const PROD_2 = "22222222-2222-4222-8222-222222222222";
const PROD_MISSING = "99999999-9999-4999-8999-999999999999";
const VAR_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const BUNDLE_10 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10";
const BUNDLE_11 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb11";
const BUNDLE_MISSING = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb999";
const REV_100 = "cccccccc-cccc-4ccc-8ccc-ccccccccc100";
const REV_200 = "cccccccc-cccc-4ccc-8ccc-ccccccccc200";
const REV_MISSING = "cccccccc-cccc-4ccc-8ccc-ccccccccc999";

const activeProduct: ProductDetailsRow = {
  productId: PROD_1,
  title: "Active Shirt",
  description: "Breathable cotton",
  price: 500,
  priceAfterDiscount: 400,
  collection: "unique",
  isActive: true,
  variants: [
    {
      variantId: VAR_1,
      size: "medium",
      color: "black",
      stock: 10,
      isActive: true,
    },
  ],
  images: [],
  rating: 4.5,
};

const inactiveProduct: ProductDetailsRow = {
  ...activeProduct,
  productId: PROD_2,
  isActive: false,
};

const activeBundle: BundleDetailsRow = {
  bundleId: BUNDLE_10,
  title: "Starter Pack",
  description: "Full kit",
  price: 900,
  priceAfterDiscount: 750,
  collection: "unique",
  isActive: true,
  bundleImage: null,
  images: [],
  items: [],
  rating: 5,
};

const inactiveBundle: BundleDetailsRow = {
  ...activeBundle,
  bundleId: BUNDLE_11,
  isActive: false,
};

const sampleDate = "2026-12-01";

const sampleProductReview: ProductReviewResponse = {
  reviewsId: REV_100,
  productId: PROD_1,
  customerId: "user-1",
  rating: 5,
  comment: "Great quality",
  status: "pending",
  reviewDate: sampleDate,
};

const sampleProductReviewItem: ProductReviewItem = {
  ...sampleProductReview,
  status: "approved",
  customerName: "Test User",
};

const sampleBundleReview: BundleReviewResponse = {
  reviewsId: REV_200,
  bundleId: BUNDLE_10,
  customerId: "user-1",
  rating: 4,
  comment: "Nice bundle",
  status: "pending",
  reviewDate: sampleDate,
};

const sampleBundleReviewItem: BundleReviewItem = {
  ...sampleBundleReview,
  status: "approved",
  customerName: "Test User",
};

describe("reviews DTO schemas", () => {
  describe("param schemas", () => {
    it("accepts valid UUID params and rejects invalid IDs", () => {
      expect(
        productIdParamSchema.parse({ productId: `  ${PROD_1}  ` }),
      ).toEqual({
        productId: PROD_1,
      });
      expect(
        productReviewParamsSchema.parse({ productId: PROD_1, id: REV_100 }),
      ).toEqual({
        productId: PROD_1,
        id: REV_100,
      });
      expect(bundleIdParamSchema.parse({ bundleId: BUNDLE_10 })).toEqual({
        bundleId: BUNDLE_10,
      });
      expect(
        bundleReviewParamsSchema.parse({ bundleId: BUNDLE_10, id: REV_200 }),
      ).toEqual({
        bundleId: BUNDLE_10,
        id: REV_200,
      });

      for (const bad of ["0", "-1", "1.5", "abc", "5"]) {
        expect(productIdParamSchema.safeParse({ productId: bad }).success).toBe(
          false,
        );
        expect(
          productReviewParamsSchema.safeParse({ productId: PROD_1, id: bad })
            .success,
        ).toBe(false);
        expect(bundleIdParamSchema.safeParse({ bundleId: bad }).success).toBe(
          false,
        );
        expect(
          bundleReviewParamsSchema.safeParse({ bundleId: bad, id: REV_200 })
            .success,
        ).toBe(false);
      }
    });
  });

  describe("reviewCreateSchema", () => {
    it("applies default empty comment, trims comment, accepts boundary ratings 1 and 5, and strips extra fields", () => {
      expect(
        reviewCreateSchema.parse({
          rating: 1,
          customerId: "spoofed",
        }),
      ).toEqual({
        rating: 1,
        comment: "",
      });

      expect(
        reviewCreateSchema.parse({
          rating: 5,
          comment: "  Excellent product!  ",
          extra: "ignored",
        }),
      ).toEqual({
        rating: 5,
        comment: "Excellent product!",
      });
    });

    it("rejects invalid ratings and overly long comments", () => {
      expect(reviewCreateSchema.safeParse({}).success).toBe(false);
      expect(reviewCreateSchema.safeParse({ rating: 0 }).success).toBe(false);
      expect(reviewCreateSchema.safeParse({ rating: 6 }).success).toBe(false);
      expect(reviewCreateSchema.safeParse({ rating: 3.5 }).success).toBe(false);
      expect(reviewCreateSchema.safeParse({ rating: "5" }).success).toBe(false);
      expect(
        reviewCreateSchema.safeParse({
          rating: 4,
          comment: "a".repeat(1001),
        }).success,
      ).toBe(false);
    });
  });
});

describe("ReviewsService", () => {
  describe("getCustomerReviews", () => {
    it("returns product and bundle reviews written by the customer", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      const { status: _pStatus, ...productReviewWithoutStatus } = sampleProductReview;
      const { status: _bStatus, ...bundleReviewWithoutStatus } = sampleBundleReview;
      const customerProductReviews: CustomerProductReviewItem[] = [
        { ...productReviewWithoutStatus, productTitle: "Active Shirt" },
      ];
      const customerBundleReviews: CustomerBundleReviewItem[] = [
        { ...bundleReviewWithoutStatus, bundleTitle: "Starter Pack" },
      ];

      repo.getProductReviewsByCustomerId.mockResolvedValue(
        customerProductReviews,
      );
      repo.getBundleReviewsByCustomerId.mockResolvedValue(
        customerBundleReviews,
      );

      const result = await service.getCustomerReviews("user-1");

      expect(result).toEqual({
        productReviews: customerProductReviews,
        bundleReviews: customerBundleReviews,
      });
      expect(repo.getProductReviewsByCustomerId).toHaveBeenCalledWith("user-1");
      expect(repo.getBundleReviewsByCustomerId).toHaveBeenCalledWith("user-1");
    });
  });

  describe("getAdminReviews & moderation", () => {
    it("returns all reviews with status counts for admin", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      const items: AdminReviewItem[] = [
        {
          kind: "product",
          targetId: PROD_1,
          targetTitle: "Active Shirt",
          reviewsId: REV_100,
          customerId: "user-1",
          customerName: "Momen",
          rating: 5,
          comment: "Awesome",
          status: "pending",
          reviewDate: sampleDate,
        },
        {
          kind: "bundle",
          targetId: BUNDLE_10,
          targetTitle: "Starter Pack",
          reviewsId: REV_200,
          customerId: "user-2",
          customerName: "Sara",
          rating: 2,
          comment: "Rejected",
          status: "rejected",
          reviewDate: sampleDate,
        },
      ];
      repo.getAllReviewsForAdmin.mockResolvedValue(items);

      await expect(service.getAdminReviews()).resolves.toEqual({
        reviews: items,
        counts: { pending: 1, approved: 0, rejected: 1 },
      });
    });

    it("approves or rejects product and bundle reviews and rejects unknown review ids", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      expect(reviewStatusUpdateSchema.parse({ status: "approved", extra: true })).toEqual({
        status: "approved",
      });
      expect(reviewStatusUpdateSchema.safeParse({ status: "pending" }).success).toBe(false);

      const rejectedProductReview: ProductReviewResponse = {
        ...sampleProductReview,
        status: "rejected",
      };
      repo.updateProductReviewStatus.mockResolvedValueOnce(rejectedProductReview);
      await expect(
        service.updateProductReviewStatus(PROD_1, REV_100, { status: "rejected" }),
      ).resolves.toEqual(rejectedProductReview);

      repo.updateProductReviewStatus.mockResolvedValueOnce(null);
      await expect(
        service.updateProductReviewStatus(PROD_1, REV_MISSING, { status: "approved" }),
      ).rejects.toThrow(NotFoundError);

      const approvedBundleReview: BundleReviewResponse = {
        ...sampleBundleReview,
        status: "approved",
      };
      repo.updateBundleReviewStatus.mockResolvedValueOnce(approvedBundleReview);
      await expect(
        service.updateBundleReviewStatus(BUNDLE_10, REV_200, { status: "approved" }),
      ).resolves.toEqual(approvedBundleReview);

      repo.updateBundleReviewStatus.mockResolvedValueOnce(null);
      await expect(
        service.updateBundleReviewStatus(BUNDLE_10, REV_MISSING, { status: "rejected" }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("product reviews", () => {
    it("lists reviews for an active product (anon/user) and inactive product (admin only)", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      catalogRepo.getProductById.mockResolvedValue(activeProduct);
      repo.getProductReviewsByProductId.mockResolvedValue([
        sampleProductReviewItem,
      ]);

      await expect(service.getProductReviews(PROD_1, undefined)).resolves.toEqual([
        sampleProductReviewItem,
      ]);
      await expect(
        service.getProductReviews(PROD_1, makeUser("user")),
      ).resolves.toEqual([sampleProductReviewItem]);

      catalogRepo.getProductById.mockResolvedValue(inactiveProduct);
      await expect(
        service.getProductReviews(PROD_2, undefined),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getProductReviews(PROD_2, makeUser("user")),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getProductReviews(PROD_2, makeUser("admin")),
      ).resolves.toEqual([sampleProductReviewItem]);

      catalogRepo.getProductById.mockResolvedValue(null);
      await expect(
        service.getProductReviews(PROD_MISSING, makeUser("admin")),
      ).rejects.toThrow(NotFoundError);
    });

    it("creates a product review on an active product and rejects missing/inactive or duplicate reviews", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      catalogRepo.getProductById.mockResolvedValueOnce(null);
      await expect(
        service.createProductReview(PROD_MISSING, "user-1", {
          rating: 5,
          comment: "Great",
        }),
      ).rejects.toThrow(NotFoundError);

      catalogRepo.getProductById.mockResolvedValueOnce(inactiveProduct);
      await expect(
        service.createProductReview(PROD_2, "user-1", {
          rating: 5,
          comment: "Great",
        }),
      ).rejects.toThrow(NotFoundError);

      catalogRepo.getProductById.mockResolvedValue(activeProduct);
      repo.findProductReviewByCustomer.mockResolvedValueOnce({
        ...sampleProductReview,
        status: "rejected",
      });
      await expect(
        service.createProductReview(PROD_1, "user-1", {
          rating: 5,
          comment: "Great",
        }),
      ).rejects.toThrow(ConflictError);
      expect(repo.createProductReview).not.toHaveBeenCalled();

      repo.findProductReviewByCustomer.mockResolvedValueOnce(null);
      repo.createProductReview.mockResolvedValueOnce(sampleProductReview);
      const created = await service.createProductReview(PROD_1, "user-1", {
        rating: 5,
        comment: "Great quality",
      });
      expect(created).toEqual(sampleProductReview);
      expect(repo.createProductReview).toHaveBeenCalledWith(PROD_1, "user-1", {
        rating: 5,
        comment: "Great quality",
      });
    });

    it("forbids non-admins from deleting product reviews and allows admin deletes", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      await expect(
        service.deleteProductReview(PROD_1, REV_100, makeUser("user", "user-1")),
      ).rejects.toThrow(ForbiddenError);
      expect(repo.deleteProductReview).not.toHaveBeenCalled();

      repo.deleteProductReview.mockResolvedValueOnce(sampleProductReview);
      await expect(
        service.deleteProductReview(
          PROD_1,
          REV_100,
          makeUser("admin", "admin-1"),
        ),
      ).resolves.toEqual(sampleProductReview);
      expect(repo.deleteProductReview).toHaveBeenLastCalledWith(
        PROD_1,
        REV_100,
      );

      repo.deleteProductReview.mockResolvedValueOnce(null);
      await expect(
        service.deleteProductReview(
          PROD_1,
          REV_MISSING,
          makeUser("admin", "admin-1"),
        ),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("bundle reviews", () => {
    it("lists reviews for an active bundle (anon/user) and inactive bundle (admin only)", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      catalogRepo.getBundleById.mockResolvedValue(activeBundle);
      repo.getBundleReviewsByBundleId.mockResolvedValue([
        sampleBundleReviewItem,
      ]);

      await expect(
        service.getBundleReviews(BUNDLE_10, undefined),
      ).resolves.toEqual([sampleBundleReviewItem]);
      await expect(
        service.getBundleReviews(BUNDLE_10, makeUser("user")),
      ).resolves.toEqual([sampleBundleReviewItem]);

      catalogRepo.getBundleById.mockResolvedValue(inactiveBundle);
      await expect(
        service.getBundleReviews(BUNDLE_11, undefined),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getBundleReviews(BUNDLE_11, makeUser("user")),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getBundleReviews(BUNDLE_11, makeUser("admin")),
      ).resolves.toEqual([sampleBundleReviewItem]);

      catalogRepo.getBundleById.mockResolvedValue(null);
      await expect(
        service.getBundleReviews(BUNDLE_MISSING, makeUser("admin")),
      ).rejects.toThrow(NotFoundError);
    });

    it("creates a bundle review on an active bundle and rejects missing/inactive or duplicate reviews", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      catalogRepo.getBundleById.mockResolvedValueOnce(null);
      await expect(
        service.createBundleReview(BUNDLE_MISSING, "user-1", {
          rating: 4,
          comment: "Nice",
        }),
      ).rejects.toThrow(NotFoundError);

      catalogRepo.getBundleById.mockResolvedValueOnce(inactiveBundle);
      await expect(
        service.createBundleReview(BUNDLE_11, "user-1", {
          rating: 4,
          comment: "Nice",
        }),
      ).rejects.toThrow(NotFoundError);

      catalogRepo.getBundleById.mockResolvedValue(activeBundle);
      repo.findBundleReviewByCustomer.mockResolvedValueOnce(sampleBundleReview);
      await expect(
        service.createBundleReview(BUNDLE_10, "user-1", {
          rating: 4,
          comment: "Nice",
        }),
      ).rejects.toThrow(ConflictError);
      expect(repo.createBundleReview).not.toHaveBeenCalled();

      repo.findBundleReviewByCustomer.mockResolvedValueOnce(null);
      repo.createBundleReview.mockResolvedValueOnce(sampleBundleReview);
      const created = await service.createBundleReview(BUNDLE_10, "user-1", {
        rating: 4,
        comment: "Nice bundle",
      });
      expect(created).toEqual(sampleBundleReview);
      expect(repo.createBundleReview).toHaveBeenCalledWith(
        BUNDLE_10,
        "user-1",
        {
          rating: 4,
          comment: "Nice bundle",
        },
      );
    });

    it("forbids non-admins from deleting bundle reviews and allows admin deletes", async () => {
      const repo = makeReviewsRepoMock();
      const catalogRepo = makeCatalogRepoMock();
      const service = new ReviewsService(repo, catalogRepo);

      await expect(
        service.deleteBundleReview(
          BUNDLE_10,
          REV_200,
          makeUser("user", "user-1"),
        ),
      ).rejects.toThrow(ForbiddenError);
      expect(repo.deleteBundleReview).not.toHaveBeenCalled();

      repo.deleteBundleReview.mockResolvedValueOnce(sampleBundleReview);
      await expect(
        service.deleteBundleReview(
          BUNDLE_10,
          REV_200,
          makeUser("admin", "admin-1"),
        ),
      ).resolves.toEqual(sampleBundleReview);
      expect(repo.deleteBundleReview).toHaveBeenLastCalledWith(
        BUNDLE_10,
        REV_200,
      );

      repo.deleteBundleReview.mockResolvedValueOnce(null);
      await expect(
        service.deleteBundleReview(
          BUNDLE_10,
          REV_MISSING,
          makeUser("admin", "admin-1"),
        ),
      ).rejects.toThrow(NotFoundError);
    });
  });
});
