import { execFileSync } from "node:child_process";
import { query } from "./support/db";
import { E2E_DATABASE_URL } from "./support/env";

export default async function globalSetup(): Promise<void> {
  const url = new URL(E2E_DATABASE_URL);
  const name = url.pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(name) || !name.endsWith("_e2e")) {
    throw new Error(`Refusing to reset "${name}": the e2e database name must end in _e2e`);
  }
  const server = new URL(url);
  server.pathname = "/postgres";
  const existing = await query("SELECT 1 FROM pg_database WHERE datname = $1", [name], server.href);
  if (existing.length === 0) await query(`CREATE DATABASE ${name}`, [], server.href);

  execFileSync("pnpm", ["--filter", "@ox/backend", "db:reset"], {
    env: {
      ...process.env,
      DB_HOST: url.hostname,
      DB_PORT: url.port || "5432",
      DB_USER: decodeURIComponent(url.username),
      DB_PASSWORD: decodeURIComponent(url.password),
      DB_NAME: name,
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
