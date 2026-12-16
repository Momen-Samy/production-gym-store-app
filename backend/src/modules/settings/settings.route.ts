import { type Request, type Response, Router } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { asyncHandler } from "../../common/middlewares/async-handler";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import {
  getUploadedSettingsImages,
  parseMultipartData,
  uploadSettingsImages,
} from "../../common/middlewares/upload-images";
import { validateRequest } from "../../common/middlewares/validate-request";
import { sendSuccess } from "../../common/utils/response-envelope";
import {
  type AdminSettingsUploadInput,
  adminSettingsUploadInput,
} from "./settings.dto";
import { settingsService } from "./settings.service";

export const publicSettingsRouter = Router();
publicSettingsRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, 200, await settingsService.getPublicSettings());
  }),
);

export const adminSettingsRouter = Router();
adminSettingsRouter.use(requireAuth, requireRole("admin"));
adminSettingsRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, 200, await settingsService.getAdminSettings());
  }),
);
adminSettingsRouter.put(
  "/",
  uploadSettingsImages,
  parseMultipartData,
  validateRequest({ body: adminSettingsUploadInput }),
  asyncHandler(async (req: Request, res: Response) => {
    const saved = await settingsService.saveAdminSettings(
      req.body as AdminSettingsUploadInput,
      getUploadedSettingsImages(req),
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, saved);
  }),
);
