import { z } from "zod";

/**
 * Store settings.
 *
 * - `GET /api/settings`: public, everything except `lowStockThreshold`.
 * - `GET /api/admin/settings`: admin only.
 * - `PUT /api/admin/settings`: admin only; body is `AdminSettingsInput`, replaces all settings.
 *
 * `socialLinks` is the list of social accounts shown in the footer, in order.
 */
export const SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "x",
  "snapchat",
  "threads",
  "telegram",
  "website",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  snapchat: "Snapchat",
  threads: "Threads",
  telegram: "Telegram",
  website: "Website",
};

export const MAX_SOCIAL_LINKS = 10;
export const MAX_HERO_IMAGES = 10;
export const MAX_WHY_OX_ITEMS = 4;
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type SocialLink = { platform: SocialPlatform; url: string };
export type WhyOxItem = { iconUrl: string; title: string; description: string };

export type PublicSettings = {
  freeShippingThreshold: number | null;
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
  socialLinks: SocialLink[];
  show57357Banner: boolean;
  exchangeWindowDays: number;
  exchangeFee: number;
  maxOpenOrdersPerPhone: number;
  logoUrl: string | null;
  heroImages: string[];
  whyOxImage: string | null;
  whyOxItems: WhyOxItem[];
  returnPolicyText: string | null;
  exchangePolicyText: string | null;
};

export type AdminSettings = PublicSettings & {
  lowStockThreshold: number;
};

export const DEFAULT_SETTINGS: AdminSettings = {
  freeShippingThreshold: null,
  whatsappNumber: null,
  phone: null,
  email: null,
  socialLinks: [],
  show57357Banner: false,
  exchangeWindowDays: 14,
  exchangeFee: 12000,
  maxOpenOrdersPerPhone: 3,
  lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  logoUrl: null,
  heroImages: [],
  whyOxImage: null,
  whyOxItems: [],
  returnPolicyText: null,
  exchangePolicyText: null,
};

const emptyWhenNull = (value: unknown) => value ?? "";

const optionalNullableString = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v)),
);

const isHttpUrl = (v: string) =>
  /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v) && z.string().url().safeParse(v).success;

const isPendingUrl = (v: string) => /^pending:\d+$/.test(v);

const httpUrl = z
  .string()
  .trim()
  .refine(isHttpUrl, "Enter a full link starting with https://");

const optionalNullableHttpUrl = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://")
    .transform((v) => (v === "" ? null : v)),
);

const optionalNullableUploadUrl = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .refine(
      (v) => v === "" || isHttpUrl(v) || isPendingUrl(v),
      "Enter a full link starting with https://",
    )
    .transform((v) => (v === "" ? null : v)),
);

const optionalPolicyText = z.preprocess(
  emptyWhenNull,
  z
    .string()
    .trim()
    .max(1000, "Policy text is too long")
    .transform((v) => (v === "" ? null : v)),
);

export const socialLinkInput = z.object({
  platform: z.enum(SOCIAL_PLATFORMS, { error: "Pick a platform" }),
  url: httpUrl,
});

export const whyOxItemInput = z.object({
  iconUrl: z.preprocess(
    emptyWhenNull,
    z
      .string()
      .trim()
      .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://"),
  ),
  title: z.string().trim().min(1, "Enter a title").max(100, "Title is too long"),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description")
    .max(400, "Description is too long"),
});

const whyOxItemUploadInput = z.object({
  iconUrl: z.preprocess(
    emptyWhenNull,
    z
      .string()
      .trim()
      .refine(
        (v) => v === "" || isHttpUrl(v) || isPendingUrl(v),
        "Enter a full link starting with https://",
      ),
  ),
  title: z.string().trim().min(1, "Enter a title").max(100, "Title is too long"),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description")
    .max(400, "Description is too long"),
});

const baseSettingsFields = {
  freeShippingThreshold: z.number().int().min(0).nullable().default(null),
  whatsappNumber: optionalNullableString.default(null),
  phone: optionalNullableString.default(null),
  email: z
    .preprocess(
      emptyWhenNull,
      z
        .string()
        .trim()
        .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email")
        .transform((v) => (v === "" ? null : v)),
    )
    .default(null),
  socialLinks: z
    .array(socialLinkInput)
    .max(MAX_SOCIAL_LINKS, `At most ${MAX_SOCIAL_LINKS} social links`)
    .default([]),
  show57357Banner: z.boolean().default(false),
  exchangeWindowDays: z.number().int().min(0).max(365).default(14),
  exchangeFee: z.number().int().min(0).default(12000),
  maxOpenOrdersPerPhone: z.number().int().min(1).max(100).default(3),
  lowStockThreshold: z.number().int().min(0).max(1000).default(DEFAULT_LOW_STOCK_THRESHOLD),
  returnPolicyText: optionalPolicyText.default(null),
  exchangePolicyText: optionalPolicyText.default(null),
};

export const adminSettingsInput = z.object({
  ...baseSettingsFields,
  logoUrl: optionalNullableHttpUrl.default(null),
  whyOxImage: optionalNullableHttpUrl.default(null),
  heroImages: z
    .array(httpUrl)
    .max(MAX_HERO_IMAGES, `At most ${MAX_HERO_IMAGES} hero images`)
    .default([]),
  whyOxItems: z
    .array(whyOxItemInput)
    .max(MAX_WHY_OX_ITEMS, `At most ${MAX_WHY_OX_ITEMS} items`)
    .default([]),
});
export type AdminSettingsInput = z.input<typeof adminSettingsInput>;

export const adminSettingsUploadInput = z.object({
  ...baseSettingsFields,
  logoUrl: optionalNullableUploadUrl.default(null),
  whyOxImage: optionalNullableUploadUrl.default(null),
  heroImages: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (v) => isHttpUrl(v) || isPendingUrl(v),
          "Enter a full link starting with https://",
        ),
    )
    .max(MAX_HERO_IMAGES, `At most ${MAX_HERO_IMAGES} hero images`)
    .default([]),
  whyOxItems: z
    .array(whyOxItemUploadInput)
    .max(MAX_WHY_OX_ITEMS, `At most ${MAX_WHY_OX_ITEMS} items`)
    .default([]),
});
export type AdminSettingsUploadInput = z.output<typeof adminSettingsUploadInput>;
