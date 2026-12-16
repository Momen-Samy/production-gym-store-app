import {
  ADMIN_ORDERS_PAGE_SIZE,
  type AdminDashboard,
  type AdminOrder,
  type AdminOrderList,
  type AdminOrderListItem,
  type AdminOrderStatusBody,
  type AdminShell,
  adminOrdersQuery,
  type LowStockVariant,
  ORDER_TRANSITIONS,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { getAdminSettings } from "./admin-settings.server";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendAdminReviewsResponse,
  type BackendOrderById,
  type BackendOrderListItem,
  type BackendProductDetails,
  type BackendProductListItem,
  egpToPiasters,
  formatVariantLabel,
  orderBundleLabel,
} from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

const cairoToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

async function enrichOrderListItems(
  request: Request,
  orders: BackendOrderListItem[],
): Promise<AdminOrderListItem[]> {
  const details = await Promise.all(
    orders.map((o) =>
      api<{ order: BackendOrderById }>(request, `/api/orders/${encodeURIComponent(o.orderId)}`)
        .then((r) => r.order)
        .catch(() => null),
    ),
  );

  return orders.map((o, idx) => {
    const detail = details[idx];
    const itemCount = detail
      ? detail.productOrderItems.reduce((sum, i) => sum + i.quantity, 0) +
        detail.bundleOrderItems.reduce((sum, i) => sum + i.quantity, 0)
      : 1;
    return {
      number: o.orderId,
      status: o.status,
      customerName: o.recipientName || "Customer",
      phone: o.phone,
      governorate: o.cityName,
      itemCount,
      total: egpToPiasters(o.totalAmount),
      createdAt: o.orderDate,
    };
  });
}

export async function getAdminShell(request: Request): Promise<AdminShell> {
  const { name, email } = await requireAdmin(request);
  const [{ orders }, reviewsRes] = await Promise.all([
    api<{ orders: BackendOrderListItem[] }>(request, "/api/orders?status=pending").catch(() => ({
      orders: [],
    })),
    api<BackendAdminReviewsResponse>(request, "/api/reviews/admin").catch(() => ({
      reviews: [],
      counts: { pending: 0, approved: 0, rejected: 0 },
    })),
  ]);
  return {
    admin: { name, email },
    counts: { pendingOrders: orders.length, pendingReviews: reviewsRes.counts.pending },
  };
}

export async function getDashboard(request: Request): Promise<AdminDashboard> {
  await requireAdmin(request);
  const [{ orders }, { products }, settings, reviewsRes] = await Promise.all([
    api<{ orders: BackendOrderListItem[] }>(request, "/api/orders"),
    api<{ products: BackendProductListItem[] }>(request, "/api/products"),
    getAdminSettings(request),
    api<BackendAdminReviewsResponse>(request, "/api/reviews/admin").catch(() => ({
      reviews: [],
      counts: { pending: 0, approved: 0, rejected: 0 },
    })),
  ]);

  const activeProducts = products.filter((p) => p.isActive).slice(0, 30);
  const productDetails = await Promise.all(
    activeProducts.map((p) =>
      api<{ product: BackendProductDetails }>(request, `/api/products/${p.productId}`)
        .then((r) => r.product)
        .catch(() => null),
    ),
  );

  const lowStockAll: LowStockVariant[] = productDetails
    .filter((p): p is BackendProductDetails => p !== null)
    .flatMap((p) =>
      p.variants
        .filter((v) => v.stock <= settings.lowStockThreshold)
        .map((v) => ({
          productId: p.productId,
          productName: p.title,
          size: v.size === "standard" ? null : v.size,
          color: v.color === "standard" ? null : v.color,
          stock: v.stock,
        })),
    )
    .sort((a, b) => a.stock - b.stock);

  const today = cairoToday();
  const newToday = orders.filter((o) => o.orderDate.slice(0, 10) === today).length;
  const pending = orders.filter((o) => o.status === "pending");
  const waitingOrders = await enrichOrderListItems(request, pending.slice(0, 8));

  const pendingReviews = reviewsRes.reviews
    .filter((r) => r.status === "pending")
    .slice(0, 5)
    .map((r) => ({
      id: `${r.kind}:${r.targetId}:${r.reviewsId}`,
      rating: r.rating,
      authorName: r.customerName,
      productName: r.targetTitle,
      body: r.comment,
    }));

  return {
    counts: {
      newToday,
      pending: pending.length,
      lowStock: lowStockAll.length,
      pendingReviews: reviewsRes.counts.pending,
    },
    waitingOrders,
    lowStock: lowStockAll.slice(0, 3),
    pendingReviews,
  };
}

export async function getAdminOrders(request: Request): Promise<AdminOrderList> {
  await requireAdmin(request);
  const query = parseQuery(request, adminOrdersQuery);
  const path = query.status ? `/api/orders?status=${query.status}` : "/api/orders";
  const { orders: all } = await api<{ orders: BackendOrderListItem[] }>(request, path);

  const today = cairoToday();
  const q = query.q?.toLowerCase();
  const qDigits = query.q?.replace(/[\s+-]/g, "").replace(/^(20|0020)/, "0");

  const filtered = all.filter((o) => {
    if (query.date === "today" && o.orderDate.slice(0, 10) !== today) return false;
    if (!q) return true;
    return (
      o.orderId.toLowerCase().includes(q) ||
      (o.recipientName ?? "").toLowerCase().includes(q) ||
      o.cityName.toLowerCase().includes(q) ||
      o.address.toLowerCase().includes(q) ||
      (qDigits !== undefined && /^\d+$/.test(qDigits) && o.phone.includes(qDigits))
    );
  });

  const { items, total, page, pageCount } = paginate(filtered, query.page, ADMIN_ORDERS_PAGE_SIZE);
  return {
    orders: await enrichOrderListItems(request, items),
    total,
    page,
    pageCount,
  };
}

const cleanAttribute = (value: string | null | undefined): string | null =>
  value && value !== "standard" ? value : null;

function mapAdminOrder(order: BackendOrderById): AdminOrder {
  const items: AdminOrder["items"] = [
    ...order.productOrderItems.map((i) => ({
      id: i.orderItemId,
      kind: "product" as const,
      targetId: i.productId,
      name: i.productTitle,
      image: i.imageUrl || "",
      size: cleanAttribute(i.variant.size),
      color: cleanAttribute(i.variant.color),
      variantLabel: formatVariantLabel(i.variant.size, i.variant.color),
      unitPrice: egpToPiasters(i.unitPrice),
      quantity: i.quantity,
      lineTotal: egpToPiasters(i.lineTotal),
      bundleParts: [],
    })),
    ...order.bundleOrderItems.map((i) => ({
      id: i.orderItemId,
      kind: "bundle" as const,
      targetId: i.bundleId,
      name: i.bundleTitle,
      image: i.imageUrl || i.products[0]?.imageUrl || "",
      size: null,
      color: null,
      variantLabel: orderBundleLabel(i),
      unitPrice: egpToPiasters(i.unitPrice),
      quantity: i.quantity,
      lineTotal: egpToPiasters(i.lineTotal),
      bundleParts: i.products.map((p) => {
        const picked = p.variants[0];
        return {
          productId: p.productId,
          name: p.title,
          image: p.imageUrl || "",
          size: cleanAttribute(picked?.size),
          color: cleanAttribute(picked?.color),
          variantLabel: picked ? formatVariantLabel(picked.size, picked.color) : null,
        };
      }),
    })),
  ];

  const customerName =
    order.recipientName || (order.email ? order.email.split("@")[0] || "Customer" : "Customer");
  const adminLabel = order.statusUpdatedByName ? `${order.statusUpdatedByName} (Admin)` : "Admin";
  const updatedByLabel =
    order.statusUpdatedBy === "customer"
      ? `${order.statusUpdatedByName || customerName} (Customer)`
      : adminLabel;

  const created: AdminOrder["history"][number] = {
    status: "pending",
    at: order.orderDate,
    by: customerName,
    note: null,
  };
  const fallbackHistory: AdminOrder["history"] =
    order.status === "pending"
      ? [created]
      : [created, { status: order.status, at: order.updatedAt, by: updatedByLabel, note: null }];
  const history: AdminOrder["history"] =
    order.statusHistory && order.statusHistory.length > 0
      ? order.statusHistory.map((h) => ({
          status: h.status,
          at: h.createdAt,
          by: h.actorRole === "admin" ? `${h.actorName} (Admin)` : h.actorName,
          note: null,
        }))
      : fallbackHistory;

  return {
    number: order.orderId,
    status: order.status,
    nextStatuses: [...ORDER_TRANSITIONS[order.status]],
    customerName,
    phone: order.phone,
    email: order.email,
    governorate: order.cityName,
    addressLine: order.address,
    apartment: null,
    customerNotes: null,
    promoCode: null,
    items,
    subtotal: egpToPiasters(order.subtotal),
    discount: 0,
    shippingFee: egpToPiasters(order.shippingPrice),
    total: egpToPiasters(order.totalAmount),
    adminNote: null,
    createdAt: order.orderDate,
    history,
  };
}

export async function getAdminOrder(request: Request, number: string): Promise<AdminOrder> {
  await requireAdmin(request);
  const { order } = await api<{ order: BackendOrderById }>(
    request,
    `/api/orders/${encodeURIComponent(number)}`,
  ).catch((err) => {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      throw data(null, { status: 404 });
    }
    throw err;
  });
  return mapAdminOrder(order);
}

export async function setAdminOrderStatus(
  request: Request,
  number: string,
  body: AdminOrderStatusBody,
): Promise<AdminOrder> {
  await requireAdmin(request);
  await api(request, `/api/orders/${encodeURIComponent(number)}/status`, {
    method: "PUT",
    body: JSON.stringify({ status: body.to }),
  }).catch((err) => {
    if (err instanceof ApiError && err.status === 404) {
      throw data(null, { status: 404 });
    }
    throw err;
  });
  return getAdminOrder(request, number);
}
