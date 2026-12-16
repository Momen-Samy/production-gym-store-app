import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer, { type FileFilterCallback } from "multer";
import { BadRequestError } from "../errors/app-error";
import type { ImageFileInput } from "../services/r2-storage.service";

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGES_PER_REQUEST = 10;
export const MAX_BUNDLE_IMAGES_PER_REQUEST = 1;
export const MAX_HERO_IMAGES_PER_REQUEST = 10;
export const MAX_WHY_OX_ICONS_PER_REQUEST = 4;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_SETTINGS_ICON_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  "image/svg+xml",
]);

function imageFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    cb(
      new BadRequestError(
        "Only JPEG, PNG, WebP, and AVIF images are allowed",
        "INVALID_IMAGE_TYPE",
      ),
    );
    return;
  }
  cb(null, true);
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_IMAGES_PER_REQUEST,
  },
  fileFilter: imageFileFilter,
});

export const uploadCatalogImages: RequestHandler = imageUpload.array(
  "images",
  MAX_IMAGES_PER_REQUEST,
);

const bundleImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_BUNDLE_IMAGES_PER_REQUEST,
  },
  fileFilter: imageFileFilter,
});

export const uploadBundleImage: RequestHandler = bundleImageUpload.array(
  "images",
  MAX_BUNDLE_IMAGES_PER_REQUEST,
);

function settingsImageFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void {
  const allowsSvg = file.fieldname === "whyOxIcons" || file.fieldname === "logoImage";
  const allowed = allowsSvg ? ALLOWED_SETTINGS_ICON_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
  if (!allowed.has(file.mimetype)) {
    cb(
      new BadRequestError(
        allowsSvg
          ? "Only JPEG, PNG, WebP, AVIF, and SVG images are allowed"
          : "Only JPEG, PNG, WebP, and AVIF images are allowed",
        "INVALID_IMAGE_TYPE",
      ),
    );
    return;
  }
  cb(null, true);
}

const settingsImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_HERO_IMAGES_PER_REQUEST + MAX_WHY_OX_ICONS_PER_REQUEST + 2,
  },
  fileFilter: settingsImageFileFilter,
});

export const uploadSettingsImages: RequestHandler = settingsImageUpload.fields([
  { name: "logoImage", maxCount: 1 },
  { name: "whyOxImage", maxCount: 1 },
  { name: "heroImages", maxCount: MAX_HERO_IMAGES_PER_REQUEST },
  { name: "whyOxIcons", maxCount: MAX_WHY_OX_ICONS_PER_REQUEST },
]);

export function getUploadedSettingsImages(req: Request): {
  logoImage?: ImageFileInput;
  whyOxImage?: ImageFileInput;
  heroImages: ImageFileInput[];
  whyOxIcons: ImageFileInput[];
} {
  const files = req.files;
  if (!files || Array.isArray(files)) {
    return { heroImages: [], whyOxIcons: [] };
  }
  const mapFiles = (list?: Express.Multer.File[]): ImageFileInput[] =>
    (list ?? []).map((file) => ({
      buffer: file.buffer,
      originalname: file.originalname,
      mimetype: file.mimetype,
    }));
  const [logoImage] = mapFiles(files.logoImage);
  const [whyOxImage] = mapFiles(files.whyOxImage);
  return {
    ...(logoImage ? { logoImage } : {}),
    ...(whyOxImage ? { whyOxImage } : {}),
    heroImages: mapFiles(files.heroImages),
    whyOxIcons: mapFiles(files.whyOxIcons),
  };
}

export const parseMultipartData: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!req.is("multipart/form-data")) {
    next();
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const rawData = body?.data;

  // Allows PUT requests that only upload new images with no JSON data field
  if (
    rawData === undefined ||
    (typeof rawData === "string" && rawData.trim() === "")
  ) {
    req.body = {};
    next();
    return;
  }

  if (typeof rawData !== "string") {
    next(
      new BadRequestError(
        "Multipart field 'data' must be a JSON string",
        "INVALID_MULTIPART_DATA",
      ),
    );
    return;
  }

  try {
    const parsed: unknown = JSON.parse(rawData);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      next(
        new BadRequestError(
          "Multipart field 'data' must be a JSON object",
          "INVALID_MULTIPART_DATA",
        ),
      );
      return;
    }

    req.body = parsed;
    next();
  } catch (err) {
    const detail = err instanceof Error ? `: ${err.message}` : "";
    next(
      new BadRequestError(
        `Multipart field 'data' must contain valid JSON${detail}`,
        "INVALID_MULTIPART_DATA",
      ),
    );
  }
};

export function getUploadedImages(req: Request): ImageFileInput[] {
  if (!Array.isArray(req.files)) {
    return [];
  }
  return req.files.map((file) => ({
    buffer: file.buffer,
    originalname: file.originalname,
  }));
}
