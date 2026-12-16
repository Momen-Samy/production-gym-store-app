import { getEnv } from "@ox/backend/env";

export function getSiteUrl(request: Request): string {
  try {
    return getEnv().APP_URL.replace(/\/+$/, "");
  } catch {
    return new URL(request.url).origin;
  }
}
