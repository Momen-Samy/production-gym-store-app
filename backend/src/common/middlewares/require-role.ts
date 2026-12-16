import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { getAuth } from "../../modules/auth/auth";
import type { Role } from "../../modules/auth/auth.model";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";
import { asyncHandler } from "./async-handler";

export function requireRole(...allowedRoles: readonly Role[]): RequestHandler {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const session = res.locals.session;
    if (!session) {
      next(new UnauthorizedError("Authentication required", "UNAUTHORIZED"));
      return;
    }

    const role = (session.user.role ?? "user") as Role;
    if (!allowedRoles.includes(role)) {
      next(new ForbiddenError("Insufficient permissions", "FORBIDDEN"));
      return;
    }

    next();
  };
}

export const requireAdmin = asyncHandler(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      throw new UnauthorizedError();
    }

    if (session.user.role !== "admin") {
      throw new ForbiddenError();
    }

    res.locals.session = session;
    next();
  },
);
