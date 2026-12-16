import { randomUUID } from "node:crypto";
import {
  DeleteObjectsCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import sharp from "sharp";
import { r2Client, r2Config } from "../../config/r2";
import { BadRequestError } from "../errors/app-error";

export type ImageFolder = "products" | "bundles" | "settings";

export interface UploadedImage {
  key: string;
  url: string;
}

export interface ImageFileInput {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
}

export interface StorageService {
  uploadImage(
    file: ImageFileInput,
    folder: ImageFolder,
  ): Promise<UploadedImage>;
  uploadImages(
    files: ImageFileInput[],
    folder: ImageFolder,
  ): Promise<UploadedImage[]>;
  deleteObjects(keys: string[]): Promise<void>;
  buildPublicUrl(key: string): string;
}

const MAX_IMAGE_WIDTH = 1600;
const WEBP_QUALITY = 82;
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const MAX_DELETE_BATCH_SIZE = 1000;

export class R2StorageService implements StorageService {
  constructor(
    private readonly client: S3Client,
    private readonly bucketName: string,
    private readonly publicBaseUrl: string,
  ) {}

  public buildPublicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key}`;
  }

  private async optimizeToWebp(buffer: Buffer): Promise<Buffer> {
    try {
      return await sharp(buffer, { failOn: "error" })
        .rotate()
        .resize({
          width: MAX_IMAGE_WIDTH,
          withoutEnlargement: true,
        })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
    } catch {
      throw new BadRequestError(
        "Invalid or unsupported image file",
        "INVALID_IMAGE_FILE",
      );
    }
  }

  private async putWebpBuffer(
    webpBuffer: Buffer,
    folder: ImageFolder,
  ): Promise<UploadedImage> {
    const key = `${folder}/${randomUUID()}.webp`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: webpBuffer,
        ContentType: "image/webp",
        CacheControl: CACHE_CONTROL,
      }),
    );

    return {
      key,
      url: this.buildPublicUrl(key),
    };
  }

  private async putSvgBuffer(
    svgBuffer: Buffer,
    folder: ImageFolder,
  ): Promise<UploadedImage> {
    const text = svgBuffer.toString("utf8").trimStart();
    if (!text.startsWith("<svg") && !text.startsWith("<?xml")) {
      throw new BadRequestError(
        "Invalid SVG image file",
        "INVALID_IMAGE_FILE",
      );
    }

    const key = `${folder}/${randomUUID()}.svg`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: svgBuffer,
        ContentType: "image/svg+xml",
        CacheControl: CACHE_CONTROL,
      }),
    );

    return {
      key,
      url: this.buildPublicUrl(key),
    };
  }

  public async uploadImage(
    file: ImageFileInput,
    folder: ImageFolder,
  ): Promise<UploadedImage> {
    if (file.mimetype === "image/svg+xml") {
      return this.putSvgBuffer(file.buffer, folder);
    }
    const webpBuffer = await this.optimizeToWebp(file.buffer);
    return this.putWebpBuffer(webpBuffer, folder);
  }

  public async uploadImages(
    files: ImageFileInput[],
    folder: ImageFolder,
  ): Promise<UploadedImage[]> {
    if (files.length === 0) {
      return [];
    }

    const prepared = await Promise.all(
      files.map(async (file) => {
        if (file.mimetype === "image/svg+xml") {
          const text = file.buffer.toString("utf8").trimStart();
          if (!text.startsWith("<svg") && !text.startsWith("<?xml")) {
            throw new BadRequestError(
              "Invalid SVG image file",
              "INVALID_IMAGE_FILE",
            );
          }
          return { kind: "svg" as const, buffer: file.buffer };
        }
        return {
          kind: "webp" as const,
          buffer: await this.optimizeToWebp(file.buffer),
        };
      }),
    );

    const results = await Promise.allSettled(
      prepared.map((item) =>
        item.kind === "svg"
          ? this.putSvgBuffer(item.buffer, folder)
          : this.putWebpBuffer(item.buffer, folder),
      ),
    );

    const uploaded: UploadedImage[] = [];
    let firstError: unknown = null;

    for (const result of results) {
      if (result.status === "fulfilled") {
        uploaded.push(result.value);
      } else if (firstError === null) {
        firstError = result.reason;
      }
    }

    // 3. Roll back any partial uploads if one failed
    if (firstError !== null) {
      if (uploaded.length > 0) {
        await this.deleteObjects(uploaded.map((img) => img.key)).catch(
          (cleanupErr) => {
            console.error("Failed to clean up partial R2 uploads:", cleanupErr);
          },
        );
      }
      throw firstError;
    }

    return uploaded;
  }

  public async deleteObjects(keys: string[]): Promise<void> {
    const uniqueKeys = [...new Set(keys.filter((k) => k.trim().length > 0))];
    if (uniqueKeys.length === 0) {
      return;
    }

    for (let i = 0; i < uniqueKeys.length; i += MAX_DELETE_BATCH_SIZE) {
      const chunk = uniqueKeys.slice(i, i + MAX_DELETE_BATCH_SIZE);
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucketName,
          Delete: {
            Objects: chunk.map((Key) => ({ Key })),
            Quiet: true,
          },
        }),
      );
    }
  }
}

export const r2StorageService = new R2StorageService(
  r2Client,
  r2Config.bucketName,
  r2Config.publicBaseUrl,
);
