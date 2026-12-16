import type { NextFunction, Request, Response } from "express";
import { getCacheVersion } from "../cache/cache-version";

export function noStoreCache(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader("Cache-Control", "private, no-store");
  next();
}

export function publicReadCache(
  maxAgeSeconds = 3600,
  staleWhileRevalidateSeconds = 86400,
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (res.locals.session?.user?.role === "admin") {
      res.setHeader("Cache-Control", "private, no-store");
      next();
      return;
    }

    const version = await getCacheVersion();
    const versionStr = String(version);
    const etag = `"v${versionStr}"`;

    res.setHeader("ETag", etag);
    res.setHeader("X-Cache-Version", versionStr);
    res.vary("Cookie");

    if (req.query.v === versionStr) {
      res.setHeader(
        "Cache-Control",
        `private, max-age=${maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`,
      );
    } else {
      res.setHeader("Cache-Control", "private, no-cache");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
    }

    next();
  };
}
