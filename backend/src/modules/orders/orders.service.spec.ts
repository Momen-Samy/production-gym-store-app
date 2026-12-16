jest.mock("./orders.repository", () => ({
  ordersRepository: {},
}));

import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../common/errors/app-error";
import type { SessionUser } from "../../common/types/express";
import type { DbTransaction } from "../../config/database";
import type { TransactionRunner } from "../auth/anonymous-account-linker";
import {
  idParamSchema,
  orderCreateSchema,
  orderListQuerySchema,
  orderPaymentParamsSchema,
  orderPaymentUpdateSchema,
  orderStatusUpdateSchema,
  orderUpdateSchema,
  userOrderStatsQuerySchema,
  type BundleComponentRow,
  type OrderBundleRow,
  type OrderByIdResponse,
  type OrderByIdRow,
  type OrderCityRow,
  type OrderDetails,
  type OrderListItem,
  type OrderPaymentResponse,
  type LockedVariantProductRow,
  type UserOrderStats,
} from "./orders.dto";
import type { OrdersRepository } from "./orders.repository";
import {
  OrdersService,
  resolveBundlePicks,
  shippingCentsFor,
  type OrderSettings,
  type OrderSettingsLoader,
} from "./orders.service";

const USER_1 = "11111111-1111-4111-8111-111111111111";
const USER_2 = "11111111-1111-4111-8111-111111111112";
const ADMIN_1 = "11111111-1111-4111-8111-111111111199";
const ANON_1 = "11111111-1111-4111-8111-1111111111aa";

const CITY_1 = "22222222-2222-4222-8222-222222222221";
const ADDR_5 = "33333333-3333-4333-8333-333333333305";
const ADDR_MISSING = "33333333-3333-4333-8333-333333333999";

const PROD_1 = "44444444-4444-4444-8444-444444444401";
const PROD_BUNDLE_COMPONENT = "44444444-4444-4444-8444-444444444402";
const PROD_MISSING = "44444444-4444-4444-8444-444444444999";
const VAR_10 = "55555555-5555-4555-8555-555555555510";
const VAR_11 = "55555555-5555-4555-8555-555555555511";
const TOKEN_1 = "77777777-7777-4777-8777-777777777701";
const BUNDLE_20 = "66666666-6666-4666-8666-666666666620";

const ORDER_100 = "po-1000";
const ORDER_101 = "po-1001";
const ORDER_MISSING = "po-9999";

const PAY_1 = "88888888-8888-4888-8888-888888888801";
const PAY_MISSING = "88888888-8888-4888-8888-888888888999";

function makeOrdersRepoMock(): jest.Mocked<OrdersRepository> {
  return {
    listOrders: jest.fn(),
    getUserOrderStats: jest.fn(),
    getOrderById: jest.fn(),
    getOrderDetailsById: jest.fn(),
    getOrderIdByAccessToken: jest.fn(),
    getOrderSummaryForUpdate: jest.fn(),
    getCustomerAddressById: jest.fn(),
    getCityById: jest.fn(),
    getCityByName: jest.fn().mockResolvedValue(activeCity),
    lockVariantsWithProducts: jest.fn(),
    getBundlesByIds: jest.fn(),
    getBundleComponents: jest.fn().mockResolvedValue([bundleComponent1]),
    countOpenOrdersByPhone: jest.fn().mockResolvedValue(0),
    decrementVariantStock: jest.fn(),
    incrementVariantStock: jest.fn(),
    insertOrder: jest.fn(),
    insertProductOrderItems: jest.fn(),
    insertBundleOrderItems: jest.fn(),
    insertPayment: jest.fn(),
    insertOrderStatusHistory: jest.fn(),
    updateOrderStatus: jest.fn(),
    updateOrder: jest.fn(),
    deleteProductOrderItems: jest.fn(),
    deleteBundleOrderItems: jest.fn(),
    syncPendingPayment: jest.fn(),
    getOrderStockItems: jest.fn(),
    getPaymentForUpdate: jest.fn(),
    updatePayment: jest.fn(),
    transferCustomerOrders: jest.fn(),
  };
}

function makeSettings(
  overrides: Partial<OrderSettings> = {},
): OrderSettingsLoader {
  return async () => ({
    freeShippingThreshold: null,
    maxOpenOrdersPerPhone: 3,
    ...overrides,
  });
}

function makeTxRunner(
  fakeTx: DbTransaction = {} as DbTransaction,
): TransactionRunner {
  return jest.fn(async (fn) => fn(fakeTx)) as unknown as TransactionRunner;
}

function makeUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: USER_1,
    email: "user@test.com",
    name: "Test User",
    phone: "01012345678",
    role: "user",
    isAnonymous: false,
    ...overrides,
  } as SessionUser;
}

const activeCity: OrderCityRow = {
  cityId: CITY_1,
  cityName: "Cairo",
  shippingPrice: "95.00",
  isActive: true,
};

const variantRow1: LockedVariantProductRow = {
  variantId: VAR_10,
  productId: PROD_1,
  size: "medium",
  color: "black",
  stock: 8,
  variantIsActive: true,
  productTitle: "Compression Tee",
  productPrice: "500.00",
  productPriceAfterDiscount: "400.00",
  productIsActive: true,
};

const bundleComponent1: BundleComponentRow = {
  bundleId: BUNDLE_20,
  productId: PROD_BUNDLE_COMPONENT,
  variantId: VAR_11,
  stock: 5,
  isAvailable: true,
};

const bundleRow1: OrderBundleRow = {
  bundleId: BUNDLE_20,
  title: "Starter Pack",
  price: "1000.00",
  priceAfterDiscount: "850.00",
  isActive: true,
};

const sampleOrderDetails: OrderDetails = {
  orderId: ORDER_100,
  userId: USER_1,
  recipientName: "Test User",
  phone: "01012345678",
  email: "user@test.com",
  address: "12 Tahrir St",
  cityName: "Cairo",
  subtotal: "1650.00",
  shippingPrice: "95.00",
  totalAmount: "1745.00",
  status: "pending",
  statusUpdatedBy: null,
  statusUpdatedByName: null,
  method: "cash",
  orderDate: "2026-12-01",
  updatedAt: "2026-12-01",
  productItems: [
    {
      orderItemId: "item-1",
      productId: PROD_1,
      variantId: VAR_10,
      productTitle: "Compression Tee",
      size: "medium",
      color: "black",
      imageUrl: "https://cdn.example.com/p1.png",
      quantity: 2,
      unitPrice: "400.00",
      lineTotal: "800.00",
    },
  ],
  bundleItems: [
    {
      orderItemId: "item-2",
      bundleId: BUNDLE_20,
      bundleTitle: "Starter Pack",
      imageUrl: "https://cdn.example.com/b1.png",
      picks: [],
      quantity: 1,
      unitPrice: "850.00",
      lineTotal: "850.00",
    },
  ],
  payments: [
    {
      paymentId: PAY_1,
      orderId: ORDER_100,
      amount: "1745.00",
      method: "cash",
      status: "pending",
      providerRef: null,
      paymentDate: "2026-12-01",
      updatedAt: "2026-12-01",
    },
  ],
};

describe("orders DTO schemas", () => {
  it("validates idParamSchema and orderPaymentParamsSchema", () => {
    expect(idParamSchema.parse({ id: `  ${ORDER_100}  ` })).toEqual({
      id: ORDER_100,
    });
    expect(idParamSchema.parse({ id: "PO-1001" })).toEqual({
      id: "po-1001",
    });
    expect(idParamSchema.parse({ id: "po-10000" })).toEqual({
      id: "po-10000",
    });
    expect(
      idParamSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111" })
        .success,
    ).toBe(false);
    expect(idParamSchema.safeParse({ id: "po-999" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "po-0" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "12" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);

    expect(
      orderPaymentParamsSchema.parse({ id: "PO-1000", paymentId: PAY_1 }),
    ).toEqual({ id: ORDER_100, paymentId: PAY_1 });
    expect(
      orderPaymentParamsSchema.safeParse({ id: ORDER_100, paymentId: "-1" })
        .success,
    ).toBe(false);
  });

  it("validates orderListQuerySchema and strips unknown fields", () => {
    expect(
      orderListQuerySchema.parse({
        status: "pending",
        userId: `  ${USER_1}  `,
        extra: "ignored",
      }),
    ).toEqual({ status: "pending", userId: USER_1 });

    expect(
      orderListQuerySchema.safeParse({ status: "unknown" }).success,
    ).toBe(false);
    expect(orderListQuerySchema.safeParse({ userId: "   " }).success).toBe(
      false,
    );
    expect(orderListQuerySchema.safeParse({ userId: "not-uuid" }).success).toBe(
      false,
    );
  });

  describe("orderCreateSchema", () => {
    it("accepts UUID addressId, defaults method to cash and item arrays, and strips removed shipping and extra fields", () => {
      const parsed = orderCreateSchema.parse({
        addressId: `  ${ADDR_5}  `,
        recipientName: "Ali Hassan",
        phone: "01012345678",
        email: "ali@test.com",
        address: "10 Nile St",
        cityId: CITY_1,
        productItems: [{ variantId: VAR_10, quantity: 2, ignored: true }],
        hackedTotal: 1,
      });

      expect(parsed).toEqual({
        addressId: ADDR_5,
        method: "cash",
        productItems: [{ variantId: VAR_10, quantity: 2 }],
        bundleItems: [],
      });
    });

    it("accepts bundleItems with productItems defaulting to empty array", () => {
      const parsed = orderCreateSchema.parse({
        addressId: ADDR_5,
        method: "cash",
        bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
      });

      expect(parsed).toEqual({
        addressId: ADDR_5,
        method: "cash",
        productItems: [],
        bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
      });
    });

    it("rejects missing/invalid addressId, any method but cash, empty items, and duplicate variant/bundle IDs", () => {
      expect(
        orderCreateSchema.safeParse({
          recipientName: "Ali",
          phone: "01012345678",
          address: "10 Nile St",
          cityId: CITY_1,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
        }).success,
      ).toBe(false);

      expect(
        orderCreateSchema.safeParse({
          addressId: 1,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
        }).success,
      ).toBe(false);

      expect(
        orderCreateSchema.safeParse({
          addressId: "not-a-uuid",
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
        }).success,
      ).toBe(false);

      for (const method of ["card", "wallet", "bitcoin"]) {
        expect(
          orderCreateSchema.safeParse({
            addressId: ADDR_5,
            method,
            productItems: [{ variantId: VAR_10, quantity: 1 }],
          }).success,
        ).toBe(false);
      }

      expect(
        orderCreateSchema.safeParse({
          addressId: ADDR_5,
          method: "bitcoin",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
        }).success,
      ).toBe(false);

      expect(
        orderCreateSchema.safeParse({
          addressId: ADDR_5,
          method: "cash",
          productItems: [],
          bundleItems: [],
        }).success,
      ).toBe(false);

      expect(
        orderCreateSchema.safeParse({
          addressId: ADDR_5,
          method: "cash",
          productItems: [
            { variantId: VAR_10, quantity: 1 },
            { variantId: VAR_10, quantity: 2 },
          ],
        }).success,
      ).toBe(false);

      expect(
        orderCreateSchema.safeParse({
          addressId: ADDR_5,
          method: "cash",
          bundleItems: [
            { bundleId: BUNDLE_20, quantity: 1 },
            { bundleId: BUNDLE_20, quantity: 3 },
          ],
        }).success,
      ).toBe(false);
    });
  });

  it("validates orderStatusUpdateSchema, orderUpdateSchema and orderPaymentUpdateSchema", () => {
    expect(orderStatusUpdateSchema.parse({ status: "confirmed" })).toEqual({
      status: "confirmed",
    });
    expect(orderStatusUpdateSchema.parse({ status: "shipped" })).toEqual({
      status: "shipped",
    });
    expect(orderStatusUpdateSchema.parse({ status: "delivered" })).toEqual({
      status: "delivered",
    });
    expect(
      orderStatusUpdateSchema.safeParse({ status: "invalid" }).success,
    ).toBe(false);
    expect(
      orderListQuerySchema.safeParse({ status: "shipped" }).success,
    ).toBe(true);
    expect(
      orderListQuerySchema.safeParse({ status: "confirmed" }).success,
    ).toBe(true);

    expect(orderUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      orderUpdateSchema.safeParse({ productItems: [], bundleItems: [] }).success,
    ).toBe(false);
    expect(orderUpdateSchema.parse({ addressId: ADDR_5 })).toEqual({
      addressId: ADDR_5,
    });
    expect(orderUpdateSchema.safeParse({ method: "card" }).success).toBe(false);

    expect(
      orderPaymentUpdateSchema.parse({
        status: "paid",
        providerRef: "  TXN-123  ",
      }),
    ).toEqual({ status: "paid", providerRef: "TXN-123" });
    expect(orderPaymentUpdateSchema.parse({ providerRef: null })).toEqual({
      providerRef: null,
    });
    expect(orderPaymentUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      orderPaymentUpdateSchema.safeParse({ providerRef: "   " }).success,
    ).toBe(false);
  });

  it("validates userOrderStatsQuerySchema with omitted, comma-separated, and invalid UUIDs", () => {
    expect(userOrderStatsQuerySchema.parse({})).toEqual({});
    expect(
      userOrderStatsQuerySchema.parse({ userIds: ` ${USER_1} , ${USER_2} ` }),
    ).toEqual({ userIds: [USER_1, USER_2] });
    expect(
      userOrderStatsQuerySchema.safeParse({ userIds: "not-a-uuid" }).success,
    ).toBe(false);
  });
});

describe("OrdersService", () => {
  it("forces own userId for non-admin getOrders while allowing admin filters", async () => {
    const repo = makeOrdersRepoMock();
    const service = new OrdersService(repo, makeTxRunner(), makeSettings());
    const rows: OrderListItem[] = [];
    repo.listOrders.mockResolvedValue(rows);

    await service.getOrders(makeUser({ id: USER_1, role: "user" }), {
      status: "pending",
      userId: USER_2,
    });
    expect(repo.listOrders).toHaveBeenCalledWith({
      status: "pending",
      userId: USER_1,
    });

    await service.getOrders(makeUser({ id: ADMIN_1, role: "admin" }), {
      status: "delivered",
      userId: USER_2,
    });
    expect(repo.listOrders).toHaveBeenCalledWith({
      status: "delivered",
      userId: USER_2,
    });
  });

  it("forwards userIds filter to repo.getUserOrderStats", async () => {
    const repo = makeOrdersRepoMock();
    const service = new OrdersService(repo, makeTxRunner(), makeSettings());
    const stats: UserOrderStats[] = [
      { userId: USER_1, total: 3, delivered: 1, returned: 1, canceled: 1 },
    ];
    repo.getUserOrderStats.mockResolvedValue(stats);

    const res = await service.getUserOrderStats({ userIds: [USER_1] });
    expect(repo.getUserOrderStats).toHaveBeenCalledWith([USER_1]);
    expect(res).toEqual(stats);

    await service.getUserOrderStats({});
    expect(repo.getUserOrderStats).toHaveBeenCalledWith(undefined);
  });

  it("enforces ownership on getOrderById for non-admin, strips userId, and allows admin", async () => {
    const repo = makeOrdersRepoMock();
    const service = new OrdersService(repo, makeTxRunner(), makeSettings());

    const row: OrderByIdRow = {
      orderId: ORDER_100,
      userId: USER_1,
      recipientName: "Test User",
      phone: "01012345678",
      email: "user@test.com",
      address: "12 Tahrir St",
      cityName: "Cairo",
      subtotal: "1650.00",
      shippingPrice: "95.00",
      status: "pending",
      statusUpdatedBy: null,
      statusUpdatedByName: null,
      method: "cash",
      orderDate: "2026-12-01",
      updatedAt: "2026-12-01",
      totalAmount: "1745.00",
      productOrderItems: [
        {
          orderItemId: "item-1",
          productId: PROD_1,
          productTitle: "Compression Tee",
          imageUrl: "https://cdn.example.com/p1.png",
          variant: { variantId: VAR_10, size: "medium", color: "black" },
          quantity: 2,
          unitPrice: "400.00",
          lineTotal: "800.00",
        },
      ],
      bundleOrderItems: [
        {
          orderItemId: "item-2",
          bundleId: BUNDLE_20,
          bundleTitle: "Starter Pack",
          imageUrl: "https://cdn.example.com/b1.png",
          products: [
            {
              productId: PROD_1,
              title: "Compression Tee",
              imageUrl: "https://cdn.example.com/p1.png",
              variants: [{ variantId: VAR_10, size: "medium", color: "black" }],
            },
          ],
          quantity: 1,
          unitPrice: "850.00",
          lineTotal: "850.00",
        },
      ],
      statusHistory: [],
    };

    const expectedResponse: OrderByIdResponse = {
      orderId: row.orderId,
      recipientName: row.recipientName,
      phone: row.phone,
      email: row.email,
      address: row.address,
      cityName: row.cityName,
      subtotal: row.subtotal,
      shippingPrice: row.shippingPrice,
      status: row.status,
      statusUpdatedBy: row.statusUpdatedBy,
      statusUpdatedByName: row.statusUpdatedByName,
      method: row.method,
      orderDate: row.orderDate,
      updatedAt: row.updatedAt,
      totalAmount: row.totalAmount,
      productOrderItems: row.productOrderItems,
      bundleOrderItems: row.bundleOrderItems,
      statusHistory: row.statusHistory,
    };

    repo.getOrderDetailsById.mockResolvedValue(row);

    const ownerResult = await service.getOrderById(
      ORDER_100,
      makeUser({ id: USER_1 }),
    );
    expect(ownerResult).toEqual(expectedResponse);
    expect("userId" in ownerResult).toBe(false);

    await expect(
      service.getOrderById(ORDER_100, makeUser({ id: ADMIN_1, role: "admin" })),
    ).resolves.toEqual(expectedResponse);
    await expect(
      service.getOrderById(ORDER_100, makeUser({ id: USER_2 })),
    ).rejects.toThrow(NotFoundError);

    repo.getOrderDetailsById.mockResolvedValue(null);
    await expect(
      service.getOrderById(
        ORDER_MISSING,
        makeUser({ id: ADMIN_1, role: "admin" }),
      ),
    ).rejects.toThrow(NotFoundError);
  });

  describe("createOrder", () => {
    it("resolves shipping from saved addressId with discounted product and bundle, leaves stock alone, and creates pending payment", async () => {
      const repo = makeOrdersRepoMock();
      const fakeTx = {} as DbTransaction;
      const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "12 Tahrir St",
        name: "Test User",
        phone: "01012345678",
        cityId: CITY_1,
      });
      repo.getCityById.mockResolvedValue(activeCity);
      repo.lockVariantsWithProducts.mockResolvedValue([variantRow1]);
      repo.getBundlesByIds.mockResolvedValue([bundleRow1]);
      repo.decrementVariantStock.mockResolvedValue(true);
      repo.insertOrder.mockResolvedValue({ orderId: ORDER_100, accessToken: TOKEN_1 });
      repo.insertProductOrderItems.mockResolvedValue();
      repo.insertBundleOrderItems.mockResolvedValue();
      repo.insertPayment.mockResolvedValue(sampleOrderDetails.payments[0]!);
      repo.insertOrderStatusHistory.mockResolvedValue();

      const result = await service.createOrder(makeUser(), {
        addressId: ADDR_5,
        method: "cash",
        productItems: [{ variantId: VAR_10, quantity: 2 }],
        bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
      });

      expect(result).toEqual({ orderId: ORDER_100, accessToken: TOKEN_1 });
      expect(repo.getCustomerAddressById).toHaveBeenCalledWith(
        fakeTx,
        USER_1,
        ADDR_5,
      );
      expect(repo.getOrderById).not.toHaveBeenCalled();
      expect(repo.decrementVariantStock).not.toHaveBeenCalled();
      expect(repo.insertOrder).toHaveBeenCalledWith(fakeTx, {
        userId: USER_1,
        recipientName: "Test User",
        phone: "01012345678",
        email: "user@test.com",
        address: "12 Tahrir St",
        cityName: "Cairo",
        subtotal: "1650.00",
        shippingPrice: "95.00",
        method: "cash",
      });
      expect(repo.insertProductOrderItems).toHaveBeenCalledWith(
        fakeTx,
        ORDER_100,
        [{ productId: PROD_1, variantId: VAR_10, quantity: 2, unitPrice: "400.00" }],
      );
      expect(repo.insertBundleOrderItems).toHaveBeenCalledWith(
        fakeTx,
        ORDER_100,
        [
          {
            bundleId: BUNDLE_20,
            quantity: 1,
            unitPrice: "850.00",
            variants: [{ productId: PROD_BUNDLE_COMPONENT, variantId: VAR_11 }],
          },
        ],
      );
      expect(repo.insertOrderStatusHistory).toHaveBeenCalledWith(fakeTx, {
        orderId: ORDER_100,
        status: "pending",
        actorRole: "customer",
        actorId: USER_1,
        actorName: "Test User",
      });
      expect(repo.insertPayment).toHaveBeenCalledWith(fakeTx, {
        orderId: ORDER_100,
        amount: "1745.00",
        method: "cash",
        status: "pending",
      });
    });

    it("resolves saved addressId, defaults guest email to null, and charges the full price when the discount is 0", async () => {
      const repo = makeOrdersRepoMock();
      const fakeTx = {} as DbTransaction;
      const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "Saved Street 5",
        name: "Home",
        phone: null,
        cityId: CITY_1,
      });
      repo.getCityById.mockResolvedValue({
        cityId: CITY_1,
        cityName: "Free Zone",
        shippingPrice: "0.00",
        isActive: true,
      });
      repo.getBundlesByIds.mockResolvedValue([
        {
          bundleId: BUNDLE_20,
          title: "Promo Pack",
          price: "100.00",
          priceAfterDiscount: "0.00",
          isActive: true,
        },
      ]);
      repo.insertOrder.mockResolvedValue({ orderId: ORDER_101, accessToken: TOKEN_1 });
      repo.insertBundleOrderItems.mockResolvedValue();

      const guest = makeUser({
        id: ANON_1,
        isAnonymous: true,
        email: "anon@guest.local",
        phone: "01055556666",
      });

      const result = await service.createOrder(guest, {
        addressId: ADDR_5,
        method: "cash",
        productItems: [],
        bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
      });

      expect(result).toEqual({ orderId: ORDER_101, accessToken: TOKEN_1 });
      expect(repo.getOrderById).not.toHaveBeenCalled();
      expect(repo.insertOrder).toHaveBeenCalledWith(fakeTx, {
        userId: ANON_1,
        recipientName: "Home",
        phone: "01055556666",
        email: null,
        address: "Saved Street 5",
        cityName: "Free Zone",
        subtotal: "100.00",
        shippingPrice: "0.00",
        method: "cash",
      });
      expect(repo.insertPayment).toHaveBeenCalledTimes(1);
    });

    it("throws BadRequestError PHONE_REQUIRED when saved address and user both lack phone", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "Saved St",
        name: "Home",
        phone: null,
        cityId: CITY_1,
      });

      await expect(
        service.createOrder(makeUser({ phone: "" }), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
          bundleItems: [],
        }),
      ).rejects.toThrow(BadRequestError);
    });

    it("rejects missing address, missing/inactive city, missing/inactive variant, mismatch, insufficient stock, and missing/inactive bundle", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      // Missing addressId
      repo.getCustomerAddressById.mockResolvedValue(null);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_MISSING,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
          bundleItems: [],
        }),
      ).rejects.toThrow(NotFoundError);

      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "Addr",
        name: "Ali",
        phone: "010",
        cityId: CITY_1,
      });

      // Inactive city
      repo.getCityById.mockResolvedValue({ ...activeCity, isActive: false });
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
          bundleItems: [],
        }),
      ).rejects.toThrow(NotFoundError);

      // Inactive variant
      repo.getCityById.mockResolvedValue(activeCity);
      repo.lockVariantsWithProducts.mockResolvedValue([
        { ...variantRow1, variantIsActive: false },
      ]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
          bundleItems: [],
        }),
      ).rejects.toThrow(NotFoundError);

      // Variant-product mismatch
      repo.lockVariantsWithProducts.mockResolvedValue([variantRow1]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [
            { variantId: VAR_10, productId: PROD_MISSING, quantity: 1 },
          ],
          bundleItems: [],
        }),
      ).rejects.toThrow(BadRequestError);

      // Insufficient stock
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 50 }],
          bundleItems: [],
        }),
      ).rejects.toThrow(ConflictError);

      // Inactive bundle
      repo.getBundlesByIds.mockResolvedValue([
        { ...bundleRow1, isActive: false },
      ]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [],
          bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("order rules", () => {
    function setUpCheckout(repo: jest.Mocked<OrdersRepository>): void {
      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "12 Tahrir St",
        name: "Test User",
        phone: "01012345678",
        cityId: CITY_1,
      });
      repo.getCityById.mockResolvedValue(activeCity);
      repo.lockVariantsWithProducts.mockResolvedValue([variantRow1]);
      repo.getBundlesByIds.mockResolvedValue([bundleRow1]);
      repo.insertOrder.mockResolvedValue({
        orderId: ORDER_100,
        accessToken: TOKEN_1,
      });
    }

    it("applies the free shipping threshold in piasters", () => {
      expect(shippingCentsFor("95.00", 150000, null)).toBe(9500);
      expect(shippingCentsFor("95.00", 149999, 150000)).toBe(9500);
      expect(shippingCentsFor("95.00", 150000, 150000)).toBe(0);
    });

    it("charges no shipping when the subtotal reaches the threshold, and full shipping below it", async () => {
      const repo = makeOrdersRepoMock();
      setUpCheckout(repo);
      const order = {
        addressId: ADDR_5,
        method: "cash" as const,
        productItems: [{ variantId: VAR_10, quantity: 2 }],
        bundleItems: [],
      };

      await new OrdersService(
        repo,
        makeTxRunner(),
        makeSettings({ freeShippingThreshold: 80000 }),
      ).createOrder(makeUser(), order);
      expect(repo.insertOrder).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ subtotal: "800.00", shippingPrice: "0.00" }),
      );
      expect(repo.insertPayment).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ amount: "800.00" }),
      );

      await new OrdersService(
        repo,
        makeTxRunner(),
        makeSettings({ freeShippingThreshold: 80001 }),
      ).createOrder(makeUser(), order);
      expect(repo.insertOrder).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ subtotal: "800.00", shippingPrice: "95.00" }),
      );
    });

    it("recalculates shipping when a pending order's items change", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(
        repo,
        makeTxRunner(),
        makeSettings({ freeShippingThreshold: 100000 }),
      );
      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      repo.getOrderById.mockResolvedValue({
        ...sampleOrderDetails,
        bundleItems: [],
        subtotal: "800.00",
        shippingPrice: "95.00",
      });
      repo.lockVariantsWithProducts.mockResolvedValue([variantRow1]);

      await service.updateOrder(ORDER_100, makeUser(), {
        productItems: [{ variantId: VAR_10, quantity: 3 }],
      });

      expect(repo.getCityByName).toHaveBeenCalledWith(expect.anything(), "Cairo");
      expect(repo.updateOrder).toHaveBeenCalledWith(
        expect.anything(),
        ORDER_100,
        { subtotal: "1200.00", shippingPrice: "0.00" },
      );
      expect(repo.syncPendingPayment).toHaveBeenCalledWith(
        expect.anything(),
        ORDER_100,
        "1200.00",
        "cash",
      );
    });

    it("checks bundle contents against stock, including variants also ordered on their own", async () => {
      const repo = makeOrdersRepoMock();
      setUpCheckout(repo);
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getBundleComponents.mockResolvedValue([
        { ...bundleComponent1, variantId: VAR_10, stock: 8 },
      ]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 6 }],
          bundleItems: [{ bundleId: BUNDLE_20, quantity: 3 }],
        }),
      ).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });

      repo.getBundleComponents.mockResolvedValue([
        { ...bundleComponent1, isAvailable: false },
      ]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [],
          bundleItems: [{ bundleId: BUNDLE_20, quantity: 1 }],
        }),
      ).rejects.toMatchObject({ code: "BUNDLE_UNAVAILABLE" });

      repo.getBundleComponents.mockResolvedValue([bundleComponent1]);
      await expect(
        service.createOrder(makeUser(), {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 2 }],
          bundleItems: [{ bundleId: BUNDLE_20, quantity: 5 }],
        }),
      ).resolves.toEqual({ orderId: ORDER_100, accessToken: TOKEN_1 });
      expect(repo.insertOrder).toHaveBeenCalledTimes(1);
    });

    it("refuses a new order when the phone already has the maximum open orders", async () => {
      const repo = makeOrdersRepoMock();
      setUpCheckout(repo);
      const service = new OrdersService(
        repo,
        makeTxRunner(),
        makeSettings({ maxOpenOrdersPerPhone: 2 }),
      );
      const order = {
        addressId: ADDR_5,
        method: "cash" as const,
        productItems: [{ variantId: VAR_10, quantity: 1 }],
        bundleItems: [],
      };

      repo.countOpenOrdersByPhone.mockResolvedValue(2);
      await expect(service.createOrder(makeUser(), order)).rejects.toMatchObject({
        code: "TOO_MANY_OPEN_ORDERS",
        statusCode: 409,
      });
      expect(repo.countOpenOrdersByPhone).toHaveBeenCalledWith(
        expect.anything(),
        "01012345678",
      );
      expect(repo.insertOrder).not.toHaveBeenCalled();

      repo.countOpenOrdersByPhone.mockResolvedValue(1);
      await expect(service.createOrder(makeUser(), order)).resolves.toEqual({
        orderId: ORDER_100,
        accessToken: TOKEN_1,
      });
    });

    it("reads an order by its link token without exposing the owner", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());
      const row = { userId: USER_1, orderId: ORDER_100 } as OrderByIdRow;

      repo.getOrderIdByAccessToken.mockResolvedValue(ORDER_100);
      repo.getOrderDetailsById.mockResolvedValue(row);
      await expect(service.getOrderByAccessToken(TOKEN_1)).resolves.toEqual({
        orderId: ORDER_100,
      });

      repo.getOrderIdByAccessToken.mockResolvedValue(null);
      await expect(service.getOrderByAccessToken(TOKEN_1)).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe("cancelOrder", () => {
    it("cancels own pending or confirmed order without touching stock", async () => {
      for (const status of ["pending", "confirmed"] as const) {
        const repo = makeOrdersRepoMock();
        const fakeTx = {} as DbTransaction;
        const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

        repo.getOrderSummaryForUpdate.mockResolvedValue({
          orderId: ORDER_100,
          userId: USER_1,
          status,
        });
        repo.updateOrderStatus.mockResolvedValue(true);
        repo.getOrderStockItems.mockResolvedValue([
          { variantId: VAR_10, quantity: 2 },
        ]);
        repo.incrementVariantStock.mockResolvedValue();
        repo.getOrderById.mockResolvedValue({
          ...sampleOrderDetails,
          status: "canceled",
        });

        const result = await service.cancelOrder(
          ORDER_100,
          makeUser({ id: USER_1 }),
        );
        expect(result.status).toBe("canceled");
        expect(repo.updateOrderStatus).toHaveBeenCalledWith(
          fakeTx,
          ORDER_100,
          "canceled",
          "customer",
          "Test User",
        );
        expect(repo.insertOrderStatusHistory).toHaveBeenCalledWith(fakeTx, {
          orderId: ORDER_100,
          status: "canceled",
          actorRole: "customer",
          actorId: USER_1,
          actorName: "Test User",
        });
        expect(repo.incrementVariantStock).not.toHaveBeenCalled();
        expect(repo.decrementVariantStock).not.toHaveBeenCalled();
      }
    });

    it("rejects non-owned order with 404 and shipped/delivered/returned/canceled order with 409", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      await expect(
        service.cancelOrder(ORDER_100, makeUser({ id: USER_2 })),
      ).rejects.toThrow(NotFoundError);

      for (const status of [
        "shipped",
        "delivered",
        "returned",
        "canceled",
      ] as const) {
        repo.getOrderSummaryForUpdate.mockResolvedValue({
          orderId: ORDER_100,
          userId: USER_1,
          status,
        });
        await expect(
          service.cancelOrder(ORDER_100, makeUser({ id: USER_1 })),
        ).rejects.toThrow(ConflictError);
      }
    });
  });

  describe("updateOrder", () => {
    it("updates address, method, and items on a pending order", async () => {
      const repo = makeOrdersRepoMock();
      const fakeTx = {} as DbTransaction;
      const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      repo.getOrderById
        .mockResolvedValueOnce(sampleOrderDetails)
        .mockResolvedValueOnce({
          ...sampleOrderDetails,
          address: "50 Nile St",
          cityName: "Giza",
          shippingPrice: "120.00",
          subtotal: "1250.00",
          totalAmount: "1370.00",
          method: "cash",
        });
      repo.getCustomerAddressById.mockResolvedValue({
        addressId: ADDR_5,
        address: "50 Nile St",
        name: "Test User",
        phone: "01099999999",
        cityId: CITY_1,
      });
      repo.getCityById.mockResolvedValue({
        ...activeCity,
        cityName: "Giza",
        shippingPrice: "120.00",
      });
      repo.getOrderStockItems.mockResolvedValue([
        { variantId: VAR_10, quantity: 2 },
      ]);
      repo.incrementVariantStock.mockResolvedValue();
      repo.deleteProductOrderItems.mockResolvedValue();
      repo.lockVariantsWithProducts.mockResolvedValue([variantRow1]);
      repo.decrementVariantStock.mockResolvedValue(true);
      repo.insertProductOrderItems.mockResolvedValue();
      repo.updateOrder.mockResolvedValue(true);
      repo.syncPendingPayment.mockResolvedValue();

      const updated = await service.updateOrder(
        ORDER_100,
        makeUser({ id: USER_1 }),
        {
          addressId: ADDR_5,
          method: "cash",
          productItems: [{ variantId: VAR_10, quantity: 1 }],
        },
      );

      expect(updated.method).toBe("cash");
      expect(repo.incrementVariantStock).not.toHaveBeenCalled();
      expect(repo.deleteProductOrderItems).toHaveBeenCalledWith(fakeTx, ORDER_100);
      expect(repo.decrementVariantStock).not.toHaveBeenCalled();
      expect(repo.updateOrder).toHaveBeenCalledWith(fakeTx, ORDER_100, {
        recipientName: "Test User",
        phone: "01099999999",
        email: "user@test.com",
        address: "50 Nile St",
        cityName: "Giza",
        shippingPrice: "120.00",
        subtotal: "1250.00",
        method: "cash",
      });
      expect(repo.syncPendingPayment).toHaveBeenCalledWith(
        fakeTx,
        ORDER_100,
        "1370.00",
        "cash",
      );
    });

    it("rejects non-owned orders with 404 and confirmed/shipped/delivered/returned/canceled orders with 409", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      await expect(
        service.updateOrder(ORDER_100, makeUser({ id: USER_2 }), {
          method: "cash",
        }),
      ).rejects.toThrow(NotFoundError);

      for (const status of [
        "confirmed",
        "shipped",
        "delivered",
        "returned",
        "canceled",
      ] as const) {
        repo.getOrderSummaryForUpdate.mockResolvedValue({
          orderId: ORDER_100,
          userId: USER_1,
          status,
        });
        await expect(
          service.updateOrder(ORDER_100, makeUser({ id: USER_1 }), {
            method: "cash",
          }),
        ).rejects.toThrow(ConflictError);
      }
    });

    it("rejects updates that leave an order with zero items", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      repo.getOrderById.mockResolvedValue({
        ...sampleOrderDetails,
        bundleItems: [],
      });

      await expect(
        service.updateOrder(ORDER_100, makeUser({ id: USER_1 }), {
          productItems: [],
        }),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe("updateOrderStatus", () => {
    it("allows valid transitions (pending -> confirmed -> shipped -> delivered -> returned), takes stock on delivered and restores it on returned", async () => {
      const repo = makeOrdersRepoMock();
      const fakeTx = {} as DbTransaction;
      const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

      repo.updateOrderStatus.mockResolvedValue(true);
      repo.decrementVariantStock.mockResolvedValue(true);
      repo.getOrderStockItems.mockResolvedValue([
        { variantId: VAR_10, quantity: 2 },
      ]);

      for (const [from, to] of [
        ["pending", "confirmed"],
        ["confirmed", "shipped"],
      ] as const) {
        repo.getOrderSummaryForUpdate.mockResolvedValue({
          orderId: ORDER_100,
          userId: USER_1,
          status: from,
        });
        repo.getOrderById.mockResolvedValue({
          ...sampleOrderDetails,
          status: to,
        });

        const res = await service.updateOrderStatus(
          ORDER_100,
          { status: to },
          makeUser({ id: ADMIN_1, name: "Admin User", role: "admin" }),
        );
        expect(res.status).toBe(to);
        expect(repo.updateOrderStatus).toHaveBeenCalledWith(
          fakeTx,
          ORDER_100,
          to,
          "admin",
          "Admin User",
        );
        expect(repo.insertOrderStatusHistory).toHaveBeenCalledWith(fakeTx, {
          orderId: ORDER_100,
          status: to,
          actorRole: "admin",
          actorId: ADMIN_1,
          actorName: "Admin User",
        });
        expect(repo.getOrderStockItems).not.toHaveBeenCalled();
      }

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "shipped",
      });
      repo.getOrderById.mockResolvedValue({
        ...sampleOrderDetails,
        status: "delivered",
      });
      const delivered = await service.updateOrderStatus(ORDER_100, {
        status: "delivered",
      });
      expect(delivered.status).toBe("delivered");
      expect(repo.decrementVariantStock).toHaveBeenCalledWith(fakeTx, VAR_10, 2);
      expect(repo.incrementVariantStock).not.toHaveBeenCalled();

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "delivered",
      });
      repo.getOrderStockItems.mockResolvedValue([
        { variantId: VAR_10, quantity: 2 },
      ]);
      repo.getOrderById.mockResolvedValue({
        ...sampleOrderDetails,
        status: "returned",
      });

      const returned = await service.updateOrderStatus(ORDER_100, {
        status: "returned",
      });
      expect(returned.status).toBe("returned");
      expect(repo.incrementVariantStock).toHaveBeenCalledWith(
        fakeTx,
        VAR_10,
        2,
      );

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "confirmed",
      });
      repo.getOrderById.mockResolvedValue({
        ...sampleOrderDetails,
        status: "canceled",
      });
      const canceled = await service.updateOrderStatus(ORDER_100, {
        status: "canceled",
      });
      expect(canceled.status).toBe("canceled");
      expect(repo.incrementVariantStock).toHaveBeenCalledTimes(1);
      expect(repo.decrementVariantStock).toHaveBeenCalledTimes(1);
    });

    it("refuses to deliver when stock ran out, without changing anything", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());
      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "shipped",
      });
      repo.updateOrderStatus.mockResolvedValue(true);
      repo.getOrderStockItems.mockResolvedValue([
        { variantId: VAR_10, quantity: 5 },
      ]);
      repo.decrementVariantStock.mockResolvedValue(false);

      await expect(
        service.updateOrderStatus(ORDER_100, { status: "delivered" }),
      ).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
    });

    it("rejects invalid transitions and missing orders", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue(null);
      await expect(
        service.updateOrderStatus(ORDER_MISSING, { status: "confirmed" }),
      ).rejects.toThrow(NotFoundError);

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      await expect(
        service.updateOrderStatus(ORDER_100, { status: "delivered" }),
      ).rejects.toThrow(ConflictError);

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "canceled",
      });
      await expect(
        service.updateOrderStatus(ORDER_100, { status: "confirmed" }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe("updateOrderPayment", () => {
    const pendingPayment: OrderPaymentResponse = {
      paymentId: PAY_1,
      orderId: ORDER_100,
      amount: "1745.00",
      method: "cash",
      status: "pending",
      providerRef: null,
      paymentDate: "2026-12-01",
      updatedAt: "2026-12-01",
    };

    it("updates payment status and providerRef for valid transitions", async () => {
      const repo = makeOrdersRepoMock();
      const fakeTx = {} as DbTransaction;
      const service = new OrdersService(repo, makeTxRunner(fakeTx), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      repo.getPaymentForUpdate.mockResolvedValue(pendingPayment);
      const paidPayment: OrderPaymentResponse = {
        ...pendingPayment,
        status: "paid",
        providerRef: "CH-1",
      };
      repo.updatePayment.mockResolvedValue(paidPayment);

      const res = await service.updateOrderPayment(ORDER_100, PAY_1, {
        status: "paid",
        providerRef: "CH-1",
      });
      expect(res).toEqual(paidPayment);

      // Updating providerRef only with same status is allowed
      repo.getPaymentForUpdate.mockResolvedValue(paidPayment);
      repo.updatePayment.mockResolvedValue({
        ...paidPayment,
        providerRef: "CH-2",
      });
      const res2 = await service.updateOrderPayment(ORDER_100, PAY_1, {
        status: "paid",
        providerRef: "CH-2",
      });
      expect(res2.providerRef).toBe("CH-2");
    });

    it("rejects invalid payment transitions, same-status without providerRef, and missing order/payment", async () => {
      const repo = makeOrdersRepoMock();
      const service = new OrdersService(repo, makeTxRunner(), makeSettings());

      repo.getOrderSummaryForUpdate.mockResolvedValue(null);
      await expect(
        service.updateOrderPayment(ORDER_MISSING, PAY_1, { status: "paid" }),
      ).rejects.toThrow(NotFoundError);

      repo.getOrderSummaryForUpdate.mockResolvedValue({
        orderId: ORDER_100,
        userId: USER_1,
        status: "pending",
      });
      repo.getPaymentForUpdate.mockResolvedValue(null);
      await expect(
        service.updateOrderPayment(ORDER_100, PAY_MISSING, { status: "paid" }),
      ).rejects.toThrow(NotFoundError);

      repo.getPaymentForUpdate.mockResolvedValue(pendingPayment);
      await expect(
        service.updateOrderPayment(ORDER_100, PAY_1, { status: "pending" }),
      ).rejects.toThrow(ConflictError);

      await expect(
        service.updateOrderPayment(ORDER_100, PAY_1, { status: "refunded" }),
      ).rejects.toThrow(ConflictError);
    });
  });
});

describe("resolveBundlePicks", () => {
  const shirtS = { bundleId: BUNDLE_20, productId: "p-shirt", variantId: "v-s", stock: 3, isAvailable: true };
  const shirtM = { bundleId: BUNDLE_20, productId: "p-shirt", variantId: "v-m", stock: 0, isAvailable: true };
  const shorts = { bundleId: BUNDLE_20, productId: "p-shorts", variantId: "v-sh", stock: 2, isAvailable: true };
  const hidden = { ...shirtM, variantId: "v-x", isAvailable: false };

  it("takes one picked variant per product", () => {
    expect(resolveBundlePicks(BUNDLE_20, [shirtS, shirtM, shorts], ["v-m", "v-sh"])).toEqual([
      shirtM,
      shorts,
    ]);
  });

  it("fills picks itself when every product offers one variant", () => {
    expect(resolveBundlePicks(BUNDLE_20, [shirtS, shorts], undefined)).toEqual([shirtS, shorts]);
  });

  it("asks for picks when a product offers several variants", () => {
    expect(() => resolveBundlePicks(BUNDLE_20, [shirtS, shirtM, shorts], undefined)).toThrow(
      expect.objectContaining({ code: "BUNDLE_SELECTION_REQUIRED" }),
    );
  });

  it.each([
    ["two variants of one product", ["v-s", "v-m"]],
    ["a product left out", ["v-s"]],
    ["a variant from outside the bundle", ["v-s", "v-other"]],
    ["the same variant twice", ["v-s", "v-s", "v-sh"]],
  ])("rejects %s", (_label, picks) => {
    expect(() => resolveBundlePicks(BUNDLE_20, [shirtS, shirtM, shorts], picks)).toThrow(
      expect.objectContaining({ code: "BUNDLE_SELECTION_INVALID" }),
    );
  });

  it("rejects an unavailable variant", () => {
    expect(() => resolveBundlePicks(BUNDLE_20, [shirtS, hidden, shorts], ["v-x", "v-sh"])).toThrow(
      expect.objectContaining({ code: "BUNDLE_SELECTION_INVALID" }),
    );
  });

  it("is unavailable when a product has nothing left to offer", () => {
    expect(() => resolveBundlePicks(BUNDLE_20, [hidden, shorts], undefined)).toThrow(
      expect.objectContaining({ code: "BUNDLE_UNAVAILABLE" }),
    );
  });
});
