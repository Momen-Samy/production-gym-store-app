import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import { getAuth } from "../../modules/auth/auth";
import { UnauthorizedError } from "../errors/app-error";
import { asyncHandler } from "./async-handler";

/** Requires a registered (non-anonymous) Better Auth session. */
export const requireAuth = asyncHandler(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || session.user.isAnonymous) {
      throw new UnauthorizedError();
    }

    res.locals.session = session;
    next();
  },
);

/** Requires any valid Better Auth session (registered user or anonymous guest). */
export const requireSession = asyncHandler(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      throw new UnauthorizedError();
    }

    res.locals.session = session;
    next();
  },
);
