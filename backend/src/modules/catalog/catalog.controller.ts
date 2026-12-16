import type { Request, Response } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { asyncHandler } from "../../common/middlewares/async-handler";
import { getUploadedImages } from "../../common/middlewares/upload-images";
import { sendSuccess } from "../../common/utils/response-envelope";
import type {
  BundleCreateDto,
  BundleUpdateDto,
  ProductCreateDto,
  ProductUpdateDto,
} from "./catalog.dto";
import { catalogService } from "./catalog.service";

function parsePositiveLimit(raw: unknown): number | undefined {
  if (typeof raw !== "string") return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed;
}

// ___bundles___

export const getBundles = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bundles = await catalogService.getBundles(
      res.locals.session?.user,
      parsePositiveLimit(req.query.limit),
    );
    sendSuccess(res, 200, { bundles });
  },
);

export const getBundleById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bundle = await catalogService.getBundleById(
      req.params.id as string,
      res.locals.session?.user,
    );
    sendSuccess(res, 200, { bundle });
  },
);

export const createBundle = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bundle = await catalogService.createBundle(
      req.body as BundleCreateDto,
      getUploadedImages(req),
    );
    await bumpCacheVersion();
    sendSuccess(res, 201, { bundle });
  },
);

export const updateBundle = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bundle = await catalogService.updateBundle(
      req.params.id as string,
      req.body as BundleUpdateDto,
      getUploadedImages(req),
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { bundle });
  },
);

export const deleteBundle = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bundle = await catalogService.deleteBundle(req.params.id as string);
    await bumpCacheVersion();
    sendSuccess(res, 200, { bundle });
  },
);

// ___products___

export const getProducts = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const products = await catalogService.getProducts(
      res.locals.session?.user,
      parsePositiveLimit(req.query.limit),
    );
    sendSuccess(res, 200, { products });
  },
);

export const getProductById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const product = await catalogService.getProductById(
      req.params.id as string,
      res.locals.session?.user,
    );
    sendSuccess(res, 200, { product });
  },
);

export const createProduct = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const product = await catalogService.createProduct(
      req.body as ProductCreateDto,
      getUploadedImages(req),
    );
    await bumpCacheVersion();
    sendSuccess(res, 201, { product });
  },
);

export const updateProduct = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const product = await catalogService.updateProduct(
      req.params.id as string,
      req.body as ProductUpdateDto,
      getUploadedImages(req),
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { product });
  },
);

export const deleteProduct = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { product, mode } = await catalogService.deleteProduct(
      req.params.id as string,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { product, mode });
  },
);
