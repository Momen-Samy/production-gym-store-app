import type { PublicSettings } from "@ox/backend/contracts";
import { api } from "./api.server";

export async function getPublicSettings(request: Request): Promise<PublicSettings> {
  return api<PublicSettings>(request, "/api/settings");
}

export async function getCacheVersion(request: Request): Promise<number> {
  return api<{ cacheVersion: number }>(request, "/api/cache-version")
    .then((res) => res.cacheVersion)
    .catch(() => 1);
}
