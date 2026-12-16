import { Router } from "express";
import { publicReadCache } from "../../common/middlewares/cache-control";
import { optionalAuth } from "../../common/middlewares/optional-auth";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { validateRequest } from "../../common/middlewares/validate-request";
import {
  createBundleReview,
  createProductReview,
  deleteBundleReview,
  deleteProductReview,
  getAdminReviews,
  getBundleReviews,
  getMyReviews,
  getProductReviews,
  updateBundleReviewStatus,
  updateProductReviewStatus,
} from "./reviews.controller";
import {
  bundleIdParamSchema,
  bundleReviewParamsSchema,
  productIdParamSchema,
  productReviewParamsSchema,
  reviewCreateSchema,
  reviewStatusUpdateSchema,
} from "./reviews.dto";

export const productReviewsRouter = Router();

productReviewsRouter.get(
  "/:productId",
  optionalAuth,
  publicReadCache(3600, 86400),
  validateRequest({ params: productIdParamSchema }),
  getProductReviews,
);
productReviewsRouter.post(
  "/:productId",
  requireAuth,
  requireRole("user"),
  validateRequest({ params: productIdParamSchema, body: reviewCreateSchema }),
  createProductReview,
);
productReviewsRouter.put(
  "/:productId/:id/status",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: productReviewParamsSchema, body: reviewStatusUpdateSchema }),
  updateProductReviewStatus,
);
productReviewsRouter.delete(
  "/:productId/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: productReviewParamsSchema }),
  deleteProductReview,
);

export const bundleReviewsRouter = Router();

bundleReviewsRouter.get(
  "/:bundleId",
  optionalAuth,
  publicReadCache(3600, 86400),
  validateRequest({ params: bundleIdParamSchema }),
  getBundleReviews,
);
bundleReviewsRouter.post(
  "/:bundleId",
  requireAuth,
  requireRole("user"),
  validateRequest({ params: bundleIdParamSchema, body: reviewCreateSchema }),
  createBundleReview,
);
bundleReviewsRouter.put(
  "/:bundleId/:id/status",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: bundleReviewParamsSchema, body: reviewStatusUpdateSchema }),
  updateBundleReviewStatus,
);
bundleReviewsRouter.delete(
  "/:bundleId/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: bundleReviewParamsSchema }),
  deleteBundleReview,
);

export const reviewsRouter = Router();

reviewsRouter.get("/me", requireAuth, requireRole("user"), getMyReviews);
reviewsRouter.get("/admin", requireAuth, requireRole("admin"), getAdminReviews);
reviewsRouter.use("/products", productReviewsRouter);
reviewsRouter.use("/bundles", bundleReviewsRouter);
