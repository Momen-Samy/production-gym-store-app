import type { Server } from "node:http";
import compression from "compression";
import express from "express";
import { createApp } from "./app";
import { checkDatabaseConnection, closeDatabase } from "./config/database";
import { env } from "./config/env";

/**
 * Lets another package (the frontend's production server) serve its pages from the same
 * process. It receives the outer Express app and the `express` module to use for static files.
 * Requests to `/api/*` and `/up` never reach it.
 */
export type MountFrontend = (
  app: express.Express,
  expressModule: typeof express,
) => void | Promise<void>;

let httpServer: Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.info(`[Server] Received ${signal}. Shutting down gracefully...`);

  try {
    if (httpServer) {
      await new Promise<void>((resolve, reject) => {
        httpServer?.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
    }

    await closeDatabase();
    console.info("[Server] Shutdown complete.");
    process.exit(0);
  } catch (err: unknown) {
    console.error("[Server] Error during shutdown:", err);
    process.exit(1);
  }
}

function isApiPath(path: string): boolean {
  return path === "/up" || path === "/api" || path.startsWith("/api/");
}

async function buildServerApp(
  mountFrontend?: MountFrontend,
): Promise<express.Express> {
  const api = createApp();
  if (!mountFrontend) {
    return api;
  }

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(compression());
  app.use((req, res, next) => {
    if (isApiPath(req.path)) {
      api(req, res, next);
      return;
    }
    next();
  });
  await mountFrontend(app, express);
  return app;
}

export async function startServer(mountFrontend?: MountFrontend): Promise<void> {
  await checkDatabaseConnection();
  console.info("[Database] Connected to PostgreSQL.");

  const app = await buildServerApp(mountFrontend);
  httpServer = app.listen(env.PORT, () => {
    console.info(`[Server] Listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

if (require.main === module) {
  void startServer().catch((err: unknown) => {
    console.error("[Server] Failed to start:", err);
    process.exit(1);
  });
}
