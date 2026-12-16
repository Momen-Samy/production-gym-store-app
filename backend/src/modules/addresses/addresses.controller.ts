import type { Request, Response } from "express";
import { UnauthorizedError } from "../../common/errors/app-error";
import { asyncHandler } from "../../common/middlewares/async-handler";
import { sendSuccess } from "../../common/utils/response-envelope";
import type { AddressCreateDto, AddressUpdateDto } from "./addresses.dto";
import { addressesService } from "./addresses.service";

export const getAddresses = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const userId = res.locals.session?.user.id;
    if (!userId) {
      throw new UnauthorizedError();
    }

    const addresses = await addressesService.getAddresses(userId);
    sendSuccess(res, 200, { addresses });
  },
);

export const createAddress = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = res.locals.session?.user.id;
    if (!userId) {
      throw new UnauthorizedError();
    }

    const address = await addressesService.createAddress(
      userId,
      req.body as AddressCreateDto,
    );
    sendSuccess(res, 201, { address });
  },
);

export const updateAddress = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = res.locals.session?.user.id;
    if (!userId) {
      throw new UnauthorizedError();
    }

    const address = await addressesService.updateAddress(
      userId,
      req.params.id as string,
      req.body as AddressUpdateDto,
    );
    sendSuccess(res, 200, { address });
  },
);

export const deleteAddress = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = res.locals.session?.user.id;
    if (!userId) {
      throw new UnauthorizedError();
    }

    const address = await addressesService.deleteAddress(
      userId,
      req.params.id as string,
    );
    sendSuccess(res, 200, { address });
  },
);
