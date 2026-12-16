import type { Request, Response } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { asyncHandler } from "../../common/middlewares/async-handler";
import { sendSuccess } from "../../common/utils/response-envelope";
import type { CityCreateDto, CityUpdateDto } from "./cities.dto";
import { citiesService } from "./cities.service";

export const getCities = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const activeOnly = req.query.activeOnly === "true";
    const cities = await citiesService.getCities(
      res.locals.session?.user,
      activeOnly,
    );
    sendSuccess(res, 200, { cities });
  },
);

export const getCityById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const city = await citiesService.getCityById(
      req.params.id as string,
      res.locals.session?.user,
    );
    sendSuccess(res, 200, { city });
  },
);

export const createCity = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const city = await citiesService.createCity(req.body as CityCreateDto);
    await bumpCacheVersion();
    sendSuccess(res, 201, { city });
  },
);

export const updateCity = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const city = await citiesService.updateCity(
      req.params.id as string,
      req.body as CityUpdateDto,
    );
    await bumpCacheVersion();
    sendSuccess(res, 200, { city });
  },
);

export const deleteCity = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const city = await citiesService.deleteCity(req.params.id as string);
    await bumpCacheVersion();
    sendSuccess(res, 200, { city });
  },
);
