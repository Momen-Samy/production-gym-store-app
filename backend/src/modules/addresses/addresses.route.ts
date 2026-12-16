import { Router } from "express";
import { requireSession } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { validateRequest } from "../../common/middlewares/validate-request";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "./addresses.controller";
import {
  addressCreateSchema,
  addressUpdateSchema,
  idParamSchema,
} from "./addresses.dto";

export const addressesRouter = Router();

// private for user or anonymous guest
addressesRouter.get("/", requireSession, requireRole("user"), getAddresses);

// private for user or anonymous guest
addressesRouter.post(
  "/",
  requireSession,
  requireRole("user"),
  validateRequest({ body: addressCreateSchema }),
  createAddress,
);

// private for user or anonymous guest
addressesRouter.put(
  "/:id",
  requireSession,
  requireRole("user"),
  validateRequest({ params: idParamSchema, body: addressUpdateSchema }),
  updateAddress,
);

// private for user or anonymous guest
addressesRouter.delete(
  "/:id",
  requireSession,
  requireRole("user"),
  validateRequest({ params: idParamSchema }),
  deleteAddress,
);
