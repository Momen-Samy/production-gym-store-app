import { Router } from "express";
import { publicReadCache } from "../../common/middlewares/cache-control";
import { optionalAuth } from "../../common/middlewares/optional-auth";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import {
  parseMultipartData,
  uploadBundleImage,
  uploadCatalogImages,
} from "../../common/middlewares/upload-images";
import { validateRequest } from "../../common/middlewares/validate-request";
import {
  createBundle,
  createProduct,
  deleteBundle,
  deleteProduct,
  getBundleById,
  getBundles,
  getProductById,
  getProducts,
  updateBundle,
  updateProduct,
} from "./catalog.controller";
import {
  bundleCreateSchema,
  bundleUpdateSchema,
  idParamSchema,
  productCreateSchema,
  productUpdateSchema,
} from "./catalog.dto";

export const productsRouter = Router();

productsRouter.get("/", optionalAuth, publicReadCache(3600, 86400), getProducts);
productsRouter.get(
  "/:id",
  optionalAuth,
  publicReadCache(3600, 86400),
  validateRequest({ params: idParamSchema }),
  getProductById,
);

productsRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  uploadCatalogImages,
  parseMultipartData,
  validateRequest({ body: productCreateSchema }),
  createProduct,
);
productsRouter.put(
  "/:id",
  requireAuth,
  requireRole("admin"),
  uploadCatalogImages,
  parseMultipartData,
  validateRequest({ params: idParamSchema, body: productUpdateSchema }),
  updateProduct,
);
productsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema }),
  deleteProduct,
);

export const bundlesRouter = Router();

bundlesRouter.get("/", optionalAuth, publicReadCache(3600, 86400), getBundles);
bundlesRouter.get(
  "/:id",
  optionalAuth,
  publicReadCache(3600, 86400),
  validateRequest({ params: idParamSchema }),
  getBundleById,
);
bundlesRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  uploadBundleImage,
  parseMultipartData,
  validateRequest({ body: bundleCreateSchema }),
  createBundle,
);
bundlesRouter.put(
  "/:id",
  requireAuth,
  requireRole("admin"),
  uploadBundleImage,
  parseMultipartData,
  validateRequest({ params: idParamSchema, body: bundleUpdateSchema }),
  updateBundle,
);
bundlesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema }),
  deleteBundle,
);

export const catalogRouter = Router();
catalogRouter.use("/products", productsRouter);
catalogRouter.use("/bundles", bundlesRouter);
