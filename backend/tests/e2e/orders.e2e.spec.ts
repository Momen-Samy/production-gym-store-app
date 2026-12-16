import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { addresses } from "../../src/modules/addresses/addresses.model";
import { user } from "../../src/modules/auth/auth.model";
import {
  bundleImages,
  bundleItems,
  bundles,
  productImages,
  products,
  productVariants,
} from "../../src/modules/catalog/catalog.model";
import { cities } from "../../src/modules/cities/cities.model";
import { orders, payments } from "../../src/modules/orders/orders.model";
import { DEFAULT_SETTINGS } from "../../src/modules/settings/settings.dto";
import { storeSettings } from "../../src/modules/settings/settings.model";
import {
  createAdminTestUser,
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER_ID_REGEX = /^po-[1-9]\d{3,}$/;

describe("Orders Module & Guest Promotion (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdOrderIds: string[] = [];
  let activeCityId: string;
  let inactiveCityId: string;
  let activeProductId: string;
  let inactiveProductId: string;
  let activeVariantId: string;
  let inactiveVariantId: string;
  let activeBundleId: string;
  let inactiveBundleId: string;
  const extraBundleIds: string[] = [];
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`orders-${runId}`);
    createdUserIds.push(adminCreds.userId);

    const [activeCity] = await db
      .insert(cities)
      .values({
        cityName: `E2E-OrdCity-${runId}`,
        shippingPrice: "80.00",
        isActive: true,
      })
      .returning({ cityId: cities.cityId });

    const [inactiveCity] = await db
      .insert(cities)
      .values({
        cityName: `E2E-OrdCityInactive-${runId}`,
        shippingPrice: "50.00",
        isActive: false,
      })
      .returning({ cityId: cities.cityId });

    const [activeProduct] = await db
      .insert(products)
      .values({
        title: `E2E Order Tee ${runId}`,
        description: "Performance tee",
        price: "500.00",
        priceAfterDiscount: "400.00",
        collection: "unique",
        isActive: true,
      })
      .returning({ productId: products.productId });

    const [inactiveProduct] = await db
      .insert(products)
      .values({
        title: `E2E Inactive Tee ${runId}`,
        description: "Hidden",
        price: "200.00",
        collection: "legacy",
        isActive: false,
      })
      .returning({ productId: products.productId });

    if (!activeCity || !inactiveCity || !activeProduct || !inactiveProduct) {
      throw new Error("Failed to seed cities/products for orders E2E");
    }

    activeCityId = activeCity.cityId;
    inactiveCityId = inactiveCity.cityId;
    activeProductId = activeProduct.productId;
    inactiveProductId = inactiveProduct.productId;

    const [activeVariant] = await db
      .insert(productVariants)
      .values({
        productId: activeProductId,
        size: "medium",
        color: "black",
        stock: 10,
        isActive: true,
      })
      .returning({ variantId: productVariants.variantId });

    const [inactiveVariant] = await db
      .insert(productVariants)
      .values({
        productId: activeProductId,
        size: "large",
        color: "white",
        stock: 5,
        isActive: false,
      })
      .returning({ variantId: productVariants.variantId });

    const [activeBundle] = await db
      .insert(bundles)
      .values({
        title: `E2E Order Bundle ${runId}`,
        description: "Starter bundle",
        price: "1000.00",
        priceAfterDiscount: "850.00",
        collection: "unique",
        isActive: true,
      })
      .returning({ bundleId: bundles.bundleId });

    const [inactiveBundle] = await db
      .insert(bundles)
      .values({
        title: `E2E Inactive Bundle ${runId}`,
        description: "Hidden bundle",
        price: "300.00",
        collection: "legacy",
        isActive: false,
      })
      .returning({ bundleId: bundles.bundleId });

    if (
      !activeVariant ||
      !inactiveVariant ||
      !activeBundle ||
      !inactiveBundle
    ) {
      throw new Error("Failed to seed variants/bundles for orders E2E");
    }

    activeVariantId = activeVariant.variantId;
    inactiveVariantId = inactiveVariant.variantId;
    activeBundleId = activeBundle.bundleId;
    inactiveBundleId = inactiveBundle.bundleId;

    await db.insert(bundleItems).values({
      bundleId: activeBundleId,
      productId: activeProductId,
      variantId: activeVariantId,
    });

    await db.insert(productImages).values({
      productId: activeProductId,
      key: `e2e/prod-${runId}.png`,
      url: `https://cdn.example.com/prod-${runId}.png`,
      position: 1,
    });

    await db.insert(bundleImages).values({
      bundleId: activeBundleId,
      key: `e2e/bundle-${runId}.png`,
      url: `https://cdn.example.com/bundle-${runId}.png`,
      position: 1,
    });
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(orders).where(inArray(orders.userId, createdUserIds));
    }
    if (createdOrderIds.length > 0) {
      await db
        .delete(orders)
        .where(inArray(orders.orderId, createdOrderIds));
    }
    if (createdUserIds.length > 0) {
      await db
        .delete(addresses)
        .where(inArray(addresses.customerId, createdUserIds));
    }
    await db
      .delete(bundles)
      .where(
        inArray(bundles.bundleId, [activeBundleId, inactiveBundleId, ...extraBundleIds]),
      );
    await db
      .delete(products)
      .where(inArray(products.productId, [activeProductId, inactiveProductId]));
    await db
      .delete(cities)
      .where(inArray(cities.cityId, [activeCityId, inactiveCityId]));
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("rejects unauthenticated requests and enforces role permissions", async () => {
    const anon = new E2ECookieClient(server.baseUrl);
    expect((await anon.get("/api/orders")).status).toBe(401);
    expect((await anon.post("/api/orders", {})).status).toBe(401);

    const adminClient = new E2ECookieClient(server.baseUrl);
    const adminLogin = await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });
    expect(adminLogin.status).toBe(200);

    // Admin cannot place customer orders
    const adminPost = await adminClient.post("/api/orders", {
      addressId: randomUUID(),
      method: "cash",
      bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
    });
    expect(adminPost.status).toBe(403);
  });

  it("applies free shipping and the open-order limit, serves orders by link, and moves bundle contents in and out of stock", async () => {
    const [savedSettings] = await db
      .select({ data: storeSettings.data })
      .from(storeSettings)
      .limit(1);
    const testSettings = {
      ...DEFAULT_SETTINGS,
      freeShippingThreshold: 100000,
      maxOpenOrdersPerPhone: 2,
    };
    await db
      .insert(storeSettings)
      .values({ id: 1, data: testSettings })
      .onConflictDoUpdate({
        target: storeSettings.id,
        set: { data: testSettings },
      });

    const readStock = async () => {
      const [row] = await db
        .select({ stock: productVariants.stock })
        .from(productVariants)
        .where(eq(productVariants.variantId, activeVariantId));
      return row!.stock;
    };

    try {
      const guest = new E2ECookieClient(server.baseUrl);
      const signIn = await guest.post<{ user: { id: string } }>(
        "/api/auth/sign-in/anonymous",
        {},
      );
      createdUserIds.push(signIn.body.user.id);
      const phone = `015${String(Date.now()).slice(-8)}`;
      const addressRes = await guest.post<{
        data: { address: { addressId: string } };
      }>("/api/addresses", {
        address: "1 Rules St",
        name: "Rules Buyer",
        phone,
        cityId: activeCityId,
      });
      const addressId = addressRes.body.data.address.addressId;

      type Created = { data: { orderId: string; accessToken: string } };
      const bundleOrder = await guest.post<Created>("/api/orders", {
        addressId,
        bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
      });
      expect(bundleOrder.status).toBe(201);
      const { orderId: bundleOrderId, accessToken } = bundleOrder.body.data;
      expect(accessToken).toMatch(UUID_REGEX);

      const stranger = new E2ECookieClient(server.baseUrl);
      const byLink = await stranger.get<{
        data: {
          order: {
            orderId: string;
            shippingPrice: string;
            totalAmount: string;
            method: string;
            bundleOrderItems: unknown[];
          };
        };
      }>(`/api/orders/link/${accessToken}`);
      expect(byLink.status).toBe(200);
      expect(byLink.body.data.order).toMatchObject({
        orderId: bundleOrderId,
        shippingPrice: "80.00",
        totalAmount: "930.00",
        method: "cash",
      });
      expect(byLink.body.data.order.bundleOrderItems).toHaveLength(1);
      expect(byLink.body.data.order).not.toHaveProperty("userId");
      expect((await stranger.get(`/api/orders/link/${randomUUID()}`)).status).toBe(404);
      expect((await stranger.get("/api/orders/link/not-a-token")).status).toBe(400);

      const tooManyBundles = await guest.post<{ error: { code: string } }>(
        "/api/orders",
        {
          addressId,
          bundleItems: [{ bundleId: activeBundleId, quantity: 999 }],
        },
      );
      expect(tooManyBundles.status).toBe(409);
      expect(tooManyBundles.body.error.code).toBe("INSUFFICIENT_STOCK");

      const freeShippingOrder = await guest.post<Created>("/api/orders", {
        addressId,
        productItems: [{ variantId: activeVariantId, quantity: 3 }],
      });
      expect(freeShippingOrder.status).toBe(201);
      const [freeRow] = await db
        .select({ subtotal: orders.subtotal, shippingPrice: orders.shippingPrice })
        .from(orders)
        .where(eq(orders.orderId, freeShippingOrder.body.data.orderId));
      expect(freeRow).toEqual({ subtotal: "1200.00", shippingPrice: "0.00" });

      const overLimit = await guest.post<{ error: { code: string } }>(
        "/api/orders",
        {
          addressId,
          productItems: [{ variantId: activeVariantId, quantity: 1 }],
        },
      );
      expect(overLimit.status).toBe(409);
      expect(overLimit.body.error.code).toBe("TOO_MANY_OPEN_ORDERS");

      const admin = new E2ECookieClient(server.baseUrl);
      await admin.post("/api/auth/sign-in/email", {
        email: adminCreds.email,
        password: adminCreds.password,
      });
      const stockBefore = await readStock();
      for (const status of ["confirmed", "shipped", "delivered"]) {
        expect(
          (await admin.put(`/api/orders/${bundleOrderId}/status`, { status }))
            .status,
        ).toBe(200);
      }
      expect(await readStock()).toBe(stockBefore - 1);
      expect(
        (
          await admin.put(`/api/orders/${bundleOrderId}/status`, {
            status: "returned",
          })
        ).status,
      ).toBe(200);
      expect(await readStock()).toBe(stockBefore);

      const afterDelivery = await guest.post<Created>("/api/orders", {
        addressId,
        productItems: [{ variantId: activeVariantId, quantity: 1 }],
      });
      expect(afterDelivery.status).toBe(201);
    } finally {
      if (savedSettings) {
        await db
          .update(storeSettings)
          .set({ data: savedSettings.data })
          .where(eq(storeSettings.id, 1));
      } else {
        await db.delete(storeSettings);
      }
    }
  });

  it("lets the customer pick one variant per bundle product and moves only the picks in stock", async () => {
    const [largeVariant] = await db
      .insert(productVariants)
      .values({
        productId: activeProductId,
        size: "large",
        color: "black",
        stock: 7,
        isActive: true,
      })
      .returning({ variantId: productVariants.variantId });
    const largeVariantId = largeVariant!.variantId;
    const [pickBundle] = await db
      .insert(bundles)
      .values({
        title: `E2E Pick Bundle ${runId}`,
        description: "Pick your size",
        price: "500.00",
        collection: "unique",
        isActive: true,
      })
      .returning({ bundleId: bundles.bundleId });
    const pickBundleId = pickBundle!.bundleId;
    extraBundleIds.push(pickBundleId);
    await db.insert(bundleItems).values([
      { bundleId: pickBundleId, productId: activeProductId, variantId: activeVariantId },
      { bundleId: pickBundleId, productId: activeProductId, variantId: largeVariantId },
    ]);

    const stockOf = async (variantId: string) => {
      const [row] = await db
        .select({ stock: productVariants.stock })
        .from(productVariants)
        .where(eq(productVariants.variantId, variantId));
      return row!.stock;
    };

    const buyer = new E2ECookieClient(server.baseUrl);
    const signIn = await buyer.post<{ user: { id: string } }>("/api/auth/sign-in/anonymous", {});
    createdUserIds.push(signIn.body.user.id);
    const addressRes = await buyer.post<{ data: { address: { addressId: string } } }>(
      "/api/addresses",
      {
        address: "2 Picks St",
        name: "Pick Buyer",
        phone: `012${String(Date.now()).slice(-8)}`,
        cityId: activeCityId,
      },
    );
    const addressId = addressRes.body.data.address.addressId;

    type Failed = { error: { code: string } };
    const noPicks = await buyer.post<Failed>("/api/orders", {
      addressId,
      bundleItems: [{ bundleId: pickBundleId, quantity: 1 }],
    });
    expect(noPicks.status).toBe(400);
    expect(noPicks.body.error.code).toBe("BUNDLE_SELECTION_REQUIRED");

    const bothSizes = await buyer.post<Failed>("/api/orders", {
      addressId,
      bundleItems: [
        { bundleId: pickBundleId, quantity: 1, variantIds: [activeVariantId, largeVariantId] },
      ],
    });
    expect(bothSizes.status).toBe(400);
    expect(bothSizes.body.error.code).toBe("BUNDLE_SELECTION_INVALID");

    const outsider = await buyer.post<Failed>("/api/orders", {
      addressId,
      bundleItems: [{ bundleId: pickBundleId, quantity: 1, variantIds: [inactiveVariantId] }],
    });
    expect(outsider.status).toBe(400);
    expect(outsider.body.error.code).toBe("BUNDLE_SELECTION_INVALID");

    const created = await buyer.post<{ data: { orderId: string; accessToken: string } }>(
      "/api/orders",
      {
        addressId,
        bundleItems: [
          { bundleId: pickBundleId, quantity: 2, variantIds: [largeVariantId] },
          { bundleId: pickBundleId, quantity: 1, variantIds: [activeVariantId] },
        ],
      },
    );
    expect(created.status).toBe(201);
    const { orderId, accessToken } = created.body.data;

    const byLink = await new E2ECookieClient(server.baseUrl).get<{
      data: {
        order: {
          subtotal: string;
          bundleOrderItems: {
            quantity: number;
            products: { productId: string; variants: { variantId: string; size: string }[] }[];
          }[];
        };
      };
    }>(`/api/orders/link/${accessToken}`);
    expect(byLink.status).toBe(200);
    expect(byLink.body.data.order.subtotal).toBe("1500.00");
    const lines = byLink.body.data.order.bundleOrderItems;
    expect(lines).toHaveLength(2);
    const picksByQuantity = Object.fromEntries(
      lines.map((line) => [line.quantity, line.products.flatMap((p) => p.variants.map((v) => v.variantId))]),
    );
    expect(picksByQuantity).toEqual({ 2: [largeVariantId], 1: [activeVariantId] });

    const admin = new E2ECookieClient(server.baseUrl);
    await admin.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });
    const largeBefore = await stockOf(largeVariantId);
    const mediumBefore = await stockOf(activeVariantId);
    for (const status of ["confirmed", "shipped", "delivered"]) {
      expect((await admin.put(`/api/orders/${orderId}/status`, { status })).status).toBe(200);
    }
    expect(await stockOf(largeVariantId)).toBe(largeBefore - 2);
    expect(await stockOf(activeVariantId)).toBe(mediumBefore - 1);
    expect((await admin.put(`/api/orders/${orderId}/status`, { status: "returned" })).status).toBe(
      200,
    );
    expect(await stockOf(largeVariantId)).toBe(largeBefore);
    expect(await stockOf(activeVariantId)).toBe(mediumBefore);
  });

  it("allows guest checkout, keeps stock until delivery, and transfers guest orders on sign-up", async () => {
    const guestClient = new E2ECookieClient(server.baseUrl);

    const anonSignIn = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonSignIn.status).toBe(200);
    const anonUserId = anonSignIn.body.user.id;
    createdUserIds.push(anonUserId);

    // Guest saves an address first (inline shipping is no longer accepted on POST /api/orders)
    const guestAddrRes = await guestClient.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "15 Corniche St",
      name: "Guest Buyer",
      phone: "01011112222",
      cityId: activeCityId,
    });
    expect(guestAddrRes.status).toBe(201);
    const guestAddressId = guestAddrRes.body.data.address.addressId;
    expect(guestAddressId).toMatch(UUID_REGEX);

    // Guest places an order with saved addressId, 2x discounted product + 1x discounted bundle
    const createRes = await guestClient.post<{
      success: boolean;
      data: { orderId: string };
    }>("/api/orders", {
      addressId: guestAddressId,
      method: "cash",
      productItems: [{ variantId: activeVariantId, quantity: 2 }],
      bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.orderId).toMatch(ORDER_ID_REGEX);

    const [createdGuestOrder] = await db
      .select({
        orderId: orders.orderId,
        userId: orders.userId,
        subtotal: orders.subtotal,
        shippingPrice: orders.shippingPrice,
        status: orders.status,
      })
      .from(orders)
      .where(eq(orders.userId, anonUserId))
      .orderBy(desc(orders.orderId))
      .limit(1);
    expect(createdGuestOrder).toBeDefined();
    const guestOrderId = createdGuestOrder!.orderId;
    expect(guestOrderId).toBe(createRes.body.data.orderId);
    createdOrderIds.push(guestOrderId);
    expect(createdGuestOrder!.subtotal).toBe("1650.00");
    expect(createdGuestOrder!.shippingPrice).toBe("80.00");
    expect(createdGuestOrder!.status).toBe("pending");

    const [createdGuestPayment] = await db
      .select({ amount: payments.amount, status: payments.status })
      .from(payments)
      .where(eq(payments.orderId, guestOrderId));
    expect(createdGuestPayment).toEqual({
      amount: "1730.00",
      status: "pending",
    });

    // Placing an order does not touch stock (it is taken on delivery)
    const [variantAfterOrder] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.variantId, activeVariantId));
    expect(variantAfterOrder?.stock).toBe(10);

    // Anonymous guest is rejected on GET /api/orders and GET /api/orders/:id (registered user or admin only)
    expect((await guestClient.get("/api/orders")).status).toBe(401);
    expect((await guestClient.get(`/api/orders/${guestOrderId}`)).status).toBe(
      401,
    );

    // Promote guest to registered user -> transfers order and removes anonymous user row
    const signUpRes = await guestClient.post<{
      user: { id: string; isAnonymous: boolean };
    }>("/api/auth/sign-up/email", {
      name: "Promoted Buyer",
      email: `e2e-order-promoted-${runId}@test.local`,
      password: "Password123!",
      phone: "01099998888",
    });
    expect(signUpRes.status).toBe(200);
    expect(signUpRes.body.user.isAnonymous).toBe(false);
    const promotedUserId = signUpRes.body.user.id;
    createdUserIds.push(promotedUserId);

    const listAfterSignUp = await guestClient.get<{
      data: { orders: Array<Record<string, unknown>> };
    }>("/api/orders");
    expect(listAfterSignUp.status).toBe(200);
    expect(listAfterSignUp.body.data.orders).toHaveLength(1);
    const listedOrder = listAfterSignUp.body.data.orders[0]!;
    expect(Object.keys(listedOrder).sort()).toEqual([
      "address",
      "cityName",
      "method",
      "orderDate",
      "orderId",
      "phone",
      "recipientName",
      "shippingPrice",
      "status",
      "statusUpdatedBy",
      "subtotal",
      "totalAmount",
    ]);
    expect(listedOrder).toMatchObject({
      orderId: guestOrderId,
      recipientName: "Guest Buyer",
      phone: "01011112222",
      address: "15 Corniche St",
      cityName: `E2E-OrdCity-${runId}`,
      subtotal: "1650.00",
      shippingPrice: "80.00",
      status: "pending",
      statusUpdatedBy: null,
      method: "cash",
      totalAmount: "1730.00",
    });
    expect(listedOrder.orderDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const detailsRes = await guestClient.get<{
      data: { order: Record<string, unknown> };
    }>(`/api/orders/${guestOrderId}`);
    expect(detailsRes.status).toBe(200);
    const detailOrder = detailsRes.body.data.order;
    expect(Object.keys(detailOrder).sort()).toEqual([
      "address",
      "bundleOrderItems",
      "cityName",
      "email",
      "method",
      "orderDate",
      "orderId",
      "phone",
      "productOrderItems",
      "recipientName",
      "shippingPrice",
      "status",
      "statusHistory",
      "statusUpdatedBy",
      "statusUpdatedByName",
      "subtotal",
      "totalAmount",
      "updatedAt",
    ]);

    // Case-insensitive lookup normalizes to canonical lowercase po-XXXX, while UUIDs are rejected with 400
    const upperLookup = await guestClient.get<{
      data: { order: { orderId: string } };
    }>(`/api/orders/${guestOrderId.toUpperCase()}`);
    expect(upperLookup.status).toBe(200);
    expect(upperLookup.body.data.order.orderId).toBe(guestOrderId);

    const uuidRejected = await guestClient.get<{ error: { code: string } }>(
      `/api/orders/${randomUUID()}`,
    );
    expect(uuidRejected.status).toBe(400);
    expect(uuidRejected.body.error.code).toBe("VALIDATION_ERROR");
    expect(detailOrder.orderDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(detailOrder.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(detailOrder.productOrderItems).toEqual([
      expect.objectContaining({
        productId: activeProductId,
        productTitle: `E2E Order Tee ${runId}`,
        imageUrl: `https://cdn.example.com/prod-${runId}.png`,
        variant: {
          variantId: activeVariantId,
          size: "medium",
          color: "black",
        },
        quantity: 2,
        unitPrice: "400.00",
        lineTotal: "800.00",
      }),
    ]);
    expect(detailOrder.bundleOrderItems).toEqual([
      expect.objectContaining({
        bundleId: activeBundleId,
        bundleTitle: `E2E Order Bundle ${runId}`,
        imageUrl: `https://cdn.example.com/bundle-${runId}.png`,
        products: [
          {
            productId: activeProductId,
            title: `E2E Order Tee ${runId}`,
            imageUrl: `https://cdn.example.com/prod-${runId}.png`,
            variants: [
              { variantId: activeVariantId, size: "medium", color: "black" },
            ],
          },
        ],
        quantity: 1,
        unitPrice: "850.00",
        lineTotal: "850.00",
      }),
    ]);

    const [oldAnon] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, anonUserId));
    expect(oldAnon).toBeUndefined();
  });

  it("supports saved addressId checkout, ownership isolation, customer cancel, stock on delivery/return, and admin lifecycle + payment updates", async () => {
    const userA = new E2ECookieClient(server.baseUrl);
    const signUpA = await userA.post<{ user: { id: string } }>(
      "/api/auth/sign-up/email",
      {
        name: "Shopper A",
        email: `e2e-shopper-a-${runId}@test.local`,
        password: "Password123!",
        phone: "01022223333",
      },
    );
    expect(signUpA.status).toBe(200);
    const userAId = signUpA.body.user.id;
    createdUserIds.push(userAId);

    const userB = new E2ECookieClient(server.baseUrl);
    const signUpB = await userB.post<{ user: { id: string } }>(
      "/api/auth/sign-up/email",
      {
        name: "Shopper B",
        email: `e2e-shopper-b-${runId}@test.local`,
        password: "Password123!",
        phone: "01044445555",
      },
    );
    expect(signUpB.status).toBe(200);
    createdUserIds.push(signUpB.body.user.id);

    // User A saves an address
    const addrRes = await userA.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "99 Maadi St",
      name: "Maadi Home",
      phone: "01022223333",
      cityId: activeCityId,
    });
    expect(addrRes.status).toBe(201);
    const addressId = addrRes.body.data.address.addressId;
    expect(addressId).toMatch(UUID_REGEX);

    // User B cannot use User A's addressId
    const badAddrOrder = await userB.post("/api/orders", {
      addressId,
      method: "cash",
      bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
    });
    expect(badAddrOrder.status).toBe(404);

    // Inline shipping (missing addressId) and any method but cash are rejected with 400 VALIDATION_ERROR
    const inlineRejected = await userA.post<{ error: { code: string } }>(
      "/api/orders",
      {
        recipientName: "A",
        phone: "010",
        address: "X",
        cityId: activeCityId,
        method: "cash",
        bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
      },
    );
    expect(inlineRejected.status).toBe(400);
    expect(inlineRejected.body.error.code).toBe("VALIDATION_ERROR");

    const cardRejected = await userA.post<{
      error: { code: string };
    }>("/api/orders", {
      addressId,
      method: "card",
      bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
    });
    expect(cardRejected.status).toBe(400);
    expect(cardRejected.body.error.code).toBe("VALIDATION_ERROR");

    // Validation & business error cases
    expect(
      (
        await userA.post("/api/orders", {
          addressId,
          method: "cash",
          productItems: [{ variantId: inactiveVariantId, quantity: 1 }],
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await userA.post("/api/orders", {
          addressId,
          method: "cash",
          bundleItems: [{ bundleId: inactiveBundleId, quantity: 1 }],
        })
      ).status,
    ).toBe(404);

    // Saved address referencing an inactive city returns 404
    const [inactiveCityAddr] = await db
      .insert(addresses)
      .values({
        address: "Inactive City St",
        name: "Inactive City Addr",
        phone: "01022223333",
        cityId: inactiveCityId,
        customerId: userAId,
      })
      .returning({ addressId: addresses.addressId });
    expect(inactiveCityAddr).toBeDefined();
    expect(
      (
        await userA.post("/api/orders", {
          addressId: inactiveCityAddr!.addressId,
          method: "cash",
          bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await userA.post("/api/orders", {
          addressId,
          method: "cash",
          productItems: [{ variantId: activeVariantId, quantity: 500 }],
        })
      ).status,
    ).toBe(409);

    // User A creates Order 1 (will cancel); any extra recipientName/phone/email fields are stripped and resolved from saved address
    const order1Res = await userA.post<{
      success: boolean;
      data: { orderId: string };
    }>("/api/orders", {
      addressId,
      recipientName: "Ignored Override",
      phone: "01099999999",
      email: "ignored@test.local",
      productItems: [{ variantId: activeVariantId, quantity: 3 }],
    });
    expect(order1Res.status).toBe(201);
    expect(order1Res.body.success).toBe(true);
    expect(order1Res.body.data.orderId).toMatch(ORDER_ID_REGEX);

    const [createdOrder1] = await db
      .select({
        orderId: orders.orderId,
        recipientName: orders.recipientName,
        phone: orders.phone,
        email: orders.email,
      })
      .from(orders)
      .where(eq(orders.userId, userAId))
      .orderBy(desc(orders.orderId))
      .limit(1);
    expect(createdOrder1).toBeDefined();
    const order1Id = createdOrder1!.orderId;
    expect(order1Id).toBe(order1Res.body.data.orderId);
    createdOrderIds.push(order1Id);
    expect(createdOrder1!.recipientName).toBe("Maadi Home");
    expect(createdOrder1!.phone).toBe("01022223333");
    expect(createdOrder1!.email).toBe(
      `e2e-shopper-a-${runId}@test.local`,
    );

    // Stock is untouched until delivery
    const [stockAfterO1] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.variantId, activeVariantId));
    expect(stockAfterO1?.stock).toBe(10);

    // User B cannot view or cancel User A's order
    expect((await userB.get(`/api/orders/${order1Id}`)).status).toBe(404);
    expect((await userB.post(`/api/orders/${order1Id}/cancel`)).status).toBe(
      404,
    );

    // Non-admin cannot call admin status/payment endpoints
    expect(
      (await userA.put(`/api/orders/${order1Id}/status`, { status: "delivered" }))
        .status,
    ).toBe(403);

    // User A cancels Order 1 -> stock unchanged; repeat cancel -> 409
    const cancelRes = await userA.post<{
      data: { order: { status: string } };
    }>(`/api/orders/${order1Id}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.order.status).toBe("canceled");

    const [stockAfterCancel] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.variantId, activeVariantId));
    expect(stockAfterCancel?.stock).toBe(10);

    expect((await userA.post(`/api/orders/${order1Id}/cancel`)).status).toBe(
      409,
    );

    // User A creates Order 2 for admin lifecycle + payment flow
    const order2Res = await userA.post<{
      success: boolean;
      data: { orderId: string };
    }>("/api/orders", {
      addressId,
      method: "cash",
      productItems: [{ variantId: activeVariantId, quantity: 2 }],
    });
    expect(order2Res.status).toBe(201);
    expect(order2Res.body.success).toBe(true);
    expect(order2Res.body.data.orderId).toMatch(ORDER_ID_REGEX);

    const [createdOrder2] = await db
      .select({ orderId: orders.orderId })
      .from(orders)
      .where(and(eq(orders.userId, userAId), ne(orders.orderId, order1Id)))
      .orderBy(desc(orders.orderDate), desc(orders.orderId))
      .limit(1);
    expect(createdOrder2).toBeDefined();
    const order2Id = createdOrder2!.orderId;
    expect(order2Id).toBe(order2Res.body.data.orderId);
    expect(Number(order2Id.slice(3))).toBeGreaterThan(Number(order1Id.slice(3)));
    createdOrderIds.push(order2Id);

    const [createdPayment2] = await db
      .select({ paymentId: payments.paymentId })
      .from(payments)
      .where(eq(payments.orderId, order2Id));
    expect(createdPayment2).toBeDefined();
    const payment2Id = createdPayment2!.paymentId;

    const [stockAfterO2] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.variantId, activeVariantId));
    expect(stockAfterO2?.stock).toBe(10);

    // Admin signs in and manages orders
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    const adminList = await adminClient.get<{
      data: { orders: Array<{ orderId: string }> };
    }>(`/api/orders?userId=${encodeURIComponent(userAId)}&status=pending`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.orders.map((o) => o.orderId)).toContain(
      order2Id,
    );

    // Customer can update a pending order, and cannot skip steps
    const updatePending = await userA.put<{
      data: { order: { method: string } };
    }>(`/api/orders/${order2Id}`, { method: "cash" });
    expect(updatePending.status).toBe(200);
    expect(updatePending.body.data.order.method).toBe("cash");

    expect(
      (
        await adminClient.put(`/api/orders/${order2Id}/status`, {
          status: "delivered",
        })
      ).status,
    ).toBe(409);

    // Valid order transitions: pending -> confirmed -> shipped -> delivered -> returned
    for (const nextStatus of ["confirmed", "shipped", "delivered", "returned"]) {
      const trRes = await adminClient.put<{
        data: { order: { status: string } };
      }>(`/api/orders/${order2Id}/status`, { status: nextStatus });
      expect(trRes.status).toBe(200);
      expect(trRes.body.data.order.status).toBe(nextStatus);

      if (nextStatus === "confirmed") {
        // Customer cannot update order once confirmed
        expect(
          (await userA.put(`/api/orders/${order2Id}`, { method: "cash" })).status,
        ).toBe(409);
      }
      if (nextStatus === "delivered") {
        // Delivery takes the 2 items out of stock: 10 -> 8
        const [stockAfterDelivery] = await db
          .select({ stock: productVariants.stock })
          .from(productVariants)
          .where(eq(productVariants.variantId, activeVariantId));
        expect(stockAfterDelivery?.stock).toBe(8);
      }
      if (nextStatus === "shipped") {
        // Customer cannot cancel order once shipped
        expect(
          (await userA.post(`/api/orders/${order2Id}/cancel`)).status,
        ).toBe(409);
      }
    }

    // Customer can cancel a confirmed order (before shipped),
    // and can add items + change address while pending
    const secondAddrRes = await userA.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "10 Zamalek Ave",
      name: "Zamalek Office",
      phone: "01077776666",
      cityId: activeCityId,
    });
    expect(secondAddrRes.status).toBe(201);
    const secondAddressId = secondAddrRes.body.data.address.addressId;

    const order3Res = await userA.post<{
      success: boolean;
      data: { orderId: string };
    }>("/api/orders", {
      addressId,
      method: "cash",
      productItems: [{ variantId: activeVariantId, quantity: 1 }],
    });
    expect(order3Res.status).toBe(201);
    const order3Id = order3Res.body.data.orderId;
    createdOrderIds.push(order3Id);

    const addItemsAndAddr = await userA.put<{
      data: {
        order: {
          address: string;
          recipientName: string;
          subtotal: string;
          totalAmount: string;
          productItems: Array<{ variantId: string; quantity: number }>;
          bundleItems: Array<{ bundleId: string; quantity: number }>;
        };
      };
    }>(`/api/orders/${order3Id}`, {
      addressId: secondAddressId,
      productItems: [{ variantId: activeVariantId, quantity: 2 }],
      bundleItems: [{ bundleId: activeBundleId, quantity: 1 }],
    });
    expect(addItemsAndAddr.status).toBe(200);
    expect(addItemsAndAddr.body.data.order.address).toBe("10 Zamalek Ave");
    expect(addItemsAndAddr.body.data.order.recipientName).toBe("Zamalek Office");
    expect(addItemsAndAddr.body.data.order.subtotal).toBe("1650.00");
    expect(addItemsAndAddr.body.data.order.totalAmount).toBe("1730.00");
    expect(addItemsAndAddr.body.data.order.productItems).toHaveLength(1);
    expect(addItemsAndAddr.body.data.order.productItems[0]?.quantity).toBe(2);
    expect(addItemsAndAddr.body.data.order.bundleItems).toHaveLength(1);

    const confirmO3 = await adminClient.put(`/api/orders/${order3Id}/status`, {
      status: "confirmed",
    });
    expect(confirmO3.status).toBe(200);

    expect(
      (
        await userA.put(`/api/orders/${order3Id}`, {
          addressId,
        })
      ).status,
    ).toBe(409);

    const cancelConfirmed = await userA.post<{
      data: { order: { status: string } };
    }>(`/api/orders/${order3Id}/cancel`);
    expect(cancelConfirmed.status).toBe(200);
    expect(cancelConfirmed.body.data.order.status).toBe("canceled");

    // Customer cannot update canceled order
    expect(
      (await userA.put(`/api/orders/${order1Id}`, { method: "cash" })).status,
    ).toBe(409);

    // Returning Order 2 put its items back (8 -> 10); canceling Order 3 changed nothing
    const [stockAfterReturn] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.variantId, activeVariantId));
    expect(stockAfterReturn?.stock).toBe(10);

    // Terminal status rejects further transitions
    expect(
      (
        await adminClient.put(`/api/orders/${order2Id}/status`, {
          status: "delivered",
        })
      ).status,
    ).toBe(409);

    // Payment transitions: pending -> paid -> refunded (+ providerRef)
    const payPaid = await adminClient.put<{
      data: { payment: { status: string; providerRef: string | null } };
    }>(`/api/orders/${order2Id}/payments/${payment2Id}`, {
      status: "paid",
      providerRef: "PAYMOB-98765",
    });
    expect(payPaid.status).toBe(200);
    expect(payPaid.body.data.payment).toMatchObject({
      status: "paid",
      providerRef: "PAYMOB-98765",
    });

    const payRefunded = await adminClient.put<{
      data: { payment: { status: string } };
    }>(`/api/orders/${order2Id}/payments/${payment2Id}`, {
      status: "refunded",
    });
    expect(payRefunded.status).toBe(200);
    expect(payRefunded.body.data.payment.status).toBe("refunded");

    // Refunded is terminal
    expect(
      (
        await adminClient.put(`/api/orders/${order2Id}/payments/${payment2Id}`, {
          status: "paid",
        })
      ).status,
    ).toBe(409);
  });
});
