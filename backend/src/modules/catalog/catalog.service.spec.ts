jest.mock("./catalog.repository", () => ({
  catalogRepository: {},
}));

jest.mock("../../common/events/storage.consumer", () => ({}));
jest.mock("../../common/services/r2-storage.service", () => ({
  r2StorageService: {},
}));
jest.mock("../settings/settings.service", () => ({ settingsService: {} }));

import type { EventEmitter } from "node:events";
import { buildReturnPolicy } from "../../common/constants/return-policy";
import { BadRequestError, NotFoundError } from "../../common/errors/app-error";
import { STORAGE_EVENTS } from "../../common/events/emitter";
import type {
  ImageFileInput,
  UploadedImage,
} from "../../common/services/r2-storage.service";
import type { SessionUser } from "../../common/types/express";
import {
  bundleCreateSchema,
  bundleUpdateSchema,
  idParamSchema,
  productCreateSchema,
  productUpdateSchema,
  type BundleDetailsRow,
  type BundleListItem,
  type ProductDetailsRow,
  type ProductListItem,
} from "./catalog.dto";
import type { CatalogRepository } from "./catalog.repository";
import { CatalogService } from "./catalog.service";

function makeRepoMock(): jest.Mocked<CatalogRepository> {
  return {
    getAllProducts: jest.fn(),
    getProductById: jest.fn(),
    getProductsByIds: jest.fn(),
    getVariantsByIds: jest.fn(),
    createProduct: jest.fn(),
    updateProduct: jest.fn(),
    deleteProduct: jest.fn(),
    addProductImages: jest.fn().mockResolvedValue(true),
    getAllBundles: jest.fn(),
    getBundleById: jest.fn(),
    createBundle: jest.fn(),
    updateBundle: jest.fn(),
    addBundleImages: jest.fn().mockResolvedValue(true),
  };
}

function makeEmitterMock(): jest.Mocked<Pick<EventEmitter, "emit">> {
  return {
    emit: jest.fn().mockReturnValue(true),
  };
}

function makeTestFile(name = "photo.jpg"): ImageFileInput {
  return {
    buffer: Buffer.from(`fake-${name}`),
    originalname: name,
  };
}

function makeUser(role: "user" | "admin" = "user"): SessionUser {
  return {
    id: "user-1",
    email: "user@test.com",
    name: "Test User",
    role,
  } as SessionUser;
}

const PROD_1 = "11111111-1111-4111-8111-111111111111";
const PROD_2 = "22222222-2222-4222-8222-222222222222";
const PROD_3 = "33333333-3333-4333-8333-333333333333";
const PROD_MISSING = "99999999-9999-4999-8999-999999999999";

const VAR_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const VAR_2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const VAR_3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
const VAR_MISSING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa999";

const BUNDLE_1 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const BUNDLE_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const BUNDLE_MISSING = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb999";

const sampleProductList: ProductListItem[] = [
  {
    productId: PROD_1,
    title: "Active Shirt",
    price: "500.00",
    priceAfterDiscount: "400.00",
    savedMoney: "100.00",
    collection: "unique",
    isActive: true,
    imageUrl: "https://example.com/1.jpg",
    rating: 4.5,
  stock: 5,
  },
  {
    productId: PROD_2,
    title: "Hidden Shorts",
    price: "300.00",
    priceAfterDiscount: null,
    savedMoney: null,
    collection: "legacy",
    isActive: false,
    imageUrl: null,
    rating: 0,
  stock: 5,
  },
];

const sampleProductDetails: ProductDetailsRow = {
  productId: PROD_1,
  title: "Active Shirt",
  description: "Breathable cotton",
  price: 500,
  priceAfterDiscount: 400,
  collection: "unique",
  isActive: true,
  variants: [
    {
      variantId: VAR_1,
      size: "medium",
      color: "black",
      stock: 10,
      isActive: true,
    },
  ],
  images: [
    {
      imageId: 10,
      key: "products/1.webp",
      url: "https://example.com/1.jpg",
      position: 1,
    },
  ],
  rating: 4.5,
};

const sampleBundleList: BundleListItem[] = [
  {
    bundleId: BUNDLE_1,
    title: "Starter Pack",
    price: "900.00",
    priceAfterDiscount: "750.00",
    savedMoney: "150.00",
    collection: "unique",
    isActive: true,
    imageUrl: "https://example.com/b1.jpg",
    rating: 5,
  stock: 5,
  },
  {
    bundleId: BUNDLE_2,
    title: "Archived Pack",
    price: "700.00",
    priceAfterDiscount: null,
    savedMoney: null,
    collection: "legacy",
    isActive: false,
    imageUrl: null,
    rating: 0,
  stock: 5,
  },
];

const sampleBundleDetails: BundleDetailsRow = {
  bundleId: BUNDLE_1,
  title: "Starter Pack",
  description: "Full kit",
  price: 900,
  priceAfterDiscount: 750,
  collection: "unique",
  isActive: true,
  bundleImage: {
    imageId: 20,
    key: "bundles/b1.webp",
    url: "https://example.com/b1.jpg",
    position: 1,
  },
  images: [
    {
      imageId: 20,
      key: "bundles/b1.webp",
      url: "https://example.com/b1.jpg",
      position: 1,
    },
  ],
  items: [
    {
      bundleItemId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      productId: PROD_1,
      productTitle: "Active Shirt",
      productImageUrl: "https://example.com/1.jpg",
      variantId: VAR_1,
      size: "medium",
      color: "black",
      stock: 10,
      isActive: true,
    },
  ],
  rating: 5,
};

describe("catalog DTO schemas", () => {
  describe("idParamSchema", () => {
    it("accepts valid UUID string and rejects invalid ids", () => {
      expect(idParamSchema.parse({ id: `  ${PROD_1}  ` })).toEqual({
        id: PROD_1,
      });
      expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "7" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);
    });
  });

  describe("productCreateSchema", () => {
    it("applies defaults, coerces numeric strings, trims title, and strips extra fields", () => {
      const parsed = productCreateSchema.parse({
        title: "  Gym Tee  ",
        price: "250.5",
        collection: "unique",
        extra: "ignored",
      });

      expect(parsed).toEqual({
        title: "Gym Tee",
        description: "",
        price: 250.5,
        priceAfterDiscount: null,
        collection: "unique",
        variants: [
          {
            size: "standard",
            color: "standard",
            stock: 0,
            isActive: true,
          },
        ],
        isActive: true,
      });
    });

    it("normalizes variant colors and rejects empty, blank, negative-stock, or duplicate variants", () => {
      const normalized = productCreateSchema.parse({
        title: "Gym Tee",
        price: 200,
        collection: "unique",
        variants: [
          { size: "medium", color: "  Black  ", stock: 5 },
          { size: "large", color: "NAVY" },
        ],
      });

      expect(normalized.variants).toEqual([
        { size: "medium", color: "black", stock: 5, isActive: true },
        { size: "large", color: "navy", stock: 0, isActive: true },
      ]);

      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          collection: "unique",
          variants: [],
        }).success,
      ).toBe(false);

      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          collection: "unique",
          variants: [{ size: "medium", color: "   ", stock: 1 }],
        }).success,
      ).toBe(false);

      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          collection: "unique",
          variants: [{ size: "medium", color: "black", stock: -1 }],
        }).success,
      ).toBe(false);

      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          collection: "unique",
          variants: [
            { size: "medium", color: "Black", stock: 5 },
            { size: "medium", color: "  black ", stock: 2 },
          ],
        }).success,
      ).toBe(false);
    });

    it("rejects discount equal to or greater than price", () => {
      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          priceAfterDiscount: 200,
          collection: "unique",
        }).success,
      ).toBe(false);

      expect(
        productCreateSchema.safeParse({
          title: "Gym Tee",
          price: 200,
          priceAfterDiscount: 250,
          collection: "legacy",
        }).success,
      ).toBe(false);
    });
  });

  describe("productUpdateSchema", () => {
    it("allows empty JSON object for file-only multipart updates and rejects invalid discount pair", () => {
      expect(productUpdateSchema.parse({})).toEqual({});
      expect(
        productUpdateSchema.safeParse({
          price: 100,
          priceAfterDiscount: 120,
        }).success,
      ).toBe(false);
    });

    it("validates removeImageIds and 1-based imagePositions without duplicate imageIds", () => {
      expect(
        productUpdateSchema.parse({
          removeImageIds: [1, 2],
          imagePositions: [
            { imageId: 3, position: 1 },
            { imageId: 4, position: 2 },
          ],
        }),
      ).toEqual({
        removeImageIds: [1, 2],
        imagePositions: [
          { imageId: 3, position: 1 },
          { imageId: 4, position: 2 },
        ],
      });

      expect(
        productUpdateSchema.safeParse({
          removeImageIds: [0],
        }).success,
      ).toBe(false);

      expect(
        productUpdateSchema.safeParse({
          imagePositions: [{ imageId: 3, position: 0 }],
        }).success,
      ).toBe(false);

      expect(
        productUpdateSchema.safeParse({
          imagePositions: [{ imageId: 3, position: -1 }],
        }).success,
      ).toBe(false);

      expect(
        productUpdateSchema.safeParse({
          imagePositions: [
            { imageId: 3, position: 1 },
            { imageId: 3, position: 2 },
          ],
        }).success,
      ).toBe(false);
    });

    it("accepts partial updates including clearing priceAfterDiscount", () => {
      expect(
        productUpdateSchema.parse({ priceAfterDiscount: null }),
      ).toEqual({ priceAfterDiscount: null });
    });

    it("rejects invalid variants on update and accepts valid normalized variants", () => {
      expect(productUpdateSchema.safeParse({ variants: [] }).success).toBe(
        false,
      );
      expect(
        productUpdateSchema.safeParse({
          variants: [
            { size: "small", color: "Red" },
            { size: "small", color: "red" },
          ],
        }).success,
      ).toBe(false);

      expect(
        productUpdateSchema.parse({
          variants: [{ size: "small", color: "  Red  ", stock: 3 }],
        }),
      ).toEqual({
        variants: [{ size: "small", color: "red", stock: 3, isActive: true }],
      });
    });
  });

  describe("bundleCreateSchema", () => {
    it("requires at least one variantId and applies defaults", () => {
      expect(
        bundleCreateSchema.safeParse({
          title: "Bundle",
          price: 500,
          collection: "unique",
          variantIds: [],
        }).success,
      ).toBe(false);

      const parsed = bundleCreateSchema.parse({
        title: "  Bundle  ",
        price: 500,
        collection: "legacy",
        variantIds: [VAR_1, VAR_2],
      });

      expect(parsed).toEqual({
        title: "Bundle",
        description: "",
        price: 500,
        priceAfterDiscount: null,
        collection: "legacy",
        isActive: true,
        variantIds: [VAR_1, VAR_2],
      });
    });
  });

  describe("bundleUpdateSchema", () => {
    it("allows empty JSON object for file-only multipart updates and rejects empty variantIds array", () => {
      expect(bundleUpdateSchema.parse({})).toEqual({});
      expect(bundleUpdateSchema.safeParse({ variantIds: [] }).success).toBe(
        false,
      );
    });

    it("accepts updating variantIds only", () => {
      expect(bundleUpdateSchema.parse({ variantIds: [VAR_3] })).toEqual({
        variantIds: [VAR_3],
      });
    });
  });
});

const POLICY_SETTINGS = { exchangeWindowDays: 14, exchangeFee: 12000 };

function uploadedFor(files: ImageFileInput[], folder: string): UploadedImage[] {
  return files.map((file) => ({
    key: `${folder}/${file.originalname}.webp`,
    url: `https://cdn.test/${folder}/${file.originalname}.webp`,
  }));
}

describe("CatalogService", () => {
  function createService() {
    const repo = makeRepoMock();
    const eventEmitter = makeEmitterMock();
    const uploader = {
      uploadImages: jest.fn(async (files: ImageFileInput[], folder: string) =>
        uploadedFor(files, folder),
      ),
    };
    const service = new CatalogService(
      repo,
      eventEmitter,
      uploader,
      async () => POLICY_SETTINGS,
    );
    return { repo, eventEmitter, uploader, service };
  }

  describe("products", () => {
    it("filters inactive products for anonymous and regular users, returns all for admin", async () => {
      const { repo, service } = createService();
      repo.getAllProducts.mockResolvedValue(sampleProductList);

      await expect(service.getProducts(undefined)).resolves.toEqual([
        sampleProductList[0],
      ]);
      await expect(service.getProducts(makeUser("user"))).resolves.toEqual([
        sampleProductList[0],
      ]);
      await expect(service.getProducts(makeUser("admin"))).resolves.toEqual(
        sampleProductList,
      );
    });

    it("returns product details without isActive and with returnPolicy", async () => {
      const { repo, service } = createService();
      repo.getProductById.mockResolvedValue(sampleProductDetails);

      const result = await service.getProductById(PROD_1, undefined);

      expect(result).toEqual({
        productId: PROD_1,
        title: "Active Shirt",
        description: "Breathable cotton",
        price: 500,
        priceAfterDiscount: 400,
        collection: "unique",
        variants: [
          {
            variantId: VAR_1,
            size: "medium",
            color: "black",
            stock: 10,
            isActive: true,
          },
        ],
        images: [
          {
            imageId: 10,
            key: "products/1.webp",
            url: "https://example.com/1.jpg",
            position: 1,
          },
        ],
        rating: 4.5,
        returnPolicy: buildReturnPolicy(POLICY_SETTINGS),
      });
      expect("isActive" in result).toBe(false);
    });

    it("filters inactive variants for non-admin users and preserves them for admin", async () => {
      const { repo, service } = createService();
      const productWithInactiveVariant: ProductDetailsRow = {
        ...sampleProductDetails,
        variants: [
          {
            variantId: VAR_1,
            size: "medium",
            color: "black",
            stock: 10,
            isActive: true,
          },
          {
            variantId: VAR_2,
            size: "large",
            color: "white",
            stock: 0,
            isActive: false,
          },
        ],
      };
      repo.getProductById.mockResolvedValue(productWithInactiveVariant);

      const anonResult = await service.getProductById(PROD_1, undefined);
      expect(anonResult.variants).toEqual([
        {
          variantId: VAR_1,
          size: "medium",
          color: "black",
          stock: 10,
          isActive: true,
        },
      ]);

      const userResult = await service.getProductById(
        PROD_1,
        makeUser("user"),
      );
      expect(userResult.variants).toHaveLength(1);

      const adminResult = await service.getProductById(
        PROD_1,
        makeUser("admin"),
      );
      expect(adminResult.variants).toHaveLength(2);
      expect(adminResult.isActive).toBe(true);
    });

    it("throws NotFoundError when product is missing or inactive for non-admin, allows inactive for admin", async () => {
      const { repo, service } = createService();

      repo.getProductById.mockResolvedValueOnce(null);
      await expect(
        service.getProductById(PROD_MISSING, undefined),
      ).rejects.toThrow(NotFoundError);

      const inactiveProduct: ProductDetailsRow = {
        ...sampleProductDetails,
        isActive: false,
      };
      repo.getProductById.mockResolvedValue(inactiveProduct);

      await expect(
        service.getProductById(PROD_1, makeUser("user")),
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.getProductById(PROD_1, makeUser("admin")),
      ).resolves.toMatchObject({ productId: PROD_1, isActive: false });
    });

    it("creates a product immediately and emits upload event when files are provided", async () => {
      const { repo, eventEmitter, uploader, service } = createService();
      const files = [makeTestFile("front.jpg"), makeTestFile("back.jpg")];

      repo.createProduct.mockResolvedValue(sampleProductDetails);

      const dto = {
        title: "Active Shirt",
        description: "Breathable cotton",
        price: 500,
        priceAfterDiscount: 400,
        collection: "unique" as const,
        variants: [
          { size: "medium" as const, color: "black", stock: 10, isActive: true },
        ],
        isActive: true,
      };

      const createdWithoutFiles = await service.createProduct(dto, []);
      expect(createdWithoutFiles).toEqual(sampleProductDetails);
      expect(repo.createProduct).toHaveBeenCalledWith(dto);
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      const created = await service.createProduct(dto, files);

      expect(created).toEqual(sampleProductDetails);
      expect(repo.createProduct).toHaveBeenCalledWith(dto);
      expect(eventEmitter.emit).not.toHaveBeenCalled();
      expect(uploader.uploadImages).toHaveBeenCalledWith(files, "products");
      expect(repo.addProductImages).toHaveBeenCalledWith(
        sampleProductDetails.productId,
        uploadedFor(files, "products"),
      );

      eventEmitter.emit.mockClear();
      repo.createProduct.mockRejectedValueOnce(new Error("DB error"));
      await expect(service.createProduct(dto, files)).rejects.toThrow("DB error");
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: uploadedFor(files, "products").map((img) => img.key),
          context: "save failed rollback",
        },
      );

      eventEmitter.emit.mockClear();
      repo.createProduct.mockClear();
      jest.spyOn(console, "error").mockImplementation(() => undefined);
      uploader.uploadImages.mockRejectedValueOnce(new Error("R2 down"));
      await expect(service.createProduct(dto, files)).rejects.toMatchObject({
        statusCode: 502,
        code: "IMAGE_UPLOAD_FAILED",
      });
      expect(repo.createProduct).not.toHaveBeenCalled();
    });

    it("updates a product, validates inputs, handles file-only updates, and emits upload/cleanup events", async () => {
      const { repo, eventEmitter, uploader, service } = createService();

      await expect(service.updateProduct(PROD_1, {}, [])).rejects.toThrow(
        BadRequestError,
      );
      expect(repo.getProductById).not.toHaveBeenCalled();

      repo.getProductById.mockResolvedValueOnce(null);
      await expect(
        service.updateProduct(PROD_MISSING, { title: "New" }),
      ).rejects.toThrow(NotFoundError);
      expect(repo.updateProduct).not.toHaveBeenCalled();

      repo.getProductById.mockResolvedValue(sampleProductDetails);
      await expect(
        service.updateProduct(PROD_1, { price: 350 }),
      ).rejects.toThrow(BadRequestError);
      await expect(
        service.updateProduct(PROD_1, { priceAfterDiscount: 500 }),
      ).rejects.toThrow(BadRequestError);
      await expect(
        service.updateProduct(PROD_1, { removeImageIds: [999] }),
      ).rejects.toThrow(BadRequestError);
      await expect(
        service.updateProduct(PROD_1, {
          removeImageIds: [10],
          imagePositions: [{ imageId: 10, position: 1 }],
        }),
      ).rejects.toThrow(BadRequestError);
      expect(repo.updateProduct).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      const existingWithTwoImages: ProductDetailsRow = {
        ...sampleProductDetails,
        images: [
          {
            imageId: 10,
            key: "products/1.webp",
            url: "https://cdn.test/products/1.webp",
            position: 1,
          },
          {
            imageId: 11,
            key: "products/2.webp",
            url: "https://cdn.test/products/2.webp",
            position: 2,
          },
        ],
      };
      repo.getProductById.mockResolvedValue(existingWithTwoImages);
      const newFiles = [makeTestFile("new.jpg")];
      const updatedRow: ProductDetailsRow = {
        ...existingWithTwoImages,
        price: 600,
      };
      repo.updateProduct.mockResolvedValueOnce(updatedRow);
      repo.getProductById
        .mockResolvedValueOnce(existingWithTwoImages)
        .mockResolvedValueOnce(updatedRow);

      await expect(
        service.updateProduct(
          PROD_1,
          {
            price: 600,
            removeImageIds: [10, 10],
            imagePositions: [{ imageId: 11, position: 4 }],
          },
          newFiles,
        ),
      ).resolves.toEqual(updatedRow);

      expect(repo.updateProduct).toHaveBeenCalledWith(PROD_1, {
        price: 600,
        removeImageIds: [10],
        imagePositions: [{ imageId: 11, position: 4 }],
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: ["products/1.webp"],
          context: "updateProduct cleanup",
        },
      );
      expect(uploader.uploadImages).toHaveBeenCalledWith(newFiles, "products");
      expect(repo.addProductImages).toHaveBeenCalledWith(
        PROD_1,
        uploadedFor(newFiles, "products"),
      );

      // File-only update skips repo.updateProduct and emits upload event
      repo.updateProduct.mockClear();
      eventEmitter.emit.mockClear();
      await expect(
        service.updateProduct(PROD_1, {}, newFiles),
      ).resolves.toEqual(existingWithTwoImages);
      expect(repo.updateProduct).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
      expect(uploader.uploadImages).toHaveBeenCalledWith(newFiles, "products");
      expect(repo.addProductImages).toHaveBeenCalledWith(
        PROD_1,
        uploadedFor(newFiles, "products"),
      );

      // A failed DB update deletes the images it just uploaded
      const rollback = {
        keys: uploadedFor(newFiles, "products").map((img) => img.key),
        context: "save failed rollback",
      };
      eventEmitter.emit.mockClear();
      repo.updateProduct.mockRejectedValueOnce(new Error("DB update failed"));
      await expect(
        service.updateProduct(PROD_1, { title: "Fail" }, newFiles),
      ).rejects.toThrow("DB update failed");
      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        rollback,
      );

      eventEmitter.emit.mockClear();
      repo.updateProduct.mockResolvedValueOnce(null);
      await expect(
        service.updateProduct(PROD_1, { title: "Missing" }, newFiles),
      ).rejects.toThrow(NotFoundError);
      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        { ...rollback, context: "updateProduct missing product" },
      );
    });

    it("throws NotFoundError when deleting missing product, soft-deletes referenced products without R2 cleanup, and hard-deletes unreferenced products with R2 cleanup", async () => {
      const { repo, eventEmitter, uploader, service } = createService();

      repo.deleteProduct.mockResolvedValueOnce(null);
      await expect(service.deleteProduct(PROD_MISSING)).rejects.toThrow(
        NotFoundError,
      );
      expect(repo.deleteProduct).toHaveBeenCalledWith(PROD_MISSING);
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      const deactivated: ProductDetailsRow = {
        ...sampleProductDetails,
        isActive: false,
      };
      repo.deleteProduct.mockResolvedValueOnce({
        product: deactivated,
        mode: "soft",
        imageKeysToDelete: [],
      });
      await expect(service.deleteProduct(PROD_1)).resolves.toEqual({
        product: deactivated,
        mode: "soft",
      });
      expect(repo.deleteProduct).toHaveBeenLastCalledWith(PROD_1);
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      repo.deleteProduct.mockResolvedValueOnce({
        product: sampleProductDetails,
        mode: "hard",
        imageKeysToDelete: ["products/1.webp", "products/2.webp"],
      });
      await expect(service.deleteProduct(PROD_1)).resolves.toEqual({
        product: sampleProductDetails,
        mode: "hard",
      });
      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: ["products/1.webp", "products/2.webp"],
          context: "deleteProduct cleanup",
        },
      );

      eventEmitter.emit.mockClear();
      repo.deleteProduct.mockResolvedValueOnce({
        product: { ...sampleProductDetails, images: [] },
        mode: "hard",
        imageKeysToDelete: [],
      });
      await expect(service.deleteProduct(PROD_1)).resolves.toEqual({
        product: { ...sampleProductDetails, images: [] },
        mode: "hard",
      });
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      repo.deleteProduct.mockRejectedValueOnce(new Error("DB delete failed"));
      await expect(service.deleteProduct(PROD_1)).rejects.toThrow(
        "DB delete failed",
      );
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe("bundles", () => {
    it("filters inactive bundles for non-admin users and returns all for admin", async () => {
      const { repo, service } = createService();
      repo.getAllBundles.mockResolvedValue(sampleBundleList);

      await expect(service.getBundles(undefined)).resolves.toEqual([
        sampleBundleList[0],
      ]);
      await expect(service.getBundles(makeUser("admin"))).resolves.toEqual(
        sampleBundleList,
      );
    });

    it("returns bundle details without isActive for non-admin and with isActive for admin", async () => {
      const { repo, service } = createService();
      repo.getBundleById.mockResolvedValue(sampleBundleDetails);

      const result = await service.getBundleById(BUNDLE_1, makeUser("user"));

      expect(repo.getBundleById).toHaveBeenCalledWith(BUNDLE_1, {
        includeProductImages: true,
      });
      expect(result).toEqual({
        bundleId: BUNDLE_1,
        title: "Starter Pack",
        description: "Full kit",
        price: 900,
        priceAfterDiscount: 750,
        collection: "unique",
        bundleImage: sampleBundleDetails.bundleImage,
        images: [
          {
            imageId: 20,
            key: "bundles/b1.webp",
            url: "https://example.com/b1.jpg",
            position: 1,
          },
        ],
        items: sampleBundleDetails.items,
        rating: 5,
        returnPolicy: buildReturnPolicy(POLICY_SETTINGS),
      });
      expect("isActive" in result).toBe(false);

      const adminResult = await service.getBundleById(
        BUNDLE_1,
        makeUser("admin"),
      );
      expect(adminResult.isActive).toBe(true);
    });

    it("throws NotFoundError for missing or inactive bundle (non-admin) and allows inactive for admin", async () => {
      const { repo, service } = createService();

      repo.getBundleById.mockResolvedValueOnce(null);
      await expect(
        service.getBundleById(BUNDLE_MISSING, undefined),
      ).rejects.toThrow(NotFoundError);

      repo.getBundleById.mockResolvedValue({
        ...sampleBundleDetails,
        isActive: false,
      });
      await expect(
        service.getBundleById(BUNDLE_1, makeUser("user")),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getBundleById(BUNDLE_1, makeUser("admin")),
      ).resolves.toMatchObject({ bundleId: BUNDLE_1, isActive: false });
    });

    it("creates bundle after verifying variants and emits upload event when files are provided", async () => {
      const { repo, eventEmitter, uploader, service } = createService();
      const files = [makeTestFile("bundle.png")];

      repo.getVariantsByIds.mockResolvedValue([
        { variantId: VAR_1, productId: PROD_1 },
      ]);
      await expect(
        service.createBundle(
          {
            title: "Starter Pack",
            description: "Full kit",
            price: 900,
            priceAfterDiscount: 750,
            collection: "unique",
            isActive: true,
            variantIds: [VAR_1, VAR_2, VAR_1],
          },
          files,
        ),
      ).rejects.toThrow(NotFoundError);
      expect(repo.createBundle).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      repo.getVariantsByIds.mockResolvedValue([
        { variantId: VAR_1, productId: PROD_1 },
        { variantId: VAR_2, productId: PROD_2 },
      ]);
      repo.createBundle.mockResolvedValue(sampleBundleDetails);

      const created = await service.createBundle(
        {
          title: "Starter Pack",
          description: "Full kit",
          price: 900,
          priceAfterDiscount: 750,
          collection: "unique",
          isActive: true,
          variantIds: [VAR_1, VAR_2, VAR_1],
        },
        files,
      );

      expect(created).toEqual(sampleBundleDetails);
      expect(repo.getVariantsByIds).toHaveBeenLastCalledWith([VAR_1, VAR_2]);
      expect(repo.createBundle).toHaveBeenCalledWith({
        title: "Starter Pack",
        description: "Full kit",
        price: 900,
        priceAfterDiscount: 750,
        collection: "unique",
        isActive: true,
        variantIds: [VAR_1, VAR_2],
      });
      expect(eventEmitter.emit).not.toHaveBeenCalled();
      expect(uploader.uploadImages).toHaveBeenCalledWith(files, "bundles");
      expect(repo.addBundleImages).toHaveBeenCalledWith(
        sampleBundleDetails.bundleId,
        uploadedFor(files, "bundles"),
      );

      eventEmitter.emit.mockClear();
      repo.createBundle.mockRejectedValueOnce(new Error("DB insert error"));
      await expect(
        service.createBundle(
          {
            title: "Starter Pack",
            description: "Full kit",
            price: 900,
            priceAfterDiscount: 750,
            collection: "unique",
            isActive: true,
            variantIds: [VAR_1, VAR_2],
          },
          files,
        ),
      ).rejects.toThrow("DB insert error");
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: uploadedFor(files, "bundles").map((img) => img.key),
          context: "save failed rollback",
        },
      );
    });

    it("updates bundle, validates inputs, replaces existing main image on upload, and emits upload/cleanup events", async () => {
      const { repo, eventEmitter, uploader, service } = createService();

      await expect(service.updateBundle(BUNDLE_1, {}, [])).rejects.toThrow(
        BadRequestError,
      );
      expect(repo.getBundleById).not.toHaveBeenCalled();

      repo.getBundleById.mockResolvedValueOnce(null);
      await expect(
        service.updateBundle(BUNDLE_MISSING, { title: "Updated" }),
      ).rejects.toThrow(NotFoundError);

      repo.getBundleById.mockResolvedValue(sampleBundleDetails);
      await expect(
        service.updateBundle(BUNDLE_1, { price: 700 }),
      ).rejects.toThrow(BadRequestError);

      repo.getVariantsByIds.mockResolvedValue([
        { variantId: VAR_1, productId: PROD_1 },
      ]);
      await expect(
        service.updateBundle(BUNDLE_1, { variantIds: [VAR_1, VAR_MISSING] }),
      ).rejects.toThrow(NotFoundError);
      expect(repo.updateBundle).not.toHaveBeenCalled();

      await expect(
        service.updateBundle(BUNDLE_1, { removeImageIds: [999] }),
      ).rejects.toThrow(BadRequestError);
      expect(eventEmitter.emit).not.toHaveBeenCalled();

      repo.getVariantsByIds.mockResolvedValue([
        { variantId: VAR_1, productId: PROD_1 },
        { variantId: VAR_3, productId: PROD_3 },
      ]);
      const updatedBundle: BundleDetailsRow = {
        ...sampleBundleDetails,
        title: "Updated Pack",
      };
      repo.updateBundle.mockResolvedValueOnce(updatedBundle);
      repo.getBundleById
        .mockResolvedValueOnce(sampleBundleDetails)
        .mockResolvedValueOnce(updatedBundle);

      const newFiles = [makeTestFile("b2.jpg")];
      const result = await service.updateBundle(
        BUNDLE_1,
        {
          title: "Updated Pack",
          variantIds: [VAR_1, VAR_3, VAR_1],
          removeImageIds: [20],
        },
        newFiles,
      );

      expect(result).toEqual(updatedBundle);
      expect(repo.updateBundle).toHaveBeenCalledWith(BUNDLE_1, {
        title: "Updated Pack",
        variantIds: [VAR_1, VAR_3],
        removeImageIds: [20],
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: ["bundles/b1.webp"],
          context: "updateBundle cleanup",
        },
      );
      expect(uploader.uploadImages).toHaveBeenCalledWith(newFiles, "bundles");
      expect(repo.addBundleImages).toHaveBeenCalledWith(
        BUNDLE_1,
        uploadedFor(newFiles, "bundles"),
      );

      // File-only update on bundle with existing main image removes old image and uploads new one
      repo.updateBundle.mockClear();
      eventEmitter.emit.mockClear();
      const clearedImageBundle: BundleDetailsRow = {
        ...sampleBundleDetails,
        bundleImage: null,
        images: [],
      };
      repo.updateBundle.mockResolvedValueOnce(clearedImageBundle);
      repo.getBundleById
        .mockResolvedValueOnce(sampleBundleDetails)
        .mockResolvedValueOnce(clearedImageBundle);
      await expect(
        service.updateBundle(BUNDLE_1, {}, newFiles),
      ).resolves.toEqual(clearedImageBundle);
      expect(repo.updateBundle).toHaveBeenCalledWith(BUNDLE_1, {
        removeImageIds: [20],
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: ["bundles/b1.webp"],
          context: "updateBundle cleanup",
        },
      );
      expect(uploader.uploadImages).toHaveBeenCalledWith(newFiles, "bundles");
      expect(repo.addBundleImages).toHaveBeenCalledWith(
        BUNDLE_1,
        uploadedFor(newFiles, "bundles"),
      );

      // File-only update when bundle has no existing image skips repo.updateBundle
      repo.getBundleById
        .mockResolvedValueOnce(clearedImageBundle)
        .mockResolvedValueOnce(clearedImageBundle);
      repo.updateBundle.mockClear();
      eventEmitter.emit.mockClear();
      await expect(
        service.updateBundle(BUNDLE_1, {}, newFiles),
      ).resolves.toEqual(clearedImageBundle);
      expect(repo.updateBundle).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
      expect(uploader.uploadImages).toHaveBeenCalledWith(newFiles, "bundles");
      expect(repo.addBundleImages).toHaveBeenCalledWith(
        BUNDLE_1,
        uploadedFor(newFiles, "bundles"),
      );

      eventEmitter.emit.mockClear();
      repo.updateBundle.mockResolvedValueOnce(null);
      await expect(
        service.updateBundle(BUNDLE_1, { title: "Missing" }, newFiles),
      ).rejects.toThrow(NotFoundError);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
        {
          keys: uploadedFor(newFiles, "bundles").map((img) => img.key),
          context: "updateBundle missing bundle",
        },
      );
    });

    it("soft-deletes an active bundle and throws NotFoundError when missing or already inactive", async () => {
      const { repo, eventEmitter, uploader, service } = createService();

      repo.getBundleById.mockResolvedValueOnce(null);
      await expect(service.deleteBundle(BUNDLE_MISSING)).rejects.toThrow(
        NotFoundError,
      );
      expect(repo.updateBundle).not.toHaveBeenCalled();

      repo.getBundleById.mockResolvedValueOnce({
        ...sampleBundleDetails,
        isActive: false,
      });
      await expect(service.deleteBundle(BUNDLE_1)).rejects.toThrow(
        NotFoundError,
      );
      expect(repo.updateBundle).not.toHaveBeenCalled();

      const deactivated: BundleDetailsRow = {
        ...sampleBundleDetails,
        isActive: false,
      };
      repo.getBundleById.mockResolvedValueOnce(sampleBundleDetails);
      repo.updateBundle.mockResolvedValueOnce(deactivated);
      await expect(service.deleteBundle(BUNDLE_1)).resolves.toEqual(
        deactivated,
      );
      expect(repo.updateBundle).toHaveBeenLastCalledWith(BUNDLE_1, {
        isActive: false,
      });
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it("updateBundle fetches bundle without product images so only bundle_images can be removed", async () => {
      const { repo, service } = createService();

      repo.getBundleById.mockResolvedValueOnce(sampleBundleDetails);
      repo.updateBundle.mockResolvedValueOnce(sampleBundleDetails);

      await service.updateBundle(BUNDLE_1, { title: "Renamed Pack" }, []);

      expect(repo.getBundleById).toHaveBeenCalledWith(BUNDLE_1);
    });
  });
});
