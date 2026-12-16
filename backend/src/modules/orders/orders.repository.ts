import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { formatDateOnly } from "../../common/utils/date";
import { toNumber } from "../../common/utils/money";
import { db, type DbExecutor, type DbTransaction } from "../../config/database";
import { addresses } from "../addresses/addresses.model";
import {
  bundleImages,
  bundleItems,
  bundles,
  productImages,
  products,
  productVariants,
} from "../catalog/catalog.model";
import { cities } from "../cities/cities.model";
import type {
  BundleComponentRow,
  CreatedOrder,
  CustomerAddressRow,
  InsertBundleOrderItemInput,
  InsertOrderInput,
  InsertOrderStatusHistoryInput,
  InsertPaymentInput,
  InsertProductOrderItemInput,
  LockedOrderSummary,
  LockedVariantProductRow,
  OrderBundleItemResponse,
  OrderBundleOrderItemResponse,
  OrderBundleProductResponse,
  OrderBundleRow,
  OrderByIdRow,
  OrderCityRow,
  OrderDetails,
  OrderListFilter,
  OrderListItem,
  OrderPaymentResponse,
  OrderProductItemResponse,
  OrderProductOrderItemResponse,
  OrderStatusHistoryEntry,
  OrderStockItem,
  OrderVariantSummary,
  PaymentUpdateRepoInput,
  UpdateOrderRepoInput,
  UserOrderStats,
} from "./orders.dto";
import {
  bundleOrderItems,
  bundleOrderItemVariants,
  orders,
  orderStatusHistory,
  payments,
  productOrderItems,
  type NewOrder,
  type NewPayment,
  type OrderStatus,
  type OrderStatusActor,
  type PaymentMethod,
} from "./orders.model";

export interface OrdersRepository {
  listOrders(filter: OrderListFilter): Promise<OrderListItem[]>;
  getUserOrderStats(userIds?: string[]): Promise<UserOrderStats[]>;
  getOrderById(
    orderId: string,
    executor?: DbExecutor,
  ): Promise<OrderDetails | null>;
  getOrderDetailsById(
    orderId: string,
    executor?: DbExecutor,
  ): Promise<OrderByIdRow | null>;
  getOrderIdByAccessToken(accessToken: string): Promise<string | null>;
  getOrderSummaryForUpdate(
    tx: DbTransaction,
    orderId: string,
  ): Promise<LockedOrderSummary | null>;
  getCustomerAddressById(
    tx: DbTransaction,
    customerId: string,
    addressId: string,
  ): Promise<CustomerAddressRow | null>;
  getCityById(tx: DbTransaction, cityId: string): Promise<OrderCityRow | null>;
  getCityByName(
    tx: DbTransaction,
    cityName: string,
  ): Promise<OrderCityRow | null>;
  lockVariantsWithProducts(
    tx: DbTransaction,
    variantIds: string[],
  ): Promise<LockedVariantProductRow[]>;
  getBundlesByIds(
    tx: DbTransaction,
    bundleIds: string[],
  ): Promise<OrderBundleRow[]>;
  getBundleComponents(
    tx: DbTransaction,
    bundleIds: string[],
  ): Promise<BundleComponentRow[]>;
  countOpenOrdersByPhone(tx: DbTransaction, phone: string): Promise<number>;
  decrementVariantStock(
    tx: DbTransaction,
    variantId: string,
    quantity: number,
  ): Promise<boolean>;
  incrementVariantStock(
    tx: DbTransaction,
    variantId: string,
    quantity: number,
  ): Promise<void>;
  insertOrder(
    tx: DbTransaction,
    data: InsertOrderInput,
  ): Promise<CreatedOrder>;
  insertProductOrderItems(
    tx: DbTransaction,
    orderId: string,
    items: InsertProductOrderItemInput[],
  ): Promise<void>;
  insertBundleOrderItems(
    tx: DbTransaction,
    orderId: string,
    items: InsertBundleOrderItemInput[],
  ): Promise<void>;
  insertPayment(
    tx: DbTransaction,
    data: InsertPaymentInput,
  ): Promise<OrderPaymentResponse>;
  insertOrderStatusHistory(
    tx: DbTransaction,
    data: InsertOrderStatusHistoryInput,
  ): Promise<void>;
  updateOrderStatus(
    tx: DbTransaction,
    orderId: string,
    status: OrderStatus,
    updatedBy?: OrderStatusActor,
    updatedByName?: string | null,
  ): Promise<boolean>;
  updateOrder(
    tx: DbTransaction,
    orderId: string,
    data: UpdateOrderRepoInput,
  ): Promise<boolean>;
  deleteProductOrderItems(tx: DbTransaction, orderId: string): Promise<void>;
  deleteBundleOrderItems(tx: DbTransaction, orderId: string): Promise<void>;
  syncPendingPayment(
    tx: DbTransaction,
    orderId: string,
    amount: string,
    method: PaymentMethod,
  ): Promise<void>;
  getOrderStockItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<OrderStockItem[]>;
  getPaymentForUpdate(
    tx: DbTransaction,
    orderId: string,
    paymentId: string,
  ): Promise<OrderPaymentResponse | null>;
  updatePayment(
    tx: DbTransaction,
    orderId: string,
    paymentId: string,
    data: PaymentUpdateRepoInput,
  ): Promise<OrderPaymentResponse | null>;
  transferCustomerOrders(
    tx: DbTransaction,
    fromUserId: string,
    toUserId: string,
  ): Promise<number>;
}

function toCents(value: string | number): number {
  return Math.round(toNumber(value) * 100);
}

function centsToMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}

function computeTotalAmount(subtotal: string, shippingPrice: string): string {
  return centsToMoney(toCents(subtotal) + toCents(shippingPrice));
}

function computeLineTotal(unitPrice: string, quantity: number): string {
  return centsToMoney(toCents(unitPrice) * quantity);
}

function buildFirstImageMap<T extends { url: string }>(
  rows: T[],
  getId: (row: T) => string,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of rows) {
    const id = getId(row);
    if (!map.has(id)) {
      map.set(id, row.url);
    }
  }
  return map;
}

const orderBaseColumns = {
  orderId: orders.orderId,
  userId: orders.userId,
  recipientName: orders.recipientName,
  phone: orders.phone,
  email: orders.email,
  address: orders.address,
  cityName: orders.cityName,
  subtotal: orders.subtotal,
  shippingPrice: orders.shippingPrice,
  status: orders.status,
  statusUpdatedBy: orders.statusUpdatedBy,
  statusUpdatedByName: orders.statusUpdatedByName,
  method: orders.method,
  orderDate: orders.orderDate,
  updatedAt: orders.updatedAt,
};

const paymentColumns = {
  paymentId: payments.paymentId,
  orderId: payments.orderId,
  amount: payments.amount,
  method: payments.method,
  status: payments.status,
  providerRef: payments.providerRef,
  paymentDate: payments.paymentDate,
  updatedAt: payments.updatedAt,
};

type BundlePickRow = {
  productId: string;
  title: string;
  variantId: string;
  size: (typeof productVariants.$inferSelect)["size"];
  color: string;
};

export class PostgresOrdersRepository implements OrdersRepository {
  private async fetchFirstProductImages(
    executor: DbExecutor,
    productIds: string[],
  ): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(productIds)];
    if (uniqueIds.length === 0) {
      return new Map();
    }

    const rows = await executor
      .select({
        productId: productImages.productId,
        url: productImages.url,
      })
      .from(productImages)
      .where(inArray(productImages.productId, uniqueIds))
      .orderBy(asc(productImages.position), asc(productImages.imageId));

    return buildFirstImageMap(rows, (row) => row.productId);
  }

  private async fetchFirstBundleImages(
    executor: DbExecutor,
    bundleIds: string[],
  ): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(bundleIds)];
    if (uniqueIds.length === 0) {
      return new Map();
    }

    const rows = await executor
      .select({
        bundleId: bundleImages.bundleId,
        url: bundleImages.url,
      })
      .from(bundleImages)
      .where(inArray(bundleImages.bundleId, uniqueIds))
      .orderBy(asc(bundleImages.position), asc(bundleImages.imageId));

    return buildFirstImageMap(rows, (row) => row.bundleId);
  }

  private async fetchRawProductOrderItems(
    executor: DbExecutor,
    orderId: string,
  ) {
    return executor
      .select({
        orderItemId: productOrderItems.orderItemId,
        productId: productOrderItems.productId,
        variantId: productOrderItems.variantId,
        productTitle: products.title,
        size: productVariants.size,
        color: productVariants.color,
        quantity: productOrderItems.quantity,
        unitPrice: productOrderItems.unitPrice,
      })
      .from(productOrderItems)
      .innerJoin(products, eq(productOrderItems.productId, products.productId))
      .innerJoin(
        productVariants,
        eq(productOrderItems.variantId, productVariants.variantId),
      )
      .where(eq(productOrderItems.orderId, orderId))
      .orderBy(asc(productOrderItems.variantId));
  }

  private async fetchRawBundleOrderItems(
    executor: DbExecutor,
    orderId: string,
  ) {
    return executor
      .select({
        orderItemId: bundleOrderItems.orderItemId,
        bundleId: bundleOrderItems.bundleId,
        bundleTitle: bundles.title,
        quantity: bundleOrderItems.quantity,
        unitPrice: bundleOrderItems.unitPrice,
      })
      .from(bundleOrderItems)
      .innerJoin(bundles, eq(bundleOrderItems.bundleId, bundles.bundleId))
      .where(eq(bundleOrderItems.orderId, orderId))
      .orderBy(asc(bundleOrderItems.bundleId));
  }

  /** The picked variant of each product, per ordered bundle line. */
  private async fetchBundlePicks(
    executor: DbExecutor,
    orderItemIds: string[],
  ): Promise<Map<string, BundlePickRow[]>> {
    const picks = new Map<string, BundlePickRow[]>();
    if (orderItemIds.length === 0) {
      return picks;
    }
    const rows = await executor
      .select({
        orderItemId: bundleOrderItemVariants.orderItemId,
        productId: products.productId,
        title: products.title,
        variantId: productVariants.variantId,
        size: productVariants.size,
        color: productVariants.color,
      })
      .from(bundleOrderItemVariants)
      .innerJoin(products, eq(bundleOrderItemVariants.productId, products.productId))
      .innerJoin(
        productVariants,
        eq(bundleOrderItemVariants.variantId, productVariants.variantId),
      )
      .where(inArray(bundleOrderItemVariants.orderItemId, orderItemIds))
      .orderBy(asc(products.title));
    for (const { orderItemId, ...pick } of rows) {
      const list = picks.get(orderItemId) ?? [];
      list.push(pick);
      picks.set(orderItemId, list);
    }
    return picks;
  }

  async listOrders(filter: OrderListFilter): Promise<OrderListItem[]> {
    const conditions = [];
    if (filter.userId !== undefined) {
      conditions.push(eq(orders.userId, filter.userId));
    }
    if (filter.status !== undefined) {
      conditions.push(eq(orders.status, filter.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderRows = await db
      .select({
        orderId: orders.orderId,
        recipientName: orders.recipientName,
        phone: orders.phone,
        address: orders.address,
        cityName: orders.cityName,
        subtotal: orders.subtotal,
        shippingPrice: orders.shippingPrice,
        status: orders.status,
        statusUpdatedBy: orders.statusUpdatedBy,
        method: orders.method,
        orderDate: orders.orderDate,
      })
      .from(orders)
      .where(whereClause)
      .orderBy(
        desc(orders.orderDate),
        desc(sql`substring(${orders.orderId} FROM 4)::bigint`),
      );

    return orderRows.map((order) => ({
      ...order,
      orderDate: formatDateOnly(order.orderDate),
      totalAmount: computeTotalAmount(order.subtotal, order.shippingPrice),
    }));
  }

  async getOrderById(
    orderId: string,
    executor: DbExecutor = db,
  ): Promise<OrderDetails | null> {
    const [order] = await executor
      .select(orderBaseColumns)
      .from(orders)
      .where(eq(orders.orderId, orderId))
      .limit(1);

    if (!order) {
      return null;
    }

    const rawProductItems = await this.fetchRawProductOrderItems(
      executor,
      orderId,
    );
    const productImageMap = await this.fetchFirstProductImages(
      executor,
      rawProductItems.map((item) => item.productId),
    );

    const productItems: OrderProductItemResponse[] = rawProductItems.map(
      (item) => ({
        orderItemId: item.orderItemId,
        productId: item.productId,
        variantId: item.variantId,
        productTitle: item.productTitle,
        size: item.size,
        color: item.color,
        imageUrl: productImageMap.get(item.productId) ?? null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: computeLineTotal(item.unitPrice, item.quantity),
      }),
    );

    const rawBundleItems = await this.fetchRawBundleOrderItems(
      executor,
      orderId,
    );
    const bundleImageMap = await this.fetchFirstBundleImages(
      executor,
      rawBundleItems.map((item) => item.bundleId),
    );

    const picksByLine = await this.fetchBundlePicks(
      executor,
      rawBundleItems.map((item) => item.orderItemId),
    );
    const bundleItems: OrderBundleItemResponse[] = rawBundleItems.map(
      (item) => ({
        orderItemId: item.orderItemId,
        bundleId: item.bundleId,
        bundleTitle: item.bundleTitle,
        imageUrl: bundleImageMap.get(item.bundleId) ?? null,
        picks: (picksByLine.get(item.orderItemId) ?? []).map((pick) => ({
          productId: pick.productId,
          productTitle: pick.title,
          variantId: pick.variantId,
          size: pick.size,
          color: pick.color,
        })),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: computeLineTotal(item.unitPrice, item.quantity),
      }),
    );

    const paymentRows = await executor
      .select(paymentColumns)
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(asc(payments.paymentId));

    return {
      ...order,
      orderDate: formatDateOnly(order.orderDate),
      updatedAt: formatDateOnly(order.updatedAt),
      totalAmount: computeTotalAmount(order.subtotal, order.shippingPrice),
      productItems,
      bundleItems,
      payments: paymentRows.map((payment) => ({
        ...payment,
        paymentDate: formatDateOnly(payment.paymentDate),
        updatedAt: formatDateOnly(payment.updatedAt),
      })),
    };
  }

  async getOrderIdByAccessToken(accessToken: string): Promise<string | null> {
    const [row] = await db
      .select({ orderId: orders.orderId })
      .from(orders)
      .where(eq(orders.accessToken, accessToken))
      .limit(1);
    return row?.orderId ?? null;
  }

  async getOrderDetailsById(
    orderId: string,
    executor: DbExecutor = db,
  ): Promise<OrderByIdRow | null> {
    const [order] = await executor
      .select({
        orderId: orders.orderId,
        userId: orders.userId,
        recipientName: orders.recipientName,
        phone: orders.phone,
        email: orders.email,
        address: orders.address,
        cityName: orders.cityName,
        subtotal: orders.subtotal,
        shippingPrice: orders.shippingPrice,
        status: orders.status,
        statusUpdatedBy: orders.statusUpdatedBy,
        statusUpdatedByName: orders.statusUpdatedByName,
        method: orders.method,
        orderDate: orders.orderDate,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .where(eq(orders.orderId, orderId))
      .limit(1);

    if (!order) {
      return null;
    }

    const rawProductItems = await this.fetchRawProductOrderItems(
      executor,
      orderId,
    );
    const productImageMap = await this.fetchFirstProductImages(
      executor,
      rawProductItems.map((item) => item.productId),
    );

    const productOrderItemsList: OrderProductOrderItemResponse[] =
      rawProductItems.map((item) => ({
        orderItemId: item.orderItemId,
        productId: item.productId,
        productTitle: item.productTitle,
        imageUrl: productImageMap.get(item.productId) ?? null,
        variant: {
          variantId: item.variantId,
          size: item.size,
          color: item.color,
        },
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: computeLineTotal(item.unitPrice, item.quantity),
      }));

    const rawBundleItems = await this.fetchRawBundleOrderItems(
      executor,
      orderId,
    );
    const bundleIds = [...new Set(rawBundleItems.map((item) => item.bundleId))];
    const bundleImageMap = await this.fetchFirstBundleImages(
      executor,
      bundleIds,
    );

    const picksByLine = await this.fetchBundlePicks(
      executor,
      rawBundleItems.map((item) => item.orderItemId),
    );
    const pickedProductImageMap = await this.fetchFirstProductImages(
      executor,
      [...picksByLine.values()].flat().map((pick) => pick.productId),
    );

    const bundleOrderItemsList: OrderBundleOrderItemResponse[] =
      rawBundleItems.map((item) => ({
        orderItemId: item.orderItemId,
        bundleId: item.bundleId,
        bundleTitle: item.bundleTitle,
        imageUrl: bundleImageMap.get(item.bundleId) ?? null,
        products: (picksByLine.get(item.orderItemId) ?? []).map(
          (pick): OrderBundleProductResponse => ({
            productId: pick.productId,
            title: pick.title,
            imageUrl: pickedProductImageMap.get(pick.productId) ?? null,
            variants: [{ variantId: pick.variantId, size: pick.size, color: pick.color }],
          }),
        ),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: computeLineTotal(item.unitPrice, item.quantity),
      }));

    const historyRows = await executor
      .select({
        historyId: orderStatusHistory.historyId,
        status: orderStatusHistory.status,
        actorRole: orderStatusHistory.actorRole,
        actorId: orderStatusHistory.actorId,
        actorName: orderStatusHistory.actorName,
        createdAt: orderStatusHistory.createdAt,
      })
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(asc(orderStatusHistory.createdAt), asc(orderStatusHistory.historyId));

    const statusHistory: OrderStatusHistoryEntry[] = historyRows.map((row) => ({
      historyId: row.historyId,
      status: row.status,
      actorRole: row.actorRole,
      actorId: row.actorId,
      actorName: row.actorName,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      orderId: order.orderId,
      userId: order.userId,
      recipientName: order.recipientName,
      phone: order.phone,
      email: order.email,
      address: order.address,
      cityName: order.cityName,
      subtotal: order.subtotal,
      shippingPrice: order.shippingPrice,
      status: order.status,
      statusUpdatedBy: order.statusUpdatedBy,
      statusUpdatedByName: order.statusUpdatedByName,
      method: order.method,
      orderDate: formatDateOnly(order.orderDate),
      updatedAt: formatDateOnly(order.updatedAt),
      totalAmount: computeTotalAmount(order.subtotal, order.shippingPrice),
      productOrderItems: productOrderItemsList,
      bundleOrderItems: bundleOrderItemsList,
      statusHistory,
    };
  }

  async getOrderSummaryForUpdate(
    tx: DbTransaction,
    orderId: string,
  ): Promise<LockedOrderSummary | null> {
    const [row] = await tx
      .select({
        orderId: orders.orderId,
        userId: orders.userId,
        status: orders.status,
      })
      .from(orders)
      .where(eq(orders.orderId, orderId))
      .for("update")
      .limit(1);

    return row ?? null;
  }

  async getCustomerAddressById(
    tx: DbTransaction,
    customerId: string,
    addressId: string,
  ): Promise<CustomerAddressRow | null> {
    const [row] = await tx
      .select({
        addressId: addresses.addressId,
        address: addresses.address,
        name: addresses.name,
        phone: addresses.phone,
        cityId: addresses.cityId,
      })
      .from(addresses)
      .where(
        and(
          eq(addresses.addressId, addressId),
          eq(addresses.customerId, customerId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async getCityById(
    tx: DbTransaction,
    cityId: string,
  ): Promise<OrderCityRow | null> {
    const [row] = await tx
      .select({
        cityId: cities.cityId,
        cityName: cities.cityName,
        shippingPrice: cities.shippingPrice,
        isActive: cities.isActive,
      })
      .from(cities)
      .where(eq(cities.cityId, cityId))
      .limit(1);

    return row ?? null;
  }

  async getCityByName(
    tx: DbTransaction,
    cityName: string,
  ): Promise<OrderCityRow | null> {
    const [row] = await tx
      .select({
        cityId: cities.cityId,
        cityName: cities.cityName,
        shippingPrice: cities.shippingPrice,
        isActive: cities.isActive,
      })
      .from(cities)
      .where(eq(cities.cityName, cityName))
      .limit(1);

    return row ?? null;
  }

  async lockVariantsWithProducts(
    tx: DbTransaction,
    variantIds: string[],
  ): Promise<LockedVariantProductRow[]> {
    const sortedIds = [...new Set(variantIds)].sort((a, b) =>
      a.localeCompare(b),
    );
    if (sortedIds.length === 0) {
      return [];
    }

    const variantRows = await tx
      .select({
        variantId: productVariants.variantId,
        productId: productVariants.productId,
        size: productVariants.size,
        color: productVariants.color,
        stock: productVariants.stock,
        variantIsActive: productVariants.isActive,
      })
      .from(productVariants)
      .where(inArray(productVariants.variantId, sortedIds))
      .orderBy(asc(productVariants.variantId))
      .for("update");

    if (variantRows.length === 0) {
      return [];
    }

    const productIds = [...new Set(variantRows.map((row) => row.productId))];
    const productRows = await tx
      .select({
        productId: products.productId,
        title: products.title,
        price: products.price,
        priceAfterDiscount: products.priceAfterDiscount,
        isActive: products.isActive,
      })
      .from(products)
      .where(inArray(products.productId, productIds));

    const productMap = new Map(
      productRows.map((product) => [product.productId, product]),
    );

    const results: LockedVariantProductRow[] = [];
    for (const variant of variantRows) {
      const product = productMap.get(variant.productId);
      if (!product) {
        continue;
      }
      results.push({
        variantId: variant.variantId,
        productId: variant.productId,
        size: variant.size,
        color: variant.color,
        stock: variant.stock,
        variantIsActive: variant.variantIsActive,
        productTitle: product.title,
        productPrice: product.price,
        productPriceAfterDiscount: product.priceAfterDiscount,
        productIsActive: product.isActive,
      });
    }

    return results;
  }

  async getBundlesByIds(
    tx: DbTransaction,
    bundleIds: string[],
  ): Promise<OrderBundleRow[]> {
    const uniqueIds = [...new Set(bundleIds)];
    if (uniqueIds.length === 0) {
      return [];
    }

    return tx
      .select({
        bundleId: bundles.bundleId,
        title: bundles.title,
        price: bundles.price,
        priceAfterDiscount: bundles.priceAfterDiscount,
        isActive: bundles.isActive,
      })
      .from(bundles)
      .where(inArray(bundles.bundleId, uniqueIds));
  }

  async getBundleComponents(
    tx: DbTransaction,
    bundleIds: string[],
  ): Promise<BundleComponentRow[]> {
    const uniqueIds = [...new Set(bundleIds)];
    if (uniqueIds.length === 0) {
      return [];
    }

    const rows = await tx
      .select({
        bundleId: bundleItems.bundleId,
        productId: bundleItems.productId,
        variantId: bundleItems.variantId,
        stock: productVariants.stock,
        variantIsActive: productVariants.isActive,
        productIsActive: products.isActive,
      })
      .from(bundleItems)
      .innerJoin(
        productVariants,
        eq(productVariants.variantId, bundleItems.variantId),
      )
      .innerJoin(products, eq(products.productId, productVariants.productId))
      .where(inArray(bundleItems.bundleId, uniqueIds))
      .orderBy(asc(bundleItems.variantId));

    return rows.map((row) => ({
      bundleId: row.bundleId,
      productId: row.productId,
      variantId: row.variantId,
      stock: row.stock,
      isAvailable: row.variantIsActive && row.productIsActive,
    }));
  }

  async countOpenOrdersByPhone(
    tx: DbTransaction,
    phone: string,
  ): Promise<number> {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`orders-phone:${phone}`}))`,
    );
    const [row] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(
        and(
          eq(orders.phone, phone),
          inArray(orders.status, ["pending", "confirmed", "shipped"]),
        ),
      );
    return row?.count ?? 0;
  }

  async decrementVariantStock(
    tx: DbTransaction,
    variantId: string,
    quantity: number,
  ): Promise<boolean> {
    const updated = await tx
      .update(productVariants)
      .set({
        stock: sql`${productVariants.stock} - ${quantity}`,
      })
      .where(
        and(
          eq(productVariants.variantId, variantId),
          eq(productVariants.isActive, true),
          gte(productVariants.stock, quantity),
        ),
      )
      .returning({ variantId: productVariants.variantId });

    return updated.length > 0;
  }

  async incrementVariantStock(
    tx: DbTransaction,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    await tx
      .update(productVariants)
      .set({
        stock: sql`${productVariants.stock} + ${quantity}`,
      })
      .where(eq(productVariants.variantId, variantId));
  }

  async insertOrder(
    tx: DbTransaction,
    data: InsertOrderInput,
  ): Promise<CreatedOrder> {
    const [created] = await tx
      .insert(orders)
      .values({
        userId: data.userId,
        recipientName: data.recipientName,
        phone: data.phone,
        email: data.email,
        address: data.address,
        cityName: data.cityName,
        subtotal: data.subtotal,
        shippingPrice: data.shippingPrice,
        method: data.method,
      })
      .returning({ orderId: orders.orderId, accessToken: orders.accessToken });

    if (!created) {
      throw new Error("Failed to create order");
    }

    return created;
  }

  async insertProductOrderItems(
    tx: DbTransaction,
    orderId: string,
    items: InsertProductOrderItemInput[],
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    await tx.insert(productOrderItems).values(
      items.map((item) => ({
        orderId,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    );
  }

  async insertBundleOrderItems(
    tx: DbTransaction,
    orderId: string,
    items: InsertBundleOrderItemInput[],
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    for (const item of items) {
      const [row] = await tx
        .insert(bundleOrderItems)
        .values({
          orderId,
          bundleId: item.bundleId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })
        .returning({ orderItemId: bundleOrderItems.orderItemId });
      if (row && item.variants.length > 0) {
        await tx.insert(bundleOrderItemVariants).values(
          item.variants.map((v) => ({ orderItemId: row.orderItemId, ...v })),
        );
      }
    }
  }

  async insertPayment(
    tx: DbTransaction,
    data: InsertPaymentInput,
  ): Promise<OrderPaymentResponse> {
    const [created] = await tx
      .insert(payments)
      .values({
        orderId: data.orderId,
        amount: data.amount,
        method: data.method,
        status: data.status,
        providerRef: data.providerRef ?? null,
      })
      .returning(paymentColumns);

    if (!created) {
      throw new Error("Failed to create payment");
    }

    return {
      ...created,
      paymentDate: formatDateOnly(created.paymentDate),
      updatedAt: formatDateOnly(created.updatedAt),
    };
  }

  async insertOrderStatusHistory(
    tx: DbTransaction,
    data: InsertOrderStatusHistoryInput,
  ): Promise<void> {
    await tx.insert(orderStatusHistory).values({
      orderId: data.orderId,
      status: data.status,
      actorRole: data.actorRole,
      actorId: data.actorId,
      actorName: data.actorName,
    });
  }

  async updateOrderStatus(
    tx: DbTransaction,
    orderId: string,
    status: OrderStatus,
    updatedBy?: OrderStatusActor,
    updatedByName?: string | null,
  ): Promise<boolean> {
    const updated = await tx
      .update(orders)
      .set({
        status,
        statusUpdatedBy: updatedBy ?? null,
        statusUpdatedByName: updatedByName ?? null,
      })
      .where(eq(orders.orderId, orderId))
      .returning({ orderId: orders.orderId });

    return updated.length > 0;
  }

  async updateOrder(
    tx: DbTransaction,
    orderId: string,
    data: UpdateOrderRepoInput,
  ): Promise<boolean> {
    const updates: Partial<NewOrder> = {};
    if (data.recipientName !== undefined) updates.recipientName = data.recipientName;
    if (data.phone !== undefined) updates.phone = data.phone;
    if (data.email !== undefined) updates.email = data.email;
    if (data.address !== undefined) updates.address = data.address;
    if (data.cityName !== undefined) updates.cityName = data.cityName;
    if (data.subtotal !== undefined) updates.subtotal = data.subtotal;
    if (data.shippingPrice !== undefined) updates.shippingPrice = data.shippingPrice;
    if (data.method !== undefined) updates.method = data.method;

    if (Object.keys(updates).length === 0) {
      return true;
    }

    const updated = await tx
      .update(orders)
      .set(updates)
      .where(eq(orders.orderId, orderId))
      .returning({ orderId: orders.orderId });

    return updated.length > 0;
  }

  async deleteProductOrderItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<void> {
    await tx
      .delete(productOrderItems)
      .where(eq(productOrderItems.orderId, orderId));
  }

  async deleteBundleOrderItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<void> {
    await tx
      .delete(bundleOrderItems)
      .where(eq(bundleOrderItems.orderId, orderId));
  }

  async syncPendingPayment(
    tx: DbTransaction,
    orderId: string,
    amount: string,
    method: PaymentMethod,
  ): Promise<void> {
    await tx
      .update(payments)
      .set({ amount, method })
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending")));
  }

  async getOrderStockItems(
    tx: DbTransaction,
    orderId: string,
  ): Promise<OrderStockItem[]> {
    const productRows = await tx
      .select({
        variantId: productOrderItems.variantId,
        quantity: productOrderItems.quantity,
      })
      .from(productOrderItems)
      .where(eq(productOrderItems.orderId, orderId));

    const bundleRows = await tx
      .select({
        variantId: bundleOrderItemVariants.variantId,
        quantity: bundleOrderItems.quantity,
      })
      .from(bundleOrderItems)
      .innerJoin(
        bundleOrderItemVariants,
        eq(bundleOrderItemVariants.orderItemId, bundleOrderItems.orderItemId),
      )
      .where(eq(bundleOrderItems.orderId, orderId));

    const totals = new Map<string, number>();
    for (const row of [...productRows, ...bundleRows]) {
      totals.set(row.variantId, (totals.get(row.variantId) ?? 0) + row.quantity);
    }

    return [...totals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([variantId, quantity]) => ({ variantId, quantity }));
  }

  async getPaymentForUpdate(
    tx: DbTransaction,
    orderId: string,
    paymentId: string,
  ): Promise<OrderPaymentResponse | null> {
    const [row] = await tx
      .select(paymentColumns)
      .from(payments)
      .where(
        and(eq(payments.paymentId, paymentId), eq(payments.orderId, orderId)),
      )
      .for("update")
      .limit(1);

    return row
      ? {
          ...row,
          paymentDate: formatDateOnly(row.paymentDate),
          updatedAt: formatDateOnly(row.updatedAt),
        }
      : null;
  }

  async updatePayment(
    tx: DbTransaction,
    orderId: string,
    paymentId: string,
    data: PaymentUpdateRepoInput,
  ): Promise<OrderPaymentResponse | null> {
    const updates: Partial<NewPayment> = {};

    if (data.status !== undefined) {
      updates.status = data.status;
    }
    if (data.providerRef !== undefined) {
      updates.providerRef = data.providerRef;
    }

    const [updated] = await tx
      .update(payments)
      .set(updates)
      .where(
        and(eq(payments.paymentId, paymentId), eq(payments.orderId, orderId)),
      )
      .returning(paymentColumns);

    return updated
      ? {
          ...updated,
          paymentDate: formatDateOnly(updated.paymentDate),
          updatedAt: formatDateOnly(updated.updatedAt),
        }
      : null;
  }

  async transferCustomerOrders(
    tx: DbTransaction,
    fromUserId: string,
    toUserId: string,
  ): Promise<number> {
    const moved = await tx
      .update(orders)
      .set({ userId: toUserId })
      .where(eq(orders.userId, fromUserId))
      .returning({ orderId: orders.orderId });

    return moved.length;
  }

  async getUserOrderStats(userIds?: string[]): Promise<UserOrderStats[]> {
    if (userIds !== undefined && userIds.length === 0) {
      return [];
    }

    const uniqueIds = userIds !== undefined ? [...new Set(userIds)] : undefined;
    const whereClause =
      uniqueIds !== undefined ? inArray(orders.userId, uniqueIds) : undefined;

    const rows = await db
      .select({
        userId: orders.userId,
        total: sql<number>`count(*)::int`,
        delivered: sql<number>`count(*) filter (where ${orders.status} = 'delivered')::int`,
        returned: sql<number>`count(*) filter (where ${orders.status} = 'returned')::int`,
        canceled: sql<number>`count(*) filter (where ${orders.status} = 'canceled')::int`,
      })
      .from(orders)
      .where(whereClause)
      .groupBy(orders.userId);

    return rows.map((row) => ({
      userId: row.userId,
      total: Number(row.total),
      delivered: Number(row.delivered),
      returned: Number(row.returned),
      canceled: Number(row.canceled),
    }));
  }
}

export const ordersRepository = new PostgresOrdersRepository();
