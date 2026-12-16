import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../common/errors/app-error";
import type { SessionUser } from "../../common/types/express";
import { effectivePrice, toNumber } from "../../common/utils/money";
import { withTransaction, type DbTransaction } from "../../config/database";
import type { TransactionRunner } from "../auth/anonymous-account-linker";
import type { AdminSettings } from "../settings/settings.dto";
import { settingsService } from "../settings/settings.service";
import type {
  BundleComponentRow,
  CreatedOrder,
  InsertBundleOrderItemInput,
  InsertProductOrderItemInput,
  OrderByIdResponse,
  OrderCreateDto,
  OrderDetails,
  OrderListFilter,
  OrderListItem,
  OrderListQueryDto,
  OrderPaymentResponse,
  OrderStockItem,
  OrderPaymentUpdateDto,
  OrderStatusUpdateDto,
  OrderUpdateDto,
  UpdateOrderRepoInput,
  UserOrderStats,
  UserOrderStatsQueryDto,
} from "./orders.dto";
import type { OrderStatus, PaymentStatus } from "./orders.model";
import { ordersRepository, type OrdersRepository } from "./orders.repository";

export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  pending: ["confirmed", "canceled"],
  confirmed: ["shipped", "canceled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  returned: [],
  canceled: [],
};

export const ALLOWED_PAYMENT_STATUS_TRANSITIONS: Record<
  PaymentStatus,
  readonly PaymentStatus[]
> = {
  pending: ["paid", "failed"],
  paid: ["refunded"],
  failed: ["pending", "paid"],
  refunded: [],
};

const MAX_MONEY_CENTS = 9999999999;

function toCents(value: string | number): number {
  return Math.round(toNumber(value) * 100);
}

function centsToMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}

export type OrderSettings = Pick<
  AdminSettings,
  "freeShippingThreshold" | "maxOpenOrdersPerPhone"
>;

export type OrderSettingsLoader = () => Promise<OrderSettings>;

const loadStoreSettings: OrderSettingsLoader = () =>
  settingsService.getAdminSettings();

/** Settings amounts are piasters, the same unit as cents here. */
export function shippingCentsFor(
  cityShippingPrice: string | number,
  subtotalCents: number,
  freeShippingThreshold: number | null,
): number {
  if (freeShippingThreshold !== null && subtotalCents >= freeShippingThreshold) {
    return 0;
  }
  return toCents(cityShippingPrice);
}

type StockDemand = Map<string, { quantity: number; stock: number }>;

function addDemand(
  demand: StockDemand,
  variantId: string,
  quantity: number,
  stock: number,
): void {
  const current = demand.get(variantId);
  demand.set(variantId, {
    quantity: (current?.quantity ?? 0) + quantity,
    stock,
  });
}

function assertEnoughStock(...demands: StockDemand[]): void {
  const combined: StockDemand = new Map();
  for (const demand of demands) {
    for (const [variantId, entry] of demand) {
      addDemand(combined, variantId, entry.quantity, entry.stock);
    }
  }
  for (const [variantId, entry] of combined) {
    if (entry.stock < entry.quantity) {
      throw new ConflictError(
        `Insufficient stock for variant ${variantId}`,
        "INSUFFICIENT_STOCK",
      );
    }
  }
}

/**
 * A bundle offers one or more variants of each of its products; the customer takes one of
 * each product. Without picks, every product must offer a single variant.
 */
export function resolveBundlePicks(
  bundleId: string,
  components: BundleComponentRow[],
  variantIds: string[] | undefined,
): BundleComponentRow[] {
  const byProduct = new Map<string, BundleComponentRow[]>();
  for (const component of components) {
    const list = byProduct.get(component.productId) ?? [];
    list.push(component);
    byProduct.set(component.productId, list);
  }
  const offered = [...byProduct.values()].map((list) => list.filter((c) => c.isAvailable));
  if (offered.length === 0 || offered.some((list) => list.length === 0)) {
    throw new ConflictError(`Bundle ${bundleId} is no longer available`, "BUNDLE_UNAVAILABLE");
  }

  if (variantIds === undefined || variantIds.length === 0) {
    if (offered.some((list) => list.length > 1)) {
      throw new BadRequestError(
        `Choose a variant for each product of bundle ${bundleId}`,
        "BUNDLE_SELECTION_REQUIRED",
      );
    }
    return offered.map((list) => list[0]!);
  }

  const picked = new Set(variantIds);
  const picks = offered.map((list) => list.filter((c) => picked.has(c.variantId)));
  if (picked.size !== variantIds.length || picks.some((list) => list.length !== 1) ||
    variantIds.length !== offered.length) {
    throw new BadRequestError(
      `Pick exactly one available variant for each product of bundle ${bundleId}`,
      "BUNDLE_SELECTION_INVALID",
    );
  }
  return picks.map((list) => list[0]!);
}

interface ResolvedShippingInfo {
  recipientName: string;
  phone: string;
  email: string | null;
  address: string;
  cityId: string;
}

export class OrdersService {
  constructor(
    private readonly repo: OrdersRepository,
    private readonly runInTransaction: TransactionRunner = withTransaction,
    private readonly loadSettings: OrderSettingsLoader = loadStoreSettings,
  ) {}

  /** Stock leaves the warehouse when an order is delivered, not when it is placed. */
  private async deductOrderItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<void> {
    const items: OrderStockItem[] = await this.repo.getOrderStockItems(
      tx,
      orderId,
    );
    for (const item of items) {
      const decremented = await this.repo.decrementVariantStock(
        tx,
        item.variantId,
        item.quantity,
      );
      if (!decremented) {
        throw new ConflictError(
          `Not enough stock to deliver variant ${item.variantId}; update the stock first`,
          "INSUFFICIENT_STOCK",
        );
      }
    }
  }

  /** A returned order's items go back into stock. */
  private async restockOrderItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<void> {
    const items = await this.repo.getOrderStockItems(tx, orderId);
    for (const item of items) {
      await this.repo.incrementVariantStock(tx, item.variantId, item.quantity);
    }
  }

  private async resolveShippingInfo(
    tx: DbTransaction,
    user: SessionUser,
    addressId: string,
  ): Promise<ResolvedShippingInfo> {
    const savedAddress = await this.repo.getCustomerAddressById(
      tx,
      user.id,
      addressId,
    );
    if (!savedAddress) {
      throw new NotFoundError("Address not found", "ADDRESS_NOT_FOUND");
    }

    const userPhone = typeof user.phone === "string" ? user.phone.trim() : "";
    const phone = savedAddress.phone?.trim() || userPhone;

    if (!phone) {
      throw new BadRequestError("Phone number is required", "PHONE_REQUIRED");
    }

    const resolvedEmail = !user.isAnonymous && user.email ? user.email : null;

    return {
      recipientName: savedAddress.name,
      phone,
      email: resolvedEmail,
      address: savedAddress.address,
      cityId: savedAddress.cityId,
    };
  }

  private async prepareProductItems(
    tx: DbTransaction,
    items: OrderCreateDto["productItems"],
  ): Promise<{
    inputs: InsertProductOrderItemInput[];
    subtotalCents: number;
    demand: StockDemand;
  }> {
    const sortedProductItems = [...items].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    );
    const demand: StockDemand = new Map();
    if (sortedProductItems.length === 0) {
      return { inputs: [], subtotalCents: 0, demand };
    }

    const lockedVariants = await this.repo.lockVariantsWithProducts(
      tx,
      sortedProductItems.map((item) => item.variantId),
    );
    const variantMap = new Map(
      lockedVariants.map((row) => [row.variantId, row]),
    );

    let subtotalCents = 0;
    const inputs: InsertProductOrderItemInput[] = [];

    for (const item of sortedProductItems) {
      const row = variantMap.get(item.variantId);
      if (!row || !row.variantIsActive || !row.productIsActive) {
        throw new NotFoundError(
          `Product variant ${item.variantId} not found`,
          "VARIANT_NOT_FOUND",
        );
      }

      if (item.productId !== undefined && row.productId !== item.productId) {
        throw new BadRequestError(
          `Variant ${item.variantId} does not belong to product ${item.productId}`,
          "VARIANT_PRODUCT_MISMATCH",
        );
      }

      if (row.stock < item.quantity) {
        throw new ConflictError(
          `Insufficient stock for variant ${item.variantId}`,
          "INSUFFICIENT_STOCK",
        );
      }
      addDemand(demand, item.variantId, item.quantity, row.stock);

      const unitCents = Math.round(
        effectivePrice(row.productPrice, row.productPriceAfterDiscount) * 100,
      );
      subtotalCents += unitCents * item.quantity;

      inputs.push({
        productId: row.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice: centsToMoney(unitCents),
      });
    }

    return { inputs, subtotalCents, demand };
  }

  private async prepareBundleItems(
    tx: DbTransaction,
    items: OrderCreateDto["bundleItems"],
  ): Promise<{
    inputs: InsertBundleOrderItemInput[];
    subtotalCents: number;
    demand: StockDemand;
  }> {
    const demand: StockDemand = new Map();
    if (items.length === 0) {
      return { inputs: [], subtotalCents: 0, demand };
    }

    const bundleIds = items.map((item) => item.bundleId);
    const bundleRows = await this.repo.getBundlesByIds(tx, bundleIds);
    const bundleMap = new Map(
      bundleRows.map((row) => [row.bundleId, row]),
    );
    const componentRows = await this.repo.getBundleComponents(tx, bundleIds);
    const componentsByBundle = new Map<string, BundleComponentRow[]>();
    for (const row of componentRows) {
      const list = componentsByBundle.get(row.bundleId) ?? [];
      list.push(row);
      componentsByBundle.set(row.bundleId, list);
    }

    let subtotalCents = 0;
    const inputs: InsertBundleOrderItemInput[] = [];

    for (const item of items) {
      const bundle = bundleMap.get(item.bundleId);
      if (!bundle || !bundle.isActive) {
        throw new NotFoundError(
          `Bundle ${item.bundleId} not found`,
          "BUNDLE_NOT_FOUND",
        );
      }

      const variants = resolveBundlePicks(
        item.bundleId,
        componentsByBundle.get(item.bundleId) ?? [],
        item.variantIds,
      );
      for (const pick of variants) {
        addDemand(demand, pick.variantId, item.quantity, pick.stock);
      }

      const unitCents = Math.round(
        effectivePrice(bundle.price, bundle.priceAfterDiscount) * 100,
      );
      subtotalCents += unitCents * item.quantity;

      inputs.push({
        bundleId: item.bundleId,
        quantity: item.quantity,
        unitPrice: centsToMoney(unitCents),
        variants: variants.map(({ productId, variantId }) => ({ productId, variantId })),
      });
    }

    return { inputs, subtotalCents, demand };
  }

  private async assertPhoneCanOrder(
    tx: DbTransaction,
    phone: string,
    maxOpenOrders: number,
  ): Promise<void> {
    const openOrders = await this.repo.countOpenOrdersByPhone(tx, phone);
    if (openOrders >= maxOpenOrders) {
      throw new ConflictError(
        `This phone number already has ${openOrders} open ${openOrders === 1 ? "order" : "orders"}. Wait for delivery or contact us to place another.`,
        "TOO_MANY_OPEN_ORDERS",
      );
    }
  }

  public async getOrders(
    user: SessionUser,
    query: OrderListQueryDto,
  ): Promise<OrderListItem[]> {
    const filter: OrderListFilter = {};
    if (query.status !== undefined) {
      filter.status = query.status;
    }

    if (user.role === "admin") {
      if (query.userId !== undefined) {
        filter.userId = query.userId;
      }
    } else {
      filter.userId = user.id;
    }

    return this.repo.listOrders(filter);
  }

  public async getUserOrderStats(
    query: UserOrderStatsQueryDto,
  ): Promise<UserOrderStats[]> {
    return this.repo.getUserOrderStats(query.userIds);
  }

  public async getOrderById(
    orderId: string,
    user: SessionUser,
  ): Promise<OrderByIdResponse> {
    const order = await this.repo.getOrderDetailsById(orderId);
    if (!order || (user.role !== "admin" && order.userId !== user.id)) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const { userId: _userId, ...details } = order;
    return details;
  }

  /** Anyone holding the order link (guests included) can read that order. */
  public async getOrderByAccessToken(
    accessToken: string,
  ): Promise<OrderByIdResponse> {
    const orderId = await this.repo.getOrderIdByAccessToken(accessToken);
    const order = orderId
      ? await this.repo.getOrderDetailsById(orderId)
      : null;
    if (!order) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const { userId: _userId, ...details } = order;
    return details;
  }

  public async createOrder(
    user: SessionUser,
    dto: OrderCreateDto,
  ): Promise<CreatedOrder> {
    const settings = await this.loadSettings();
    return this.runInTransaction(async (tx) => {
      const shipping = await this.resolveShippingInfo(tx, user, dto.addressId);
      await this.assertPhoneCanOrder(
        tx,
        shipping.phone,
        settings.maxOpenOrdersPerPhone,
      );

      const city = await this.repo.getCityById(tx, shipping.cityId);
      if (!city || !city.isActive) {
        throw new NotFoundError("City not found", "CITY_NOT_FOUND");
      }

      const productPrepared = await this.prepareProductItems(
        tx,
        dto.productItems,
      );
      const bundlePrepared = await this.prepareBundleItems(
        tx,
        dto.bundleItems,
      );

      assertEnoughStock(productPrepared.demand, bundlePrepared.demand);

      const subtotalCents =
        productPrepared.subtotalCents + bundlePrepared.subtotalCents;
      const shippingCents = shippingCentsFor(
        city.shippingPrice,
        subtotalCents,
        settings.freeShippingThreshold,
      );
      const totalCents = subtotalCents + shippingCents;

      if (totalCents > MAX_MONEY_CENTS) {
        throw new BadRequestError(
          "Order total exceeds maximum allowed amount",
          "ORDER_TOTAL_EXCEEDED",
        );
      }

      const created = await this.repo.insertOrder(tx, {
        userId: user.id,
        recipientName: shipping.recipientName,
        phone: shipping.phone,
        email: shipping.email,
        address: shipping.address,
        cityName: city.cityName,
        subtotal: centsToMoney(subtotalCents),
        shippingPrice: centsToMoney(shippingCents),
        method: dto.method,
      });

      if (productPrepared.inputs.length > 0) {
        await this.repo.insertProductOrderItems(
          tx,
          created.orderId,
          productPrepared.inputs,
        );
      }

      if (bundlePrepared.inputs.length > 0) {
        await this.repo.insertBundleOrderItems(
          tx,
          created.orderId,
          bundlePrepared.inputs,
        );
      }

      if (totalCents > 0) {
        await this.repo.insertPayment(tx, {
          orderId: created.orderId,
          amount: centsToMoney(totalCents),
          method: dto.method,
          status: "pending",
        });
      }

      await this.repo.insertOrderStatusHistory(tx, {
        orderId: created.orderId,
        status: "pending",
        actorRole: "customer",
        actorId: user.id,
        actorName: shipping.recipientName,
      });

      return created;
    });
  }

  public async updateOrder(
    orderId: string,
    user: SessionUser,
    dto: OrderUpdateDto,
  ): Promise<OrderDetails> {
    const settings = await this.loadSettings();
    return this.runInTransaction(async (tx) => {
      const existing = await this.repo.getOrderSummaryForUpdate(tx, orderId);
      if (!existing || existing.userId !== user.id) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      if (existing.status === "canceled") {
        throw new ConflictError(
          "Cannot update a canceled order",
          "ORDER_CANCELED",
        );
      }

      if (existing.status !== "pending") {
        throw new ConflictError(
          `Cannot update order in status "${existing.status}"`,
          "ORDER_CANNOT_BE_UPDATED",
        );
      }

      const currentOrder = await this.repo.getOrderById(orderId, tx);
      if (!currentOrder) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      const updates: UpdateOrderRepoInput = {};
      let cityShippingPrice: string | null = null;

      if (dto.addressId !== undefined) {
        const shipping = await this.resolveShippingInfo(tx, user, dto.addressId);
        const city = await this.repo.getCityById(tx, shipping.cityId);
        if (!city || !city.isActive) {
          throw new NotFoundError("City not found", "CITY_NOT_FOUND");
        }
        updates.recipientName = shipping.recipientName;
        updates.phone = shipping.phone;
        updates.email = shipping.email;
        updates.address = shipping.address;
        updates.cityName = city.cityName;
        cityShippingPrice = city.shippingPrice;
      } else {
        const city = await this.repo.getCityByName(tx, currentOrder.cityName);
        cityShippingPrice = city?.shippingPrice ?? null;
      }

      if (dto.productItems !== undefined || dto.bundleItems !== undefined) {
        const resultingProductCount =
          dto.productItems !== undefined
            ? dto.productItems.length
            : currentOrder.productItems.length;
        const resultingBundleCount =
          dto.bundleItems !== undefined
            ? dto.bundleItems.length
            : currentOrder.bundleItems.length;

        if (resultingProductCount + resultingBundleCount === 0) {
          throw new BadRequestError(
            "Order must contain at least one product or bundle item",
            "ORDER_EMPTY",
          );
        }
      }

      let productSubtotalCents = 0;
      let productDemand: StockDemand = new Map();
      if (dto.productItems !== undefined) {
        await this.repo.deleteProductOrderItems(tx, orderId);
        const productPrepared = await this.prepareProductItems(
          tx,
          dto.productItems,
        );
        productSubtotalCents = productPrepared.subtotalCents;
        productDemand = productPrepared.demand;
        if (productPrepared.inputs.length > 0) {
          await this.repo.insertProductOrderItems(
            tx,
            orderId,
            productPrepared.inputs,
          );
        }
      } else {
        for (const item of currentOrder.productItems) {
          productSubtotalCents += toCents(item.unitPrice) * item.quantity;
        }
      }

      let bundleSubtotalCents = 0;
      let bundleDemand: StockDemand = new Map();
      if (dto.bundleItems !== undefined) {
        await this.repo.deleteBundleOrderItems(tx, orderId);
        const bundlePrepared = await this.prepareBundleItems(
          tx,
          dto.bundleItems,
        );
        bundleSubtotalCents = bundlePrepared.subtotalCents;
        bundleDemand = bundlePrepared.demand;
        if (bundlePrepared.inputs.length > 0) {
          await this.repo.insertBundleOrderItems(
            tx,
            orderId,
            bundlePrepared.inputs,
          );
        }
      } else {
        for (const item of currentOrder.bundleItems) {
          bundleSubtotalCents += toCents(item.unitPrice) * item.quantity;
        }
      }

      assertEnoughStock(productDemand, bundleDemand);

      const subtotalCents = productSubtotalCents + bundleSubtotalCents;
      const shippingCents =
        cityShippingPrice === null
          ? toCents(currentOrder.shippingPrice)
          : shippingCentsFor(
              cityShippingPrice,
              subtotalCents,
              settings.freeShippingThreshold,
            );
      if (shippingCents !== toCents(currentOrder.shippingPrice)) {
        updates.shippingPrice = centsToMoney(shippingCents);
      }
      const totalCents = subtotalCents + shippingCents;

      if (totalCents > MAX_MONEY_CENTS) {
        throw new BadRequestError(
          "Order total exceeds maximum allowed amount",
          "ORDER_TOTAL_EXCEEDED",
        );
      }

      if (dto.productItems !== undefined || dto.bundleItems !== undefined) {
        updates.subtotal = centsToMoney(subtotalCents);
      }

      if (dto.method !== undefined) {
        updates.method = dto.method;
      }

      await this.repo.updateOrder(tx, orderId, updates);

      if (totalCents > 0) {
        await this.repo.syncPendingPayment(
          tx,
          orderId,
          centsToMoney(totalCents),
          dto.method ?? currentOrder.method,
        );
      }

      const updated = await this.repo.getOrderById(orderId, tx);
      if (!updated) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      return updated;
    });
  }

  public async cancelOrder(
    orderId: string,
    user: SessionUser,
  ): Promise<OrderDetails> {
    return this.runInTransaction(async (tx) => {
      const existing = await this.repo.getOrderSummaryForUpdate(tx, orderId);
      if (!existing || existing.userId !== user.id) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      if (existing.status === "canceled") {
        throw new ConflictError(
          "Cannot cancel a canceled order",
          "ORDER_CANCELED",
        );
      }

      if (existing.status !== "pending" && existing.status !== "confirmed") {
        throw new ConflictError(
          `Cannot cancel order in status "${existing.status}"`,
          "ORDER_CANNOT_BE_CANCELED",
        );
      }

      await this.repo.updateOrderStatus(
        tx,
        orderId,
        "canceled",
        "customer",
        user.name,
      );
      await this.repo.insertOrderStatusHistory(tx, {
        orderId,
        status: "canceled",
        actorRole: "customer",
        actorId: user.id,
        actorName: user.name,
      });

      const updated = await this.repo.getOrderById(orderId, tx);
      if (!updated) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      return updated;
    });
  }

  public async updateOrderStatus(
    orderId: string,
    dto: OrderStatusUpdateDto,
    actor?: SessionUser,
  ): Promise<OrderDetails> {
    return this.runInTransaction(async (tx) => {
      const existing = await this.repo.getOrderSummaryForUpdate(tx, orderId);
      if (!existing) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      const allowed = ALLOWED_ORDER_STATUS_TRANSITIONS[existing.status];
      if (!allowed.includes(dto.status)) {
        throw new ConflictError(
          `Cannot transition order from "${existing.status}" to "${dto.status}"`,
          "INVALID_STATUS_TRANSITION",
        );
      }

      await this.repo.updateOrderStatus(
        tx,
        orderId,
        dto.status,
        "admin",
        actor?.name ?? null,
      );
      await this.repo.insertOrderStatusHistory(tx, {
        orderId,
        status: dto.status,
        actorRole: "admin",
        actorId: actor?.id ?? null,
        actorName: actor?.name ?? "Admin",
      });

      if (dto.status === "delivered") {
        await this.deductOrderItems(tx, orderId);
      } else if (dto.status === "returned") {
        await this.restockOrderItems(tx, orderId);
      }

      const updated = await this.repo.getOrderById(orderId, tx);
      if (!updated) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      return updated;
    });
  }

  public async updateOrderPayment(
    orderId: string,
    paymentId: string,
    dto: OrderPaymentUpdateDto,
  ): Promise<OrderPaymentResponse> {
    return this.runInTransaction(async (tx) => {
      const order = await this.repo.getOrderSummaryForUpdate(tx, orderId);
      if (!order) {
        throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
      }

      const payment = await this.repo.getPaymentForUpdate(
        tx,
        orderId,
        paymentId,
      );
      if (!payment) {
        throw new NotFoundError("Payment not found", "PAYMENT_NOT_FOUND");
      }

      if (dto.status !== undefined) {
        if (dto.status === payment.status) {
          if (dto.providerRef === undefined) {
            throw new ConflictError(
              `Payment is already in status "${payment.status}"`,
              "INVALID_PAYMENT_STATUS_TRANSITION",
            );
          }
        } else {
          const allowed = ALLOWED_PAYMENT_STATUS_TRANSITIONS[payment.status];
          if (!allowed.includes(dto.status)) {
            throw new ConflictError(
              `Cannot transition payment from "${payment.status}" to "${dto.status}"`,
              "INVALID_PAYMENT_STATUS_TRANSITION",
            );
          }
        }
      }

      const updated = await this.repo.updatePayment(tx, orderId, paymentId, dto);
      if (!updated) {
        throw new NotFoundError("Payment not found", "PAYMENT_NOT_FOUND");
      }

      return updated;
    });
  }
}

export const ordersService = new OrdersService(ordersRepository);
