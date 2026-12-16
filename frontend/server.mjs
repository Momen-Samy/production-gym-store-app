import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequestHandler } from "@react-router/express";

const root = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.join(root, "build/client");

process.env.NODE_ENV ||= "production";
process.env.BACKEND_URL ||= `http://127.0.0.1:${process.env.PORT || 3000}`;

const require = createRequire(import.meta.url);
const { startServer } = require("@ox/backend/server");
const build = await import("./build/server/index.js");

const PRIVATE_PREFIXES = [
  "/admin",
  "/account",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/checkout",
  "/order/",
  "/track",
  "/cart/",
];

const ONE_YEAR = "public, max-age=31536000, immutable";
const ONE_MONTH = "public, max-age=2592000, immutable";
const ONE_DAY = "public, max-age=86400, stale-while-revalidate=3600";

function staticCacheControl(filePath) {
  const relative = path.relative(clientDir, filePath).split(path.sep).join("/");
  if (relative.startsWith("assets/") || relative.startsWith("images/")) return ONE_YEAR;
  if (relative === "manifest.webmanifest") return ONE_DAY;
  return ONE_MONTH;
}

function pageHeaders(req, res, next) {
  const isPrivate = PRIVATE_PREFIXES.some((prefix) => req.path.startsWith(prefix));
  const writeHead = res.writeHead;
  res.writeHead = function writeHeadWithPageHeaders(statusCode, ...rest) {
    if (isPrivate || statusCode === 404) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
    if (!res.hasHeader("Cache-Control")) {
      const hasSession = isPrivate || res.hasHeader("Set-Cookie") || Boolean(req.headers.cookie);
      res.setHeader("Cache-Control", hasSession ? "private, no-store" : "private, no-cache");
    }
    return writeHead.call(this, statusCode, ...rest);
  };
  next();
}

await startServer((app, express) => {
  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders: (res, filePath) => res.setHeader("Cache-Control", staticCacheControl(filePath)),
    }),
  );
  app.use(pageHeaders);
  app.all("{*path}", createRequestHandler({ build, mode: process.env.NODE_ENV }));
});
