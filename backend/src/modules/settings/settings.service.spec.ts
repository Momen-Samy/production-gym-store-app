import { EventEmitter } from "node:events";
import { buildReturnPolicy } from "../../common/constants/return-policy";
import { STORAGE_EVENTS } from "../../common/events/emitter";
import { DEFAULT_SETTINGS } from "./settings.dto";
import type { SettingsRepository } from "./settings.repository";
import { type SettingsImageUploader, SettingsService } from "./settings.service";

jest.mock("../../config/database", () => ({ db: {} }));
jest.mock("../../config/r2", () => ({
  r2Client: {},
  r2Config: { bucketName: "test-bucket", publicBaseUrl: "https://cdn.example.com" },
}));

function makeRepo(stored: unknown = null): jest.Mocked<SettingsRepository> {
  return { read: jest.fn().mockResolvedValue(stored), write: jest.fn() };
}

function makeStorage(): jest.Mocked<SettingsImageUploader> {
  return {
    uploadImages: jest.fn(),
    deleteObjects: jest.fn().mockResolvedValue(undefined),
  };
}

describe("SettingsService", () => {
  it("returns the defaults when nothing is saved", async () => {
    const service = new SettingsService(makeRepo(), makeStorage(), new EventEmitter(), "https://cdn.example.com");
    await expect(service.getAdminSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it("fills missing fields with defaults and keeps saved social links", async () => {
    const service = new SettingsService(
      makeRepo({ socialLinks: [{ platform: "tiktok", url: "https://tiktok.com/@ox" }] }),
      makeStorage(),
      new EventEmitter(),
      "https://cdn.example.com",
    );
    const settings = await service.getAdminSettings();
    expect(settings.socialLinks).toEqual([{ platform: "tiktok", url: "https://tiktok.com/@ox" }]);
    expect(settings.exchangeWindowDays).toBe(DEFAULT_SETTINGS.exchangeWindowDays);
  });

  it("falls back to the defaults when the saved data no longer validates", async () => {
    const service = new SettingsService(
      makeRepo({ socialLinks: [{ platform: "myspace", url: "nope" }] }),
      makeStorage(),
      new EventEmitter(),
      "https://cdn.example.com",
    );
    await expect(service.getAdminSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it("hides the low-stock threshold from the public settings", async () => {
    const service = new SettingsService(
      makeRepo({ lowStockThreshold: 9 }),
      makeStorage(),
      new EventEmitter(),
      "https://cdn.example.com",
    );
    const settings = await service.getPublicSettings();
    expect(settings).not.toHaveProperty("lowStockThreshold");
  });

  it("saves the whole settings object", async () => {
    const repo = makeRepo();
    const service = new SettingsService(repo, makeStorage(), new EventEmitter(), "https://cdn.example.com");
    const next = { ...DEFAULT_SETTINGS, phone: "01000000000" };
    await expect(service.saveAdminSettings(next)).resolves.toEqual(next);
    expect(repo.write).toHaveBeenCalledWith(next);
  });

  it("uploads pending logo, whyOxImage, hero images, and whyOx icons and emits delete for removed R2 assets", async () => {
    const repo = makeRepo({
      ...DEFAULT_SETTINGS,
      logoUrl: "https://cdn.example.com/settings/old-logo.svg",
      whyOxImage: "https://cdn.example.com/settings/old-whyox.webp",
      heroImages: ["https://cdn.example.com/settings/old-hero.webp"],
      whyOxItems: [
        {
          iconUrl: "https://cdn.example.com/settings/old-icon.svg",
          title: "Old",
          description: "Old desc",
        },
      ],
    });
    const storage = makeStorage();
    storage.uploadImages
      .mockResolvedValueOnce([{ key: "settings/new-logo.svg", url: "https://cdn.example.com/settings/new-logo.svg" }])
      .mockResolvedValueOnce([{ key: "settings/new-whyox.webp", url: "https://cdn.example.com/settings/new-whyox.webp" }])
      .mockResolvedValueOnce([{ key: "settings/new-hero.webp", url: "https://cdn.example.com/settings/new-hero.webp" }])
      .mockResolvedValueOnce([{ key: "settings/new-icon.svg", url: "https://cdn.example.com/settings/new-icon.svg" }]);
    const events = new EventEmitter();
    const deleted: unknown[] = [];
    events.on(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, (payload) => deleted.push(payload));

    const service = new SettingsService(repo, storage, events, "https://cdn.example.com");
    const saved = await service.saveAdminSettings(
      {
        ...DEFAULT_SETTINGS,
        logoUrl: "pending:0",
        whyOxImage: "pending:0",
        heroImages: ["pending:0"],
        whyOxItems: [{ iconUrl: "pending:0", title: "Durable", description: "Built to last" }],
        returnPolicyText: "Custom return policy",
        exchangePolicyText: "Custom exchange policy",
      },
      {
        logoImage: { buffer: Buffer.from("<svg></svg>"), mimetype: "image/svg+xml" },
        whyOxImage: { buffer: Buffer.from("whyox"), mimetype: "image/jpeg" },
        heroImages: [{ buffer: Buffer.from("hero"), mimetype: "image/jpeg" }],
        whyOxIcons: [{ buffer: Buffer.from("<svg></svg>"), mimetype: "image/svg+xml" }],
      },
    );

    expect(saved.logoUrl).toBe("https://cdn.example.com/settings/new-logo.svg");
    expect(saved.whyOxImage).toBe("https://cdn.example.com/settings/new-whyox.webp");
    expect(saved.heroImages).toEqual(["https://cdn.example.com/settings/new-hero.webp"]);
    expect(saved.whyOxItems).toEqual([
      {
        iconUrl: "https://cdn.example.com/settings/new-icon.svg",
        title: "Durable",
        description: "Built to last",
      },
    ]);
    expect(deleted).toEqual([
      {
        keys: [
          "settings/old-logo.svg",
          "settings/old-whyox.webp",
          "settings/old-hero.webp",
          "settings/old-icon.svg",
        ],
        context: "settings.saveAdminSettings",
      },
    ]);
    expect(buildReturnPolicy(saved)).toEqual([
      { name: "return", value: "Custom return policy" },
      { name: "Exchange", value: "Custom exchange policy" },
    ]);
  });
});
