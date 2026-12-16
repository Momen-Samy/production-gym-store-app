import { Router } from "express";
import { publicReadCache } from "../../common/middlewares/cache-control";
import { optionalAuth } from "../../common/middlewares/optional-auth";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { validateRequest } from "../../common/middlewares/validate-request";
import { createColor, deleteColor, getColors } from "./colors.controller";
import { colorCreateSchema, idParamSchema } from "./colors.dto";

export const colorsRouter = Router();

colorsRouter.get("/", optionalAuth, publicReadCache(60, 120), getColors);

colorsRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  validateRequest({ body: colorCreateSchema }),
  createColor,
);

colorsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema }),
  deleteColor,
);
