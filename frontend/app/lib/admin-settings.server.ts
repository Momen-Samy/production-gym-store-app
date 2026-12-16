import type { AdminSettings, AdminSettingsUploadInput } from "@ox/backend/contracts";
import { api } from "./api.server";
import { requireAdmin } from "./session.server";

export async function getAdminSettings(request: Request): Promise<AdminSettings> {
  await requireAdmin(request);
  return api<AdminSettings>(request, "/api/admin/settings");
}

export async function saveAdminSettings(
  request: Request,
  body: AdminSettingsUploadInput,
  uploads: {
    logoImage?: File;
    whyOxImage?: File;
    heroImages?: File[];
    whyOxIcons?: File[];
  } = {},
): Promise<AdminSettings> {
  await requireAdmin(request);
  const heroFiles = uploads.heroImages ?? [];
  const iconFiles = uploads.whyOxIcons ?? [];
  const hasFiles =
    Boolean(uploads.logoImage) ||
    Boolean(uploads.whyOxImage) ||
    heroFiles.length > 0 ||
    iconFiles.length > 0;
  if (!hasFiles) {
    return api<AdminSettings>(request, "/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    });
  }
  const fd = new FormData();
  fd.append("data", JSON.stringify(body));
  if (uploads.logoImage) {
    fd.append("logoImage", uploads.logoImage);
  }
  if (uploads.whyOxImage) {
    fd.append("whyOxImage", uploads.whyOxImage);
  }
  for (const file of heroFiles) {
    fd.append("heroImages", file);
  }
  for (const file of iconFiles) {
    fd.append("whyOxIcons", file);
  }
  return api<AdminSettings>(request, "/api/admin/settings", {
    method: "PUT",
    body: fd,
  });
}
