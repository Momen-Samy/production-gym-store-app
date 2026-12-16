import type { Request, Response } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { asyncHandler } from "../../common/middlewares/async-handler";
import { sendSuccess } from "../../common/utils/response-envelope";
import type { ColorCreateDto } from "./colors.dto";
import { colorsService } from "./colors.service";

export const getColors = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const colors = await colorsService.getColors();
    sendSuccess(res, 200, { colors });
  },
);

export const createColor = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const color = await colorsService.createColor(req.body as ColorCreateDto);
    await bumpCacheVersion();
    sendSuccess(res, 201, { color });
  },
);

export const deleteColor = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const color = await colorsService.deleteColor(req.params.id as string);
    await bumpCacheVersion();
    sendSuccess(res, 200, { color });
  },
);
