jest.mock("../../../src/modules/catalog/catalog.repository", () => ({
  catalogRepository: {},
}));

jest.mock("../../../src/common/events/storage.consumer", () => ({}));
jest.mock("../../../src/common/services/r2-storage.service", () => ({
  r2StorageService: {},
}));
jest.mock("../../../src/modules/settings/settings.service", () => ({
  settingsService: {},
}));

import { buildReturnPolicy } from "../../../src/common/constants/return-policy";
import { BadRequestError, NotFoundError } from "../../../src/common/errors/app-error";
import { STORAGE_EVENTS } from "../../../src/common/events/emitter";
import type { SessionUser } from "../../../src/common/types/express";
import {
  bundleCreateSchema,
  productCreateSchema,
  productUpdateSchema,
} from "../../../src/modules/catalog/catalog.dto";
import type { CatalogRepository } from "../../../src/modules/catalog/catalog.repository";
import { CatalogService } from "../../../src/modules/catalog/catalog.service";

function makeCatalogRepoMock(): jest.Mocked<CatalogRepository> {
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
    addBundleImages: jest.fn(),
  };
}


const POLICY_SETTINGS = { exchangeWindowDays: 14, exchangeFee: 12000 };

function makeService(
  repo: ConstructorParameters<typeof CatalogService>[0],
  emit: jest.Mock,
  uploadImages: jest.Mock = jest.fn(async () => []),
): CatalogService {
  return new CatalogService(
    repo,
    { emit },
    { uploadImages },
    async () => POLICY_SETTINGS,
  );
}

describe("CatalogService & DTOs (unit)", () => {
  it("validates productCreateSchema and bundleCreateSchema discount bounds", () => {
    expect(
      productCreateSchema.safeParse({
        title: "Gym Belt",
        price: 500,
        priceAfterDiscount: 500,
        collection: "unique",
      }).success,
    ).toBe(false);

    const var1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const var2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    expect(
      bundleCreateSchema.safeParse({
        title: "Starter Bundle",
        price: 900,
        priceAfterDiscount: 750,
        collection: "legacy",
        variantIds: [var1, var2],
      }).success,
    ).toBe(true);

    expect(
      productUpdateSchema.safeParse({
        imagePositions: [{ imageId: 1, position: 0 }],
      }).success,
    ).toBe(false);

    expect(
      productUpdateSchema.safeParse({
        imagePositions: [{ imageId: 1, position: 1 }],
      }).success,
    ).toBe(true);
  });

  it("hides inactive product from guest/non-admin and exposes it to admin", async () => {
    const repo = makeCatalogRepoMock();
    const service = makeService(repo, jest.fn());
    const prod10 = "11111111-1111-4111-8111-111111111110";
    const inactiveProduct = {
      productId: prod10,
      title: "Hidden Belt",
      description: "Desc",
      price: 300,
      priceAfterDiscount: 250,
      collection: "unique" as const,
      isActive: false,
      variants: [],
      images: [],
      rating: 0,
    };

    repo.getProductById.mockResolvedValue(inactiveProduct);

    const guestUser = { id: "anon-1", role: "user" } as unknown as SessionUser;
    await expect(service.getProductById(prod10, guestUser)).rejects.toThrow(
      NotFoundError,
    );

    const adminUser = { id: "admin-1", role: "admin" } as unknown as SessionUser;
    const adminView = await service.getProductById(prod10, adminUser);
    expect(adminView.isActive).toBe(false);
    expect(adminView.returnPolicy).toEqual(buildReturnPolicy(POLICY_SETTINGS));
  });

  it("filters active products for non-admin and sets returnPolicy on details", async () => {
    const repo = makeCatalogRepoMock();
    const service = makeService(repo, jest.fn());
    const prod1 = "11111111-1111-4111-8111-111111111111";
    const prod2 = "22222222-2222-4222-8222-222222222222";

    repo.getAllProducts.mockResolvedValue([
      {
        productId: prod1,
        title: "Straps",
        price: "200.00",
        priceAfterDiscount: "150.00",
        savedMoney: "50.00",
        collection: "legacy",
        isActive: true,
        imageUrl: null,
        rating: 4.5,
        stock: 5,
      },
      {
        productId: prod2,
        title: "Hidden",
        price: "100.00",
        priceAfterDiscount: null,
        savedMoney: null,
        collection: "unique",
        isActive: false,
        imageUrl: null,
        rating: 0,
        stock: 5,
      },
    ]);

    const guestList = await service.getProducts(undefined);
    expect(guestList).toHaveLength(1);
    expect(guestList[0]?.savedMoney).toBe("50.00");

    repo.getProductById.mockResolvedValue({
      productId: prod1,
      title: "Straps",
      description: "",
      price: 200,
      priceAfterDiscount: 150,
      collection: "legacy",
      isActive: true,
      variants: [],
      images: [],
      rating: 4.5,
    });

    const details = await service.getProductById(prod1, undefined);
    expect(details.isActive).toBeUndefined();
    expect(details.returnPolicy).toEqual(buildReturnPolicy(POLICY_SETTINGS));
  });

  it("rejects bundle creation if a variantId is missing, emits image upload/cleanup events, and soft-deletes bundles", async () => {
    const repo = makeCatalogRepoMock();
    const emit = jest.fn();
    const uploadImages = jest.fn(async () => [
      { key: "products/p.webp", url: "https://cdn/products/p.webp" },
    ]);
    const service = makeService(repo, emit, uploadImages);
    const prod1 = "11111111-1111-4111-8111-111111111111";
    const prod12 = "11111111-1111-4111-8111-111111111112";
    const var1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const var99 = "99999999-9999-4999-8999-999999999999";
    const bundle5 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5";

    repo.getVariantsByIds.mockResolvedValue([{ variantId: var1, productId: prod1 }]);

    await expect(
      service.createBundle(
        {
          title: "Bundle",
          description: "",
          price: 150,
          priceAfterDiscount: null,
          collection: "unique",
          isActive: true,
          variantIds: [var1, var99],
        },
        [],
      ),
    ).rejects.toThrow(NotFoundError);

    const uploadFiles = [{ buffer: Buffer.from("img"), originalname: "p.jpg" }];
    repo.createProduct.mockResolvedValue({
      productId: prod12,
      title: "Belt",
      description: "",
      price: 100,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: true,
      variants: [],
      images: [],
      rating: 0,
    });
    await service.createProduct(
      {
        title: "Belt",
        description: "",
        price: 100,
        priceAfterDiscount: null,
        collection: "unique",
        isActive: true,
        variants: [{ size: "standard", color: "standard", stock: 0, isActive: true }],
      },
      uploadFiles,
    );
    expect(uploadImages).toHaveBeenCalledWith(uploadFiles, "products");
    expect(repo.addProductImages).toHaveBeenCalledWith(prod12, [
      { key: "products/p.webp", url: "https://cdn/products/p.webp" },
    ]);

    repo.getBundleById.mockResolvedValue({
      bundleId: bundle5,
      title: "Bundle",
      description: "",
      price: 150,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: true,
      bundleImage: {
        imageId: 1,
        key: "bundles/b1.webp",
        url: "https://cdn/b1.webp",
        position: 1,
      },
      images: [
        {
          imageId: 1,
          key: "bundles/b1.webp",
          url: "https://cdn/b1.webp",
          position: 1,
        },
      ],
      items: [],
      rating: 0,
    });
    repo.updateBundle.mockResolvedValue({
      bundleId: bundle5,
      title: "Bundle",
      description: "",
      price: 150,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: true,
      bundleImage: null,
      images: [],
      items: [],
      rating: 0,
    });

    await service.updateBundle(bundle5, { removeImageIds: [1] }, []);
    expect(emit).toHaveBeenCalledWith(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, {
      keys: ["bundles/b1.webp"],
      context: "updateBundle cleanup",
    });

    repo.updateBundle.mockResolvedValue({
      bundleId: bundle5,
      title: "Bundle",
      description: "",
      price: 150,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: false,
      bundleImage: null,
      images: [],
      items: [],
      rating: 0,
    });
    const deleted = await service.deleteBundle(bundle5);
    expect(deleted.isActive).toBe(false);

    repo.getBundleById.mockResolvedValueOnce({
      bundleId: bundle5,
      title: "Bundle",
      description: "",
      price: 150,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: false,
      bundleImage: null,
      images: [],
      items: [],
      rating: 0,
    });
    await expect(service.deleteBundle(bundle5)).rejects.toThrow(NotFoundError);

    repo.getProductById.mockResolvedValue({
      productId: prod1,
      title: "Belt",
      description: "",
      price: 100,
      priceAfterDiscount: null,
      collection: "unique",
      isActive: true,
      variants: [],
      images: [],
      rating: 0,
    });

    await expect(
      service.updateProduct(prod1, { priceAfterDiscount: 120 }, []),
    ).rejects.toThrow(BadRequestError);
  });
});
