const mockUploadImages = jest.fn().mockResolvedValue([]);
const mockDeleteObjects = jest.fn().mockResolvedValue(undefined);

jest.mock("../../src/common/services/r2-storage.service", () => ({
  r2StorageService: {
    uploadImages: (...args: unknown[]) => mockUploadImages(...args),
    deleteObjects: (...args: unknown[]) => mockDeleteObjects(...args),
  },
}));

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { bundles, products } from "../../src/modules/catalog/catalog.model";
import { orders, productOrderItems } from "../../src/modules/orders/orders.model";
import {
  createAdminTestUser,
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

interface ProductImageDto {
  imageId: number;
  key: string;
  url: string;
  position: number;
}

async function waitForProductImagesCount(
  client: E2ECookieClient,
  productId: string,
  expectedCount: number,
): Promise<ProductImageDto[]> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const res = await client.get<{
      data: { product: { images: ProductImageDto[] } };
    }>(`/api/products/${productId}`);
    const images = res.body?.data?.product?.images ?? [];
    if (images.length === expectedCount) {
      return images;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(
    `Timed out waiting for product ${productId} to reach ${expectedCount} images`,
  );
}

async function waitForBundleImagesCount(
  client: E2ECookieClient,
  bundleId: string,
  expectedCount: number,
): Promise<ProductImageDto[]> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const res = await client.get<{
      data: { bundle: { images: ProductImageDto[] } };
    }>(`/api/bundles/${bundleId}`);
    const images = res.body?.data?.bundle?.images ?? [];
    if (images.length === expectedCount) {
      return images;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(
    `Timed out waiting for bundle ${bundleId} to reach ${expectedCount} images`,
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Catalog Module (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdBundleIds: string[] = [];
  const createdOrderIds: string[] = [];
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`catalog-${runId}`);
    createdUserIds.push(adminCreds.userId);
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await db.delete(orders).where(inArray(orders.orderId, createdOrderIds));
    }
    if (createdBundleIds.length > 0) {
      await db.delete(bundles).where(inArray(bundles.bundleId, createdBundleIds));
    }
    if (createdProductIds.length > 0) {
      await db
        .delete(products)
        .where(inArray(products.productId, createdProductIds));
    }
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("supports admin product & bundle CRUD via multipart and public/guest read access", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    // 1. Admin creates product using multipart/form-data
    const productForm = new FormData();
    productForm.append(
      "data",
      JSON.stringify({
        title: `E2E Lever Belt ${runId}`,
        description: "Heavy duty belt",
        price: 1200,
        priceAfterDiscount: 950,
        collection: "unique",
        isActive: true,
        variants: [
          { size: "medium", color: "black", stock: 10, isActive: true },
        ],
      }),
    );

    const createProdRes = await adminClient.postForm<{
      data: {
        product: {
          productId: string;
          title: string;
          variants: Array<{ variantId: string }>;
        };
      };
    }>("/api/products", productForm);
    expect(createProdRes.status).toBe(201);
    const productId = createProdRes.body.data.product.productId;
    const productVariantId =
      createProdRes.body.data.product.variants[0]!.variantId;
    expect(productId).toMatch(UUID_REGEX);
    createdProductIds.push(productId);

    // 2. Admin creates bundle containing the product variant
    const bundleForm = new FormData();
    bundleForm.append(
      "data",
      JSON.stringify({
        title: `E2E Pro Bundle ${runId}`,
        description: "Bundle deal",
        price: 1500,
        priceAfterDiscount: null,
        collection: "legacy",
        isActive: true,
        variantIds: [productVariantId],
      }),
    );

    const createBundleRes = await adminClient.postForm<{
      data: { bundle: { bundleId: string; title: string } };
    }>("/api/bundles", bundleForm);
    expect(createBundleRes.status).toBe(201);
    const bundleId = createBundleRes.body.data.bundle.bundleId;
    expect(bundleId).toMatch(UUID_REGEX);
    createdBundleIds.push(bundleId);

    // 3. Anonymous guest can read products and bundles, but cannot mutate them
    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    createdUserIds.push(anonRes.body.user.id);

    const prodList = await guestClient.get<{
      data: { products: Array<{ productId: string }> };
    }>("/api/products");
    expect(prodList.status).toBe(200);
    expect(prodList.body.data.products.some((p) => p.productId === productId)).toBe(
      true,
    );

    const prodDetail = await guestClient.get<{
      data: { product: { productId: string; returnPolicy: unknown[] } };
    }>(`/api/products/${productId}`);
    expect(prodDetail.status).toBe(200);
    expect(prodDetail.body.data.product.returnPolicy).toHaveLength(2);

    const bundleDetail = await guestClient.get<{
      data: { bundle: { bundleId: string } };
    }>(`/api/bundles/${bundleId}`);
    expect(bundleDetail.status).toBe(200);

    const guestWriteAttempt = await guestClient.post("/api/products", {
      title: "Blocked",
    });
    expect(guestWriteAttempt.status).toBe(401);

    // 4. Admin updates and soft-deletes product and bundle
    const updateProdForm = new FormData();
    updateProdForm.append(
      "data",
      JSON.stringify({ title: `E2E Updated Belt ${runId}` }),
    );
    const updateProdRes = await adminClient.putForm<{
      data: { product: { title: string } };
    }>(`/api/products/${productId}`, updateProdForm);
    expect(updateProdRes.status).toBe(200);
    expect(updateProdRes.body.data.product.title).toBe(
      `E2E Updated Belt ${runId}`,
    );

    const delProdRes = await adminClient.delete<{
      data: { product: { productId: string; isActive: boolean }; mode: string };
    }>(`/api/products/${productId}`);
    expect(delProdRes.status).toBe(200);
    expect(delProdRes.body.data.mode).toBe("soft");
    expect(delProdRes.body.data.product.isActive).toBe(false);

    const delBundleRes = await adminClient.delete(`/api/bundles/${bundleId}`);
    expect(delBundleRes.status).toBe(200);

    // Soft-deleted product is hidden from guest
    const guestAfterDelete = await guestClient.get(`/api/products/${productId}`);
    expect(guestAfterDelete.status).toBe(404);
  });

  it("uploads product images while saving, with 1-based positions, and validates 1-based reordering", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-${runId}-1.webp`,
        url: `https://cdn.test/products/e2e-${runId}-1.webp`,
      },
      {
        key: `products/e2e-${runId}-2.webp`,
        url: `https://cdn.test/products/e2e-${runId}-2.webp`,
      },
    ]);

    const createForm = new FormData();
    createForm.append(
      "data",
      JSON.stringify({
        title: `E2E Async Images Belt ${runId}`,
        description: "Async image test",
        price: 800,
        collection: "unique",
        variants: [{ size: "medium", color: "black", stock: 5, isActive: true }],
      }),
    );
    createForm.append(
      "images",
      new File([Buffer.from("fake-jpg-1")], "img1.jpg", { type: "image/jpeg" }),
    );
    createForm.append(
      "images",
      new File([Buffer.from("fake-png-2")], "img2.png", { type: "image/png" }),
    );

    const createRes = await adminClient.postForm<{
      data: { product: { productId: string; images: ProductImageDto[] } };
    }>("/api/products", createForm);
    expect(createRes.status).toBe(201);
    const productId = createRes.body.data.product.productId;
    expect(productId).toMatch(UUID_REGEX);
    createdProductIds.push(productId);
    expect(
      createRes.body.data.product.images.map((img) => img.position),
    ).toEqual([1, 2]);

    const initialImages = await waitForProductImagesCount(
      adminClient,
      productId,
      2,
    );
    expect(initialImages.map((img) => img.position)).toEqual([1, 2]);
    const [firstImg, secondImg] = initialImages;
    expect(typeof firstImg!.imageId).toBe("number");
    expect(Number.isInteger(firstImg!.imageId)).toBe(true);

    // Position 0 is rejected by validation
    const badReorderRes = await adminClient.put<{
      error: { code: string };
    }>(`/api/products/${productId}`, {
      imagePositions: [{ imageId: firstImg!.imageId, position: 0 }],
    });
    expect(badReorderRes.status).toBe(400);
    expect(badReorderRes.body.error.code).toBe("VALIDATION_ERROR");

    // Reorder existing images (1-based) and upload 1 more image -> appended at max + 1 (position 4)
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-${runId}-3.webp`,
        url: `https://cdn.test/products/e2e-${runId}-3.webp`,
      },
    ]);

    const updateForm = new FormData();
    updateForm.append(
      "data",
      JSON.stringify({
        imagePositions: [
          { imageId: firstImg!.imageId, position: 3 },
          { imageId: secondImg!.imageId, position: 1 },
        ],
      }),
    );
    updateForm.append(
      "images",
      new File([Buffer.from("fake-webp-3")], "img3.webp", { type: "image/webp" }),
    );

    const updateRes = await adminClient.putForm<{
      data: { product: { images: ProductImageDto[] } };
    }>(`/api/products/${productId}`, updateForm);
    expect(updateRes.status).toBe(200);

    const finalImages = await waitForProductImagesCount(
      adminClient,
      productId,
      3,
    );
    expect(finalImages.map((img) => img.position)).toEqual([1, 3, 4]);
    expect(finalImages[0]!.imageId).toBe(secondImg!.imageId);
    expect(finalImages[1]!.imageId).toBe(firstImg!.imageId);
    expect(finalImages[2]!.key).toBe(`products/e2e-${runId}-3.webp`);
  });

  it("does not duplicate product_images on POST /api/bundles and dynamically returns bundle main image + only each linked product's main image on GET /api/bundles/:id", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    // 1. Create two products with images (prod1 has 2 images & 2 variants, prod2 has 1 image & 1 variant)
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-bundle-p1-a-${runId}.webp`,
        url: `https://cdn.test/products/e2e-bundle-p1-a-${runId}.webp`,
      },
      {
        key: `products/e2e-bundle-p1-b-${runId}.webp`,
        url: `https://cdn.test/products/e2e-bundle-p1-b-${runId}.webp`,
      },
    ]);
    const prod1Form = new FormData();
    prod1Form.append(
      "data",
      JSON.stringify({
        title: `E2E Bundle Prod 1 ${runId}`,
        description: "First product",
        price: 500,
        collection: "unique",
        variants: [
          { size: "medium", color: "black", stock: 5, isActive: true },
          { size: "large", color: "black", stock: 3, isActive: true },
        ],
      }),
    );
    prod1Form.append(
      "images",
      new File([Buffer.from("p1-a")], "p1a.jpg", { type: "image/jpeg" }),
    );
    prod1Form.append(
      "images",
      new File([Buffer.from("p1-b")], "p1b.jpg", { type: "image/jpeg" }),
    );
    const prod1Res = await adminClient.postForm<{
      data: {
        product: {
          productId: string;
          variants: Array<{ variantId: string }>;
        };
      };
    }>("/api/products", prod1Form);
    expect(prod1Res.status).toBe(201);
    const prod1Id = prod1Res.body.data.product.productId;
    const prod1Var1Id = prod1Res.body.data.product.variants[0]!.variantId;
    const prod1Var2Id = prod1Res.body.data.product.variants[1]!.variantId;
    createdProductIds.push(prod1Id);
    const prod1Images = await waitForProductImagesCount(adminClient, prod1Id, 2);

    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-bundle-p2-a-${runId}.webp`,
        url: `https://cdn.test/products/e2e-bundle-p2-a-${runId}.webp`,
      },
    ]);
    const prod2Form = new FormData();
    prod2Form.append(
      "data",
      JSON.stringify({
        title: `E2E Bundle Prod 2 ${runId}`,
        description: "Second product",
        price: 400,
        collection: "unique",
        variants: [{ size: "large", color: "red", stock: 5, isActive: true }],
      }),
    );
    prod2Form.append(
      "images",
      new File([Buffer.from("p2-a")], "p2a.jpg", { type: "image/jpeg" }),
    );
    const prod2Res = await adminClient.postForm<{
      data: {
        product: {
          productId: string;
          variants: Array<{ variantId: string }>;
        };
      };
    }>("/api/products", prod2Form);
    expect(prod2Res.status).toBe(201);
    const prod2Id = prod2Res.body.data.product.productId;
    const prod2VarId = prod2Res.body.data.product.variants[0]!.variantId;
    createdProductIds.push(prod2Id);
    await waitForProductImagesCount(adminClient, prod2Id, 1);

    // 2. Create bundle with selected variantIds (2 from prod1, 1 from prod2) and 1 uploaded bundle image
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `bundles/e2e-bundle-own-${runId}.webp`,
        url: `https://cdn.test/bundles/e2e-bundle-own-${runId}.webp`,
      },
    ]);

    const bundleForm = new FormData();
    bundleForm.append(
      "data",
      JSON.stringify({
        title: `E2E Linked Images Bundle ${runId}`,
        description: "Bundle with dynamic linked product main images",
        price: 799,
        collection: "unique",
        isActive: true,
        variantIds: [prod1Var1Id, prod1Var2Id, prod2VarId],
      }),
    );
    bundleForm.append(
      "images",
      new File([Buffer.from("bundle-own")], "bundle.jpg", {
        type: "image/jpeg",
      }),
    );

    const createBundleRes = await adminClient.postForm<{
      data: {
        bundle: {
          bundleId: string;
          images: ProductImageDto[];
          items: Array<{ variantId: string }>;
        };
      };
    }>("/api/bundles", bundleForm);
    expect(createBundleRes.status).toBe(201);
    const bundleId = createBundleRes.body.data.bundle.bundleId;
    createdBundleIds.push(bundleId);

    // POST /api/bundles stores only the bundle's own upload in bundle_images
    expect(
      createBundleRes.body.data.bundle.images.map((img) => img.key),
    ).toEqual([`bundles/e2e-bundle-own-${runId}.webp`]);
    expect(createBundleRes.body.data.bundle.items).toHaveLength(3);

    // Once async bundle upload completes, GET /api/bundles/:id returns bundle's own main image first,
    // followed dynamically by ONLY the main image of each distinct linked product
    const finalBundleImages = await waitForBundleImagesCount(
      adminClient,
      bundleId,
      3,
    );
    expect(finalBundleImages[0]!.key).toBe(`bundles/e2e-bundle-own-${runId}.webp`);
    expect(finalBundleImages.slice(1).map((i) => i.key)).toEqual(
      expect.arrayContaining([
        `products/e2e-bundle-p1-a-${runId}.webp`,
        `products/e2e-bundle-p2-a-${runId}.webp`,
      ]),
    );
    expect(finalBundleImages.map((i) => i.position)).toEqual([1, 2, 3]);

    // 3. Attempting to remove a product's imageId via PUT /api/bundles/:id is rejected
    //    because bundle updates only operate on bundle_images; replacing/removing the bundle's own image works.
    mockDeleteObjects.mockClear();
    const ownBundleImageId = finalBundleImages[0]!.imageId;
    const prod1ImageId = prod1Images[0]!.imageId;

    const rejectProdImgRes = await adminClient.put<{
      error: { code: string };
    }>(`/api/bundles/${bundleId}`, {
      removeImageIds: [prod1ImageId],
    });
    expect(rejectProdImgRes.status).toBe(400);
    expect(rejectProdImgRes.body.error.code).toBe("INVALID_IMAGE_ID");

    const removeOwnImgRes = await adminClient.put<{
      data: { bundle: { images: ProductImageDto[] } };
    }>(`/api/bundles/${bundleId}`, {
      removeImageIds: [ownBundleImageId],
    });
    expect(removeOwnImgRes.status).toBe(200);
    expect(removeOwnImgRes.body.data.bundle.images).toEqual([]);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockDeleteObjects).toHaveBeenCalledTimes(1);
    expect(mockDeleteObjects).toHaveBeenCalledWith([
      `bundles/e2e-bundle-own-${runId}.webp`,
    ]);

    // Linked product main images remain intact on GET /api/bundles/:id
    const afterRemoveRes = await adminClient.get<{
      data: { bundle: { images: ProductImageDto[]; bundleImage: unknown } };
    }>(`/api/bundles/${bundleId}`);
    expect(afterRemoveRes.status).toBe(200);
    expect(afterRemoveRes.body.data.bundle.bundleImage).toBeNull();
    expect(afterRemoveRes.body.data.bundle.images).toHaveLength(2);
  });

  it("hard-deletes unreferenced products with R2 cleanup and soft-deletes products referenced by bundles or orders", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    // 1. Unreferenced product with 2 images -> hard-deleted + R2 cleanup
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-hard-${runId}-1.webp`,
        url: `https://cdn.test/products/e2e-hard-${runId}-1.webp`,
      },
      {
        key: `products/e2e-hard-${runId}-2.webp`,
        url: `https://cdn.test/products/e2e-hard-${runId}-2.webp`,
      },
    ]);

    const unrefForm = new FormData();
    unrefForm.append(
      "data",
      JSON.stringify({
        title: `E2E Unreferenced Product ${runId}`,
        description: "Safe to hard delete",
        price: 300,
        collection: "unique",
        variants: [{ size: "medium", color: "black", stock: 3, isActive: true }],
      }),
    );
    unrefForm.append(
      "images",
      new File([Buffer.from("hard-1")], "hard1.jpg", { type: "image/jpeg" }),
    );
    unrefForm.append(
      "images",
      new File([Buffer.from("hard-2")], "hard2.jpg", { type: "image/jpeg" }),
    );

    const createUnrefRes = await adminClient.postForm<{
      data: { product: { productId: string } };
    }>("/api/products", unrefForm);
    expect(createUnrefRes.status).toBe(201);
    const unrefProductId = createUnrefRes.body.data.product.productId;
    createdProductIds.push(unrefProductId);
    await waitForProductImagesCount(adminClient, unrefProductId, 2);

    mockDeleteObjects.mockClear();
    const hardDeleteRes = await adminClient.delete<{
      data: {
        product: { productId: string; images: ProductImageDto[] };
        mode: string;
      };
    }>(`/api/products/${unrefProductId}`);
    expect(hardDeleteRes.status).toBe(200);
    expect(hardDeleteRes.body.data.mode).toBe("hard");
    expect(hardDeleteRes.body.data.product.productId).toBe(unrefProductId);
    expect(hardDeleteRes.body.data.product.images).toHaveLength(2);

    const adminAfterHardDelete = await adminClient.get(
      `/api/products/${unrefProductId}`,
    );
    expect(adminAfterHardDelete.status).toBe(404);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockDeleteObjects).toHaveBeenCalledTimes(1);
    expect(mockDeleteObjects).toHaveBeenCalledWith([
      `products/e2e-hard-${runId}-1.webp`,
      `products/e2e-hard-${runId}-2.webp`,
    ]);

    // 2. Product referenced by bundle_items -> soft-deleted, images kept
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-soft-bundle-${runId}.webp`,
        url: `https://cdn.test/products/e2e-soft-bundle-${runId}.webp`,
      },
    ]);
    const bundleProdForm = new FormData();
    bundleProdForm.append(
      "data",
      JSON.stringify({
        title: `E2E Bundle-Ref Product ${runId}`,
        description: "Referenced by bundle",
        price: 450,
        collection: "legacy",
        variants: [{ size: "standard", color: "black", stock: 4, isActive: true }],
      }),
    );
    bundleProdForm.append(
      "images",
      new File([Buffer.from("soft-b")], "soft-b.jpg", { type: "image/jpeg" }),
    );
    const createBundleProdRes = await adminClient.postForm<{
      data: {
        product: {
          productId: string;
          variants: Array<{ variantId: string }>;
        };
      };
    }>("/api/products", bundleProdForm);
    expect(createBundleProdRes.status).toBe(201);
    const bundleProdId = createBundleProdRes.body.data.product.productId;
    const bundleProdVarId =
      createBundleProdRes.body.data.product.variants[0]!.variantId;
    createdProductIds.push(bundleProdId);
    await waitForProductImagesCount(adminClient, bundleProdId, 1);

    const bundleRes = await adminClient.post<{
      data: { bundle: { bundleId: string } };
    }>("/api/bundles", {
      title: `E2E Ref Bundle ${runId}`,
      description: "Contains product",
      price: 400,
      collection: "legacy",
      isActive: true,
      variantIds: [bundleProdVarId],
    });
    expect(bundleRes.status).toBe(201);
    createdBundleIds.push(bundleRes.body.data.bundle.bundleId);

    mockDeleteObjects.mockClear();
    const softBundleDelRes = await adminClient.delete<{
      data: { product: { productId: string; isActive: boolean }; mode: string };
    }>(`/api/products/${bundleProdId}`);
    expect(softBundleDelRes.status).toBe(200);
    expect(softBundleDelRes.body.data.mode).toBe("soft");
    expect(softBundleDelRes.body.data.product.isActive).toBe(false);

    const adminAfterBundleSoft = await adminClient.get<{
      data: { product: { isActive: boolean; images: ProductImageDto[] } };
    }>(`/api/products/${bundleProdId}`);
    expect(adminAfterBundleSoft.status).toBe(200);
    expect(adminAfterBundleSoft.body.data.product.isActive).toBe(false);
    expect(adminAfterBundleSoft.body.data.product.images).toHaveLength(1);

    const publicClient = new E2ECookieClient(server.baseUrl);
    const guestAfterBundleSoft = await publicClient.get(
      `/api/products/${bundleProdId}`,
    );
    expect(guestAfterBundleSoft.status).toBe(404);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockDeleteObjects).not.toHaveBeenCalled();

    // 3. Product referenced by product_order_items -> soft-deleted, images kept
    mockUploadImages.mockResolvedValueOnce([
      {
        key: `products/e2e-soft-order-${runId}.webp`,
        url: `https://cdn.test/products/e2e-soft-order-${runId}.webp`,
      },
    ]);
    const orderProdForm = new FormData();
    orderProdForm.append(
      "data",
      JSON.stringify({
        title: `E2E Order-Ref Product ${runId}`,
        description: "Referenced by order",
        price: 600,
        collection: "unique",
        variants: [{ size: "large", color: "black", stock: 6, isActive: true }],
      }),
    );
    orderProdForm.append(
      "images",
      new File([Buffer.from("soft-o")], "soft-o.jpg", { type: "image/jpeg" }),
    );
    const createOrderProdRes = await adminClient.postForm<{
      data: {
        product: {
          productId: string;
          variants: Array<{ variantId: string }>;
        };
      };
    }>("/api/products", orderProdForm);
    expect(createOrderProdRes.status).toBe(201);
    const orderProdId = createOrderProdRes.body.data.product.productId;
    const orderVariantId = createOrderProdRes.body.data.product.variants[0]!.variantId;
    createdProductIds.push(orderProdId);
    await waitForProductImagesCount(adminClient, orderProdId, 1);

    const [insertedOrder] = await db
      .insert(orders)
      .values({
        userId: adminCreds.userId,
        recipientName: "E2E Customer",
        phone: "01000000000",
        address: "123 Test St",
        cityName: "Cairo",
        subtotal: "600.00",
        shippingPrice: "50.00",
      })
      .returning({ orderId: orders.orderId });
    expect(insertedOrder).toBeDefined();
    createdOrderIds.push(insertedOrder!.orderId);

    await db.insert(productOrderItems).values({
      orderId: insertedOrder!.orderId,
      productId: orderProdId,
      variantId: orderVariantId,
      quantity: 1,
      unitPrice: "600.00",
    });

    mockDeleteObjects.mockClear();
    const softOrderDelRes = await adminClient.delete<{
      data: { product: { productId: string; isActive: boolean }; mode: string };
    }>(`/api/products/${orderProdId}`);
    expect(softOrderDelRes.status).toBe(200);
    expect(softOrderDelRes.body.data.mode).toBe("soft");
    expect(softOrderDelRes.body.data.product.isActive).toBe(false);

    const adminAfterOrderSoft = await adminClient.get<{
      data: { product: { isActive: boolean; images: ProductImageDto[] } };
    }>(`/api/products/${orderProdId}`);
    expect(adminAfterOrderSoft.status).toBe(200);
    expect(adminAfterOrderSoft.body.data.product.isActive).toBe(false);
    expect(adminAfterOrderSoft.body.data.product.images).toHaveLength(1);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockDeleteObjects).not.toHaveBeenCalled();

    // Ensure order item still joins cleanly with the soft-deleted product
    const [orderItemRow] = await db
      .select({ orderItemId: productOrderItems.orderItemId })
      .from(productOrderItems)
      .where(eq(productOrderItems.productId, orderProdId))
      .limit(1);
    expect(orderItemRow).toBeDefined();
  });
});
