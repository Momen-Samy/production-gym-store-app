import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import { getAuth } from "../../modules/auth/auth";
import { asyncHandler } from "./async-handler";

/** Attaches res.locals.session when a valid Better Auth session exists; never rejects. */
export const optionalAuth = asyncHandler(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    res.locals.session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    next();
  },
);
