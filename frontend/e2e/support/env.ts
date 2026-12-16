import { existsSync } from "node:fs";
import { resolve } from "node:path";

export const E2E_PORT = 5174;
export const E2E_URL = `http://localhost:${E2E_PORT}`;

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/gym_shop_e2e";

const backendEnv = resolve(import.meta.dirname, "../../../backend/.env");

export function seededAccounts() {
  if (existsSync(backendEnv)) process.loadEnvFile(backendEnv);
  const read = (key: string) => {
    const value = process.env[key];
    if (!value) throw new Error(`Set ${key} in backend/.env`);
    return value;
  };
  return {
    admin: { email: read("ADMIN_BOOTSTRAP_EMAIL"), password: read("ADMIN_BOOTSTRAP_PASSWORD") },
    customer: { email: read("USER_EMAIL"), password: read("USER_PASSWORD") },
  };
}
