import type { Request, Response } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { UnauthorizedError } from "../../common/errors/app-error";
import { asyncHandler } from "../../common/middlewares/async-handler";
import type { SessionUser } from "../../common/types/express";
import { sendSuccess } from "../../common/utils/response-envelope";
import type { ReviewCreateDto, ReviewStatusUpdateDto } from "./reviews.dto";
import { reviewsService } from "./reviews.service";

function requireSessionUser(res: Response): SessionUser {
  const user = res.locals.session?.user;
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export const getMyReviews = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const reviews = await reviewsService.getCustomerReviews(user.id);
    sendSuccess(res, 200, reviews);
  },
);

export const getAdminReviews = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const result = await reviewsService.getAdminReviews();
    sendSuccess(res, 200, result);
  },
);

// ___products___

export const getProductReviews = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const reviews = await reviewsService.getProductReviews(
      req.params.productId as string,
      res.locals.session?.user,
    );
    sendSuccess(res, 200, { reviews });
  },
);

export const createProductReview = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const review = await reviewsService.createProductReview(
      req.params.productId as string,
      user.id,
      req.body as ReviewCreateDto,
    );
    sendSuccess(res, 201, { review });
  },
);

export const updateProductReviewStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const review = await reviewsService.updateProductReviewStatus(
      req.params.productId as string,
      req.params.id as string,
      req.body as ReviewStatusUpdateDto,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { review });
  },
);

export const deleteProductReview = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const review = await reviewsService.deleteProductReview(
      req.params.productId as string,
      req.params.id as string,
      user,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { review });
  },
);

// ___bundles___

export const getBundleReviews = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const reviews = await reviewsService.getBundleReviews(
      req.params.bundleId as string,
      res.locals.session?.user,
    );
    sendSuccess(res, 200, { reviews });
  },
);

export const createBundleReview = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const review = await reviewsService.createBundleReview(
      req.params.bundleId as string,
      user.id,
      req.body as ReviewCreateDto,
    );
    sendSuccess(res, 201, { review });
  },
);

export const updateBundleReviewStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const review = await reviewsService.updateBundleReviewStatus(
      req.params.bundleId as string,
      req.params.id as string,
      req.body as ReviewStatusUpdateDto,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { review });
  },
);

export const deleteBundleReview = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const review = await reviewsService.deleteBundleReview(
      req.params.bundleId as string,
      req.params.id as string,
      user,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { review });
  },
);
