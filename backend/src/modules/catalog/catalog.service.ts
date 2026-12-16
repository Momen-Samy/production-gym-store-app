import type { EventEmitter } from "node:events";
import {
  buildReturnPolicy,
  type ReturnPolicyItem,
  type ReturnPolicySettings,
} from "../../common/constants/return-policy";
import {
  AppError,
  BadRequestError,
  NotFoundError,
} from "../../common/errors/app-error";
import { emitter, STORAGE_EVENTS } from "../../common/events/emitter";
import "../../common/events/storage.consumer";
import {
  r2StorageService,
  type ImageFileInput,
  type StorageService,
  type UploadedImage,
} from "../../common/services/r2-storage.service";
import type { SessionUser } from "../../common/types/express";
import type {
  BundleCreateDto,
  BundleDetails,
  BundleDetailsRow,
  BundleListItem,
  BundleUpdateDto,
  CatalogImage,
  DeleteProductResult,
  ImagePositionInput,
  ProductCreateDto,
  ProductDetails,
  ProductDetailsRow,
  ProductListItem,
  ProductUpdateDto,
} from "./catalog.dto";
import {
  catalogRepository,
  type CatalogRepository,
} from "./catalog.repository";
import { settingsService } from "../settings/settings.service";

export type ImageUploader = Pick<StorageService, "uploadImages">;
export type ReturnPolicySettingsLoader = () => Promise<ReturnPolicySettings>;

const loadReturnPolicySettings: ReturnPolicySettingsLoader = () =>
  settingsService.getPublicSettings();

export class ImageUploadError extends AppError {
  constructor() {
    super(
      "Couldn't upload the images. Nothing was saved; try again.",
      502,
      "IMAGE_UPLOAD_FAILED",
    );
  }
}

interface PreparedImageUpdate {
  removeImageIds: number[];
  keysToDelete: string[];
}

export class CatalogService {
  constructor(
    private readonly catalogRepository: CatalogRepository,
    private readonly eventEmitter: Pick<EventEmitter, "emit"> = emitter,
    private readonly imageUploader: ImageUploader = r2StorageService,
    private readonly loadPolicySettings: ReturnPolicySettingsLoader = loadReturnPolicySettings,
  ) {}

  private async returnPolicy(): Promise<ReturnPolicyItem[]> {
    return buildReturnPolicy(await this.loadPolicySettings());
  }

  private assertValidDiscountPrice(
    price: number,
    priceAfterDiscount: number | null,
  ): void {
    if (priceAfterDiscount !== null && priceAfterDiscount >= price) {
      throw new BadRequestError(
        "Discounted price must be less than price",
        "INVALID_DISCOUNT_PRICE",
      );
    }
  }

  private async ensureVariantsExist(variantIds: string[]): Promise<string[]> {
    const uniqueVariantIds = [...new Set(variantIds)];
    const existingVariants =
      await this.catalogRepository.getVariantsByIds(uniqueVariantIds);

    if (existingVariants.length !== uniqueVariantIds.length) {
      throw new NotFoundError(
        "One or more product variants not found",
        "VARIANT_NOT_FOUND",
      );
    }

    return uniqueVariantIds;
  }

  /** Uploads before anything is saved, so a failed upload leaves the catalog unchanged. */
  private async uploadImages(
    entityType: "product" | "bundle",
    files: ImageFileInput[],
  ): Promise<UploadedImage[]> {
    if (files.length === 0) {
      return [];
    }
    try {
      return await this.imageUploader.uploadImages(
        files,
        entityType === "product" ? "products" : "bundles",
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      console.error(`[CatalogService] ${entityType} image upload failed:`, error);
      throw new ImageUploadError();
    }
  }

  private async attachImages(
    entityType: "product" | "bundle",
    entityId: string,
    uploaded: UploadedImage[],
  ): Promise<void> {
    if (uploaded.length === 0) {
      return;
    }
    const keys = uploaded.map((img) => img.key);
    let attached: boolean;
    try {
      attached =
        entityType === "product"
          ? await this.catalogRepository.addProductImages(entityId, uploaded)
          : await this.catalogRepository.addBundleImages(entityId, uploaded);
    } catch (error) {
      this.requestImageDeletion(keys, `${entityType} attach rollback`);
      throw error;
    }
    if (!attached) {
      this.requestImageDeletion(keys, `${entityType} missing entity rollback`);
      throw new NotFoundError(
        entityType === "product" ? "Product not found" : "Bundle not found",
        entityType === "product" ? "PRODUCT_NOT_FOUND" : "BUNDLE_NOT_FOUND",
      );
    }
  }

  private async withUploadedImages<T>(
    uploaded: UploadedImage[],
    save: () => Promise<T>,
  ): Promise<T> {
    try {
      return await save();
    } catch (error) {
      this.requestImageDeletion(
        uploaded.map((img) => img.key),
        "save failed rollback",
      );
      throw error;
    }
  }

  private requestImageDeletion(keys: string[], context: string): void {
    if (keys.length === 0) {
      return;
    }
    this.eventEmitter.emit(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, {
      keys,
      context,
    });
  }

  private prepareImageUpdate(
    existingImages: CatalogImage[],
    removeImageIds: number[] | undefined,
    imagePositions: ImagePositionInput[] | undefined,
    entityName: "product" | "bundle",
  ): PreparedImageUpdate {
    const existingById = new Map<number, CatalogImage>(
      existingImages.map((img) => [img.imageId, img]),
    );

    const uniqueRemoveIds = [...new Set(removeImageIds ?? [])];
    const removeSet = new Set(uniqueRemoveIds);
    const keysToDelete: string[] = [];

    for (const imageId of uniqueRemoveIds) {
      const existingImg = existingById.get(imageId);
      if (!existingImg) {
        throw new BadRequestError(
          `Image ${imageId} does not belong to this ${entityName}`,
          "INVALID_IMAGE_ID",
        );
      }
      keysToDelete.push(existingImg.key);
    }

    for (const item of imagePositions ?? []) {
      if (!existingById.has(item.imageId)) {
        throw new BadRequestError(
          `Image ${item.imageId} does not belong to this ${entityName}`,
          "INVALID_IMAGE_ID",
        );
      }
      if (removeSet.has(item.imageId)) {
        throw new BadRequestError(
          `Cannot reorder image ${item.imageId} because it is marked for removal`,
          "CONFLICTING_IMAGE_UPDATE",
        );
      }
    }

    return {
      removeImageIds: uniqueRemoveIds,
      keysToDelete,
    };
  }

  private hasProductDbUpdateChanges(dto: ProductUpdateDto): boolean {
    return (
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.price !== undefined ||
      dto.priceAfterDiscount !== undefined ||
      dto.collection !== undefined ||
      dto.variants !== undefined ||
      dto.isActive !== undefined ||
      (dto.removeImageIds !== undefined && dto.removeImageIds.length > 0) ||
      (dto.imagePositions !== undefined && dto.imagePositions.length > 0)
    );
  }

  private hasProductUpdateChanges(
    dto: ProductUpdateDto,
    files: ImageFileInput[],
  ): boolean {
    return this.hasProductDbUpdateChanges(dto) || files.length > 0;
  }

  private hasBundleDbUpdateChanges(dto: BundleUpdateDto): boolean {
    return (
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.price !== undefined ||
      dto.priceAfterDiscount !== undefined ||
      dto.collection !== undefined ||
      dto.isActive !== undefined ||
      dto.variantIds !== undefined ||
      (dto.removeImageIds !== undefined && dto.removeImageIds.length > 0) ||
      (dto.imagePositions !== undefined && dto.imagePositions.length > 0)
    );
  }

  private hasBundleUpdateChanges(
    dto: BundleUpdateDto,
    files: ImageFileInput[],
  ): boolean {
    return this.hasBundleDbUpdateChanges(dto) || files.length > 0;
  }

  // ___products___

  public async getProducts(
    user: SessionUser | undefined,
    limit?: number,
  ): Promise<ProductListItem[]> {
    const products = await this.catalogRepository.getAllProducts();
    if (user?.role === "admin") {
      return limit !== undefined ? products.slice(0, limit) : products;
    }
    const active = products.filter((product) => product.isActive);
    return limit !== undefined ? active.slice(0, limit) : active;
  }

  public async getProductById(
    productId: string,
    user: SessionUser | undefined,
  ): Promise<ProductDetails> {
    const product = await this.catalogRepository.getProductById(productId);
    if (!product || (!product.isActive && user?.role !== "admin")) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }
    const isAdmin = user?.role === "admin";
    const { isActive, variants, ...rest } = product;
    const visibleVariants = isAdmin
      ? variants
      : variants.filter((v) => v.isActive);
    return {
      ...rest,
      ...(isAdmin ? { isActive } : {}),
      variants: visibleVariants,
      returnPolicy: await this.returnPolicy(),
    };
  }

  public async createProduct(
    dto: ProductCreateDto,
    files: ImageFileInput[] = [],
  ): Promise<ProductDetailsRow> {
    const uploaded = await this.uploadImages("product", files);
    const created = await this.withUploadedImages(uploaded, () =>
      this.catalogRepository.createProduct(dto),
    );
    if (uploaded.length === 0) {
      return created;
    }
    await this.attachImages("product", created.productId, uploaded);
    return (await this.catalogRepository.getProductById(created.productId)) ?? created;
  }

  public async updateProduct(
    productId: string,
    dto: ProductUpdateDto,
    files: ImageFileInput[] = [],
  ): Promise<ProductDetailsRow> {
    if (!this.hasProductUpdateChanges(dto, files)) {
      throw new BadRequestError(
        "At least one field or image must be provided for update",
        "EMPTY_UPDATE",
      );
    }

    const existing = await this.catalogRepository.getProductById(productId);
    if (!existing) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }

    const effectivePrice = dto.price ?? existing.price;
    const effectiveDiscount =
      dto.priceAfterDiscount !== undefined
        ? dto.priceAfterDiscount
        : existing.priceAfterDiscount;

    this.assertValidDiscountPrice(effectivePrice, effectiveDiscount);

    const imagePlan = this.prepareImageUpdate(
      existing.images,
      dto.removeImageIds,
      dto.imagePositions,
      "product",
    );

    const uploaded = await this.uploadImages("product", files);

    let result = existing;
    if (this.hasProductDbUpdateChanges(dto)) {
      const updated = await this.withUploadedImages(uploaded, () =>
        this.catalogRepository.updateProduct(productId, {
          ...dto,
          removeImageIds: imagePlan.removeImageIds,
        }),
      );

      if (!updated) {
        this.requestImageDeletion(
          uploaded.map((img) => img.key),
          "updateProduct missing product",
        );
        throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
      }

      this.requestImageDeletion(
        imagePlan.keysToDelete,
        "updateProduct cleanup",
      );
      result = updated;
    }

    if (uploaded.length === 0) {
      return result;
    }
    await this.attachImages("product", productId, uploaded);
    return (await this.catalogRepository.getProductById(productId)) ?? result;
  }

  public async deleteProduct(productId: string): Promise<DeleteProductResult> {
    const result = await this.catalogRepository.deleteProduct(productId);
    if (!result) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }
    if (result.mode === "hard") {
      this.requestImageDeletion(
        result.imageKeysToDelete,
        "deleteProduct cleanup",
      );
    }
    return {
      product: result.product,
      mode: result.mode,
    };
  }

  // ___bundles___

  public async getBundles(
    user: SessionUser | undefined,
    limit?: number,
  ): Promise<BundleListItem[]> {
    const bundles = await this.catalogRepository.getAllBundles();
    if (user?.role === "admin") {
      return limit !== undefined ? bundles.slice(0, limit) : bundles;
    }
    const active = bundles.filter((bundle) => bundle.isActive);
    return limit !== undefined ? active.slice(0, limit) : active;
  }

  public async getBundleById(
    bundleId: string,
    user: SessionUser | undefined,
  ): Promise<BundleDetails> {
    const bundle = await this.catalogRepository.getBundleById(bundleId, {
      includeProductImages: true,
    });
    if (!bundle || (!bundle.isActive && user?.role !== "admin")) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }
    const isAdmin = user?.role === "admin";
    const { isActive, ...rest } = bundle;
    return {
      ...rest,
      ...(isAdmin ? { isActive } : {}),
      returnPolicy: await this.returnPolicy(),
    };
  }

  public async createBundle(
    dto: BundleCreateDto,
    files: ImageFileInput[] = [],
  ): Promise<BundleDetailsRow> {
    const uniqueVariantIds = await this.ensureVariantsExist(dto.variantIds);

    const uploaded = await this.uploadImages("bundle", files);
    const created = await this.withUploadedImages(uploaded, () =>
      this.catalogRepository.createBundle({
        ...dto,
        variantIds: uniqueVariantIds,
      }),
    );
    if (uploaded.length === 0) {
      return created;
    }
    await this.attachImages("bundle", created.bundleId, uploaded);
    return (await this.catalogRepository.getBundleById(created.bundleId)) ?? created;
  }

  public async updateBundle(
    bundleId: string,
    dto: BundleUpdateDto,
    files: ImageFileInput[] = [],
  ): Promise<BundleDetailsRow> {
    if (!this.hasBundleUpdateChanges(dto, files)) {
      throw new BadRequestError(
        "At least one field or image must be provided for update",
        "EMPTY_UPDATE",
      );
    }

    const existing = await this.catalogRepository.getBundleById(bundleId);
    if (!existing) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }

    const effectivePrice = dto.price ?? existing.price;
    const effectiveDiscount =
      dto.priceAfterDiscount !== undefined
        ? dto.priceAfterDiscount
        : existing.priceAfterDiscount;

    this.assertValidDiscountPrice(effectivePrice, effectiveDiscount);

    let normalizedVariantIds: string[] | undefined;
    if (dto.variantIds !== undefined) {
      normalizedVariantIds = await this.ensureVariantsExist(dto.variantIds);
    }

    const imagePlan = this.prepareImageUpdate(
      existing.images,
      dto.removeImageIds,
      dto.imagePositions,
      "bundle",
    );

    const effectiveRemoveIds = [...imagePlan.removeImageIds];
    const effectiveKeysToDelete = [...imagePlan.keysToDelete];
    if (files.length > 0) {
      const removeSet = new Set(effectiveRemoveIds);
      for (const img of existing.images) {
        if (!removeSet.has(img.imageId)) {
          effectiveRemoveIds.push(img.imageId);
          effectiveKeysToDelete.push(img.key);
        }
      }
    }

    const uploaded = await this.uploadImages("bundle", files);

    let result = existing;
    if (this.hasBundleDbUpdateChanges(dto) || effectiveRemoveIds.length > 0) {
      const updated = await this.withUploadedImages(uploaded, () =>
        this.catalogRepository.updateBundle(bundleId, {
          ...dto,
          ...(normalizedVariantIds !== undefined
            ? { variantIds: normalizedVariantIds }
            : {}),
          removeImageIds: effectiveRemoveIds,
        }),
      );

      if (!updated) {
        this.requestImageDeletion(
          uploaded.map((img) => img.key),
          "updateBundle missing bundle",
        );
        throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
      }

      this.requestImageDeletion(effectiveKeysToDelete, "updateBundle cleanup");
      result = updated;
    }

    if (uploaded.length === 0) {
      return result;
    }
    await this.attachImages("bundle", bundleId, uploaded);
    return (await this.catalogRepository.getBundleById(bundleId)) ?? result;
  }

  public async deleteBundle(bundleId: string): Promise<BundleDetailsRow> {
    const existing = await this.catalogRepository.getBundleById(bundleId);
    if (!existing || !existing.isActive) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }
    const updated = await this.catalogRepository.updateBundle(bundleId, {
      isActive: false,
    });
    if (!updated) {
      throw new NotFoundError("Bundle not found", "BUNDLE_NOT_FOUND");
    }
    return updated;
  }
}

export const catalogService = new CatalogService(catalogRepository, emitter);
