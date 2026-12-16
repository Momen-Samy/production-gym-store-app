import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { Router } from "express";
import helmet from "helmet";
import { getCacheVersion } from "./common/cache/cache-version";
import { registerEventConsumers } from "./common/events";
import { noStoreCache } from "./common/middlewares/cache-control";
import {
  globalErrorHandler,
  notFoundHandler,
} from "./common/middlewares/global-error-handler";
import { sendSuccess } from "./common/utils/response-envelope";
import { checkDatabaseConnection } from "./config/database";
import { env } from "./config/env";
import { addressesRouter } from "./modules/addresses/addresses.route";
import { CLIENT_IP_HEADER, getAuth } from "./modules/auth/auth";
import { bundlesRouter, productsRouter } from "./modules/catalog/catalog.route";
import { citiesRouter } from "./modules/cities/cities.route";
import { colorsRouter } from "./modules/colors/colors.route";
import { ordersRouter } from "./modules/orders/orders.route";
import { reviewsRouter } from "./modules/reviews/reviews.route";
import {
  adminSettingsRouter,
  publicSettingsRouter,
} from "./modules/settings/settings.route";

export function createApp(): express.Express {
  registerEventConsumers();
  const app = express();
  app.set("etag", false);
  app.set("query parser", "extended");
  app.set("trust proxy", env.TRUST_PROXY);

  app.get("/up", (_req, res) => {
    res.status(200).type("text/plain").send("OK");
  });

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );

  app.use("/api", noStoreCache);
  app.use("/api/auth", (req, _res, next) => {
    // Better Auth rate-limits by this header; req.ip already honours TRUST_PROXY.
    if (req.ip) {
      req.headers[CLIENT_IP_HEADER] = req.ip;
    } else {
      delete req.headers[CLIENT_IP_HEADER];
    }
    next();
  });
  app.all("/api/auth/{*path}", toNodeHandler(getAuth()));

  app.use(express.json({ limit: "100kb" }));

  const apiV1Router = Router();
  apiV1Router.use("/products", productsRouter);
  apiV1Router.use("/bundles", bundlesRouter);
  apiV1Router.use("/colors", colorsRouter);
  apiV1Router.use("/cities", citiesRouter);
  apiV1Router.use("/addresses", addressesRouter);
  apiV1Router.use("/reviews", reviewsRouter);
  apiV1Router.use("/orders", ordersRouter);
  apiV1Router.use("/settings", publicSettingsRouter);
  apiV1Router.use("/admin/settings", adminSettingsRouter);

  apiV1Router.get("/cache-version", async (_req, res, next) => {
    try {
      const cacheVersion = await getCacheVersion();
      sendSuccess(res, 200, { cacheVersion });
    } catch (err) {
      next(err);
    }
  });

  apiV1Router.get("/health", async (_req, res, next) => {
    try {
      await checkDatabaseConnection();
      sendSuccess(res, 200, { status: "ok" });
    } catch (err) {
      next(err);
    }
  });

  app.use("/api", apiV1Router);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
