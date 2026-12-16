import { Router } from "express";
import { publicReadCache } from "../../common/middlewares/cache-control";
import { optionalAuth } from "../../common/middlewares/optional-auth";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { validateRequest } from "../../common/middlewares/validate-request";
import {
  createCity,
  deleteCity,
  getCities,
  getCityById,
  updateCity,
} from "./cities.controller";
import {
  cityCreateSchema,
  cityUpdateSchema,
  idParamSchema,
} from "./cities.dto";

export const citiesRouter = Router();

citiesRouter.get("/", optionalAuth, publicReadCache(3600, 86400), getCities);
citiesRouter.get(
  "/:id",
  optionalAuth,
  publicReadCache(3600, 86400),
  validateRequest({ params: idParamSchema }),
  getCityById,
);

citiesRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  validateRequest({ body: cityCreateSchema }),
  createCity,
);

citiesRouter.put(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema, body: cityUpdateSchema }),
  updateCity,
);

citiesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema }),
  deleteCity,
);
