import type { EventEmitter } from "node:events";
import { AppError, BadRequestError } from "../../common/errors/app-error";
import { emitter, STORAGE_EVENTS } from "../../common/events/emitter";
import {
  type ImageFileInput,
  r2StorageService,
  type StorageService,
} from "../../common/services/r2-storage.service";
import { r2Config } from "../../config/r2";
import {
  type AdminSettings,
  type AdminSettingsUploadInput,
  adminSettingsInput,
  DEFAULT_SETTINGS,
  type PublicSettings,
} from "./settings.dto";
import {
  PostgresSettingsRepository,
  type SettingsRepository,
} from "./settings.repository";

export type SettingsImageUploader = Pick<StorageService, "uploadImages" | "deleteObjects">;

export interface SettingsImageUploads {
  logoImage?: ImageFileInput;
  whyOxImage?: ImageFileInput;
  heroImages?: ImageFileInput[];
  whyOxIcons?: ImageFileInput[];
}

function extractSettingsR2Keys(settings: AdminSettings, publicBaseUrl: string): string[] {
  const prefix = `${publicBaseUrl.replace(/\/$/, "")}/`;
  const urls = [
    ...(settings.logoUrl ? [settings.logoUrl] : []),
    ...(settings.whyOxImage ? [settings.whyOxImage] : []),
    ...settings.heroImages,
    ...settings.whyOxItems.map((item) => item.iconUrl),
  ];
  const keys: string[] = [];
  for (const url of urls) {
    if (url.startsWith(prefix)) {
      const key = url.slice(prefix.length);
      if (key.startsWith("settings/")) {
        keys.push(key);
      }
    }
  }
  return keys;
}

function resolvePendingUrl(
  value: string,
  uploadedUrls: string[],
  fieldName: string,
): string {
  const match = /^pending:(\d+)$/.exec(value);
  if (!match) return value;
  const index = Number(match[1]);
  const url = uploadedUrls[index];
  if (!url) {
    throw new BadRequestError(`Missing uploaded image for ${fieldName}`, "VALIDATION_ERROR");
  }
  return url;
}

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly storage: SettingsImageUploader = r2StorageService,
    private readonly eventEmitter: Pick<EventEmitter, "emit"> = emitter,
    private readonly publicBaseUrl: string = r2Config.publicBaseUrl,
  ) {}

  async getAdminSettings(): Promise<AdminSettings> {
    const stored = await this.repo.read();
    if (!stored || typeof stored !== "object") {
      return { ...DEFAULT_SETTINGS };
    }
    const merged = { ...DEFAULT_SETTINGS, ...(stored as Partial<AdminSettings>) };
    const parsed = adminSettingsInput.safeParse(merged);
    return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
  }

  async getPublicSettings(): Promise<PublicSettings> {
    const { lowStockThreshold: _hidden, ...publicSettings } = await this.getAdminSettings();
    return publicSettings;
  }

  async saveAdminSettings(
    settings: AdminSettingsUploadInput,
    uploads: SettingsImageUploads = {},
  ): Promise<AdminSettings> {
    const previous = await this.getAdminSettings();
    const logoFiles = uploads.logoImage ? [uploads.logoImage] : [];
    const whyOxImageFiles = uploads.whyOxImage ? [uploads.whyOxImage] : [];
    const heroFiles = uploads.heroImages ?? [];
    const iconFiles = uploads.whyOxIcons ?? [];

    const uploadedKeys: string[] = [];
    let uploadedLogoUrls: string[] = [];
    let uploadedWhyOxImageUrls: string[] = [];
    let uploadedHeroUrls: string[] = [];
    let uploadedIconUrls: string[] = [];

    try {
      if (logoFiles.length > 0) {
        const res = await this.storage.uploadImages(logoFiles, "settings");
        uploadedLogoUrls = res.map((r) => r.url);
        uploadedKeys.push(...res.map((r) => r.key));
      }
      if (whyOxImageFiles.length > 0) {
        const res = await this.storage.uploadImages(whyOxImageFiles, "settings");
        uploadedWhyOxImageUrls = res.map((r) => r.url);
        uploadedKeys.push(...res.map((r) => r.key));
      }
      if (heroFiles.length > 0) {
        const res = await this.storage.uploadImages(heroFiles, "settings");
        uploadedHeroUrls = res.map((r) => r.url);
        uploadedKeys.push(...res.map((r) => r.key));
      }
      if (iconFiles.length > 0) {
        const res = await this.storage.uploadImages(iconFiles, "settings");
        uploadedIconUrls = res.map((r) => r.url);
        uploadedKeys.push(...res.map((r) => r.key));
      }
    } catch (error) {
      if (uploadedKeys.length > 0) {
        await this.storage.deleteObjects(uploadedKeys).catch(() => {});
      }
      if (error instanceof AppError) throw error;
      throw new AppError(
        "Couldn't upload the images. Nothing was saved; try again.",
        502,
        "IMAGE_UPLOAD_FAILED",
      );
    }

    let resolved: AdminSettings;
    try {
      const candidate = {
        ...settings,
        logoUrl: settings.logoUrl
          ? resolvePendingUrl(settings.logoUrl, uploadedLogoUrls, "logoUrl")
          : null,
        whyOxImage: settings.whyOxImage
          ? resolvePendingUrl(settings.whyOxImage, uploadedWhyOxImageUrls, "whyOxImage")
          : null,
        heroImages: settings.heroImages.map((url) =>
          resolvePendingUrl(url, uploadedHeroUrls, "heroImages"),
        ),
        whyOxItems: settings.whyOxItems.map((item) => ({
          ...item,
          iconUrl: resolvePendingUrl(item.iconUrl, uploadedIconUrls, "whyOxItems"),
        })),
      };
      resolved = adminSettingsInput.parse(candidate);
      await this.repo.write(resolved);
    } catch (error) {
      if (uploadedKeys.length > 0) {
        await this.storage.deleteObjects(uploadedKeys).catch(() => {});
      }
      throw error;
    }

    const oldKeys = extractSettingsR2Keys(previous, this.publicBaseUrl);
    const newKeySet = new Set(extractSettingsR2Keys(resolved, this.publicBaseUrl));
    const removedKeys = oldKeys.filter((key) => !newKeySet.has(key));
    if (removedKeys.length > 0) {
      this.eventEmitter.emit(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, {
        keys: removedKeys,
        context: "settings.saveAdminSettings",
      });
    }

    return resolved;
  }
}

export const settingsService = new SettingsService(new PostgresSettingsRepository());
