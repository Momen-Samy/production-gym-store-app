import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { E2E_DATABASE_URL, E2E_PORT, E2E_URL } from "./e2e/support/env";

const backendEnv = resolve(import.meta.dirname, "../backend/.env");
if (existsSync(backendEnv)) process.loadEnvFile(backendEnv);

const database = new URL(E2E_DATABASE_URL);

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: E2E_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: "pnpm --filter @ox/backend build && pnpm build && node server.mjs",
    env: {
      NODE_ENV: "production",
      TRUST_PROXY: "1",
      PORT: String(E2E_PORT),
      APP_URL: E2E_URL,
      CLIENT_ORIGIN: E2E_URL,
      BETTER_AUTH_URL: E2E_URL,
      DB_HOST: database.hostname,
      DB_PORT: database.port || "5432",
      DB_USER: decodeURIComponent(database.username),
      DB_PASSWORD: decodeURIComponent(database.password),
      DB_NAME: database.pathname.slice(1),
      RESEND_API_KEY: "",
    },
    url: `${E2E_URL}/up`,
    reuseExistingServer: !process.env.CI,
    timeout: 900_000,
  },
});
