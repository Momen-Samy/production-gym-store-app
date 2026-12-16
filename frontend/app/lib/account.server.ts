import {
  ACCOUNT_ORDERS_PAGE_SIZE,
  type AccountOrder,
  type AccountOrderItem,
  type AccountOrderList,
  type AccountOrderListReview,
  type AccountShell,
  accountOrdersQuery,
  type ChangePasswordBody,
  type CreateReviewBody,
  ERROR_CODES,
  type Governorate,
  MAX_SAVED_ADDRESSES,
  type OrderAddableItem,
  type OrderStatus,
  type Profile,
  type ReviewState,
  type SavedAddress,
  type SavedAddressBody,
  type SaveOrderChangesBody,
  type UpdateProfileBody,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { api, apiRaw } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendAddress,
  type BackendAddressListItem,
  type BackendBundleDetails,
  type BackendBundleListItem,
  type BackendCityListItem,
  type BackendCustomerReviews,
  type BackendOrderById,
  type BackendOrderListItem,
  type BackendProductDetails,
  type BackendProductListItem,
  bundleIdFromSlug,
  bundleLineId,
  bundleOptions,
  bundleSlug,
  egpToPiasters,
  formatVariantLabel,
  isBundleSlug,
  isBundleVariantId,
  orderBundleLabel,
  parseBundleLineId,
} from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { getRawSession, getSession, requireUser } from "./session.server";

export async function getAccountShell(request: Request): Promise<AccountShell> {
  const { name, email, role } = await requireUser(request);
  return { user: { name, email }, isAdmin: role === "admin" };
}

export async function getProfile(request: Request): Promise<Profile> {
  const user = await requireUser(request);
  return { name: user.name, email: user.email, phone: user.phone };
}

export async function updateProfile(request: Request, body: UpdateProfileBody): Promise<Profile> {
  const user = await requireUser(request);
  const res = await apiRaw(request, "/api/auth/update-user", {
    method: "POST",
    body: JSON.stringify({
      name: body.name,
      phone: body.phone ?? user.phone ?? "",
    }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, ERROR_CODES.SAVE_FAILED, "Couldn't update profile");
  }
  return {
    name: body.name,
    email: user.email,
    phone: body.phone ?? user.phone,
  };
}

export async function changePassword(request: Request, body: ChangePasswordBody): Promise<void> {
  await requireUser(request);
  const res = await apiRaw(request, "/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      revokeOtherSessions: false,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const parsed = text ? (JSON.parse(text) as { code?: string; message?: string }) : null;
    if (
      res.status === 400 ||
      parsed?.code?.includes("PASSWORD") ||
      parsed?.code?.includes("CREDENTIAL")
    ) {
      throw new ApiError(400, ERROR_CODES.WRONG_PASSWORD, "Wrong password");
    }
    throw new ApiError(
      res.status,
      ERROR_CODES.INTERNAL_ERROR,
      parsed?.message ?? "Couldn't change password",
    );
  }
}

type CustomerReviewMaps = {
  products: Map<string, BackendCustomerReviews["productReviews"][number]>;
  bundles: Map<string, BackendCustomerReviews["bundleReviews"][number]>;
};

function collectOrderReviews(
  detail: BackendOrderById | null,
  maps: CustomerReviewMaps,
): AccountOrderListReview[] {
  if (!detail) return [];
  const reviews: AccountOrderListReview[] = [];
  const seenProducts = new Set<string>();
  for (const item of detail.productOrderItems) {
    if (seenProducts.has(item.productId)) continue;
    seenProducts.add(item.productId);
    const rev = maps.products.get(item.productId);
    if (rev) {
      reviews.push({
        itemName: item.productTitle,
        rating: rev.rating,
        body: rev.comment,
        createdAt: rev.reviewDate,
      });
    }
  }
  const seenBundles = new Set<string>();
  for (const item of detail.bundleOrderItems) {
    if (seenBundles.has(item.bundleId)) continue;
    seenBundles.add(item.bundleId);
    const rev = maps.bundles.get(item.bundleId);
    if (rev) {
      reviews.push({
        itemName: item.bundleTitle,
        rating: rev.rating,
        body: rev.comment,
        createdAt: rev.reviewDate,
      });
    }
  }
  return reviews;
}

export async function getAccountOrders(request: Request): Promise<AccountOrderList> {
  const user = await requireUser(request);
  const query = parseQuery(request, accountOrdersQuery);
  const [{ orders: all }, myReviews] = await Promise.all([
    api<{ orders: BackendOrderListItem[] }>(request, "/api/orders"),
    user.role === "user"
      ? api<BackendCustomerReviews>(request, "/api/reviews/me").catch(() => ({
          productReviews: [],
          bundleReviews: [],
        }))
      : Promise.resolve({ productReviews: [], bundleReviews: [] }),
  ]);

  const reviewMaps: CustomerReviewMaps = {
    products: new Map(myReviews.productReviews.map((r) => [r.productId, r])),
    bundles: new Map(myReviews.bundleReviews.map((r) => [r.bundleId, r])),
  };

  const counts: Record<OrderStatus, number> = {
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
    canceled: 0,
  };
  for (const order of all) {
    counts[order.status] += 1;
  }

  const q = query.q?.toLowerCase();
  const filtered = all.filter((o) => {
    if (query.status && o.status !== query.status) return false;
    if (!q) return true;
    return (
      o.orderId.toLowerCase().includes(q) ||
      o.cityName.toLowerCase().includes(q) ||
      o.address.toLowerCase().includes(q) ||
      o.orderDate.toLowerCase().includes(q) ||
      o.status.toLowerCase().includes(q)
    );
  });

  const {
    items,
    page: current,
    pageCount,
    total,
  } = paginate(filtered, query.page, ACCOUNT_ORDERS_PAGE_SIZE);

  const details = await Promise.all(
    items.map((o) =>
      api<{ order: BackendOrderById }>(request, `/api/orders/${encodeURIComponent(o.orderId)}`)
        .then((r) => r.order)
        .catch(() => null),
    ),
  );

  return {
    orders: items.map((o, idx) => {
      const detail = details[idx] ?? null;
      const itemCount = detail
        ? detail.productOrderItems.reduce((sum, i) => sum + i.quantity, 0) +
          detail.bundleOrderItems.reduce((sum, i) => sum + i.quantity, 0)
        : 1;
      return {
        number: o.orderId,
        status: o.status,
        itemCount,
        total: egpToPiasters(o.totalAmount),
        createdAt: o.orderDate,
        reviews: collectOrderReviews(detail, reviewMaps),
      };
    }),
    total,
    allTotal: all.length,
    counts,
    page: current,
    pageCount,
  };
}

function reviewStateFor(
  status: BackendOrderById["status"],
  hasReview: boolean,
  canReviewAsUser: boolean,
): ReviewState {
  if (hasReview) return "reviewed";
  if (status !== "delivered") return "unavailable";
  return canReviewAsUser ? "available" : "unavailable";
}

export async function getAccountOrder(request: Request, number: string): Promise<AccountOrder> {
  const user = await requireUser(request);
  const [orderRes, myReviews] = await Promise.all([
    api<{ order: BackendOrderById }>(request, `/api/orders/${encodeURIComponent(number)}`).catch(
      (err) => {
        if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
          throw data(null, { status: 404 });
        }
        throw err;
      },
    ),
    user.role === "user"
      ? api<BackendCustomerReviews>(request, "/api/reviews/me").catch(() => ({
          productReviews: [],
          bundleReviews: [],
        }))
      : Promise.resolve({ productReviews: [], bundleReviews: [] }),
  ]);

  const { order } = orderRes;
  const productReviewMap = new Map(myReviews.productReviews.map((r) => [r.productId, r]));
  const bundleReviewMap = new Map(myReviews.bundleReviews.map((r) => [r.bundleId, r]));
  const canReview = user.role === "user";

  const items: AccountOrderItem[] = [
    ...order.productOrderItems.map((item) => {
      const existing = productReviewMap.get(item.productId);
      return {
        productSlug: item.productId,
        variantId: item.variant.variantId,
        name: item.productTitle,
        variantLabel: formatVariantLabel(item.variant.size, item.variant.color),
        image: item.imageUrl || "",
        unitPrice: egpToPiasters(item.unitPrice),
        quantity: item.quantity,
        lineTotal: egpToPiasters(item.lineTotal),
        reviewState: reviewStateFor(order.status, Boolean(existing), canReview),
        review: existing
          ? {
              rating: existing.rating,
              body: existing.comment,
              createdAt: existing.reviewDate,
            }
          : null,
      };
    }),
    ...order.bundleOrderItems.map((item) => {
      const existing = bundleReviewMap.get(item.bundleId);
      return {
        productSlug: bundleSlug(item.bundleId),
        variantId: bundleLineId(
          item.bundleId,
          item.products.flatMap((p) => p.variants.map((v) => v.variantId)),
        ),
        name: item.bundleTitle,
        variantLabel: orderBundleLabel(item),
        image: item.imageUrl || "",
        unitPrice: egpToPiasters(item.unitPrice),
        quantity: item.quantity,
        lineTotal: egpToPiasters(item.lineTotal),
        reviewState: reviewStateFor(order.status, Boolean(existing), canReview),
        review: existing
          ? {
              rating: existing.rating,
              body: existing.comment,
              createdAt: existing.reviewDate,
            }
          : null,
      };
    }),
  ];

  let history: AccountOrder["history"];
  if (order.statusHistory && order.statusHistory.length > 0) {
    history = order.statusHistory.map((h) => ({ status: h.status, at: h.createdAt }));
  } else if (order.status === "pending") {
    history = [{ status: "pending", at: order.orderDate }];
  } else {
    history = [
      { status: "pending", at: order.orderDate },
      { status: order.status, at: order.updatedAt },
    ];
  }

  return {
    number: order.orderId,
    status: order.status,
    createdAt: order.orderDate,
    customerName: order.recipientName || user.name,
    phone: order.phone,
    governorate: order.cityName,
    addressLine: order.address,
    apartment: null,
    notes: null,
    items,
    subtotal: egpToPiasters(order.subtotal),
    discount: 0,
    shippingFee: egpToPiasters(order.shippingPrice),
    total: egpToPiasters(order.totalAmount),
    history,
  };
}

export type UpdateAccountOrderInput = {
  addressId?: string;
  productItems?: { variantId: string; productId?: string; quantity: number }[];
  bundleItems?: { bundleId: string; quantity: number; variantIds?: string[] }[];
};

export async function updateAccountOrder(
  request: Request,
  orderId: string,
  body: UpdateAccountOrderInput,
): Promise<void> {
  await requireUser(request);
  await api(request, `/api/orders/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function saveAccountOrderChanges(
  request: Request,
  orderId: string,
  input: SaveOrderChangesBody,
): Promise<void> {
  await requireUser(request);

  const body: UpdateAccountOrderInput = {};
  if (input.items !== undefined) {
    const productItems: { variantId: string; productId?: string; quantity: number }[] = [];
    const bundleItems: { bundleId: string; quantity: number; variantIds?: string[] }[] = [];
    for (const item of input.items) {
      if (isBundleVariantId(item.variantId)) {
        const { bundleId, variantIds } = parseBundleLineId(item.variantId);
        bundleItems.push({
          bundleId,
          quantity: item.quantity,
          ...(variantIds.length > 0 ? { variantIds } : {}),
        });
      } else {
        productItems.push({
          variantId: item.variantId,
          ...(item.productId ? { productId: item.productId } : {}),
          quantity: item.quantity,
        });
      }
    }
    body.productItems = productItems;
    body.bundleItems = bundleItems;
  }

  if (input.addressId) {
    body.addressId = input.addressId;
    await updateAccountOrder(request, orderId, body);
    return;
  }

  if (input.newAddress) {
    const created = await api<{ address: BackendAddress }>(request, "/api/addresses", {
      method: "POST",
      body: JSON.stringify({
        name: input.newAddress.fullName,
        phone: input.newAddress.phone,
        cityId: input.newAddress.governorateId,
        address: input.newAddress.apartment
          ? `${input.newAddress.address}, ${input.newAddress.apartment}`
          : input.newAddress.address,
      }),
    });
    body.addressId = created.address.addressId;
    try {
      await updateAccountOrder(request, orderId, body);
    } finally {
      if (!input.saveAddress) {
        await api<void>(request, `/api/addresses/${created.address.addressId}`, {
          method: "DELETE",
        }).catch(() => null);
      }
    }
    return;
  }

  await updateAccountOrder(request, orderId, body);
}

export async function getOrderEditableCatalog(request: Request): Promise<OrderAddableItem[]> {
  const [{ products }, { bundles }] = await Promise.all([
    api<{ products: BackendProductListItem[] }>(request, "/api/products").catch(() => ({
      products: [],
    })),
    api<{ bundles: BackendBundleListItem[] }>(request, "/api/bundles").catch(() => ({
      bundles: [],
    })),
  ]);

  const activeProducts = products.filter((p) => p.isActive);
  const details = await Promise.all(
    activeProducts.map((p) =>
      api<{ product: BackendProductDetails }>(request, `/api/products/${p.productId}`)
        .then((res) => res.product)
        .catch(() => null),
    ),
  );

  const productItems: OrderAddableItem[] = details
    .filter((p): p is BackendProductDetails => Boolean(p && p.isActive !== false))
    .map((product) => {
      const sortedImages = [...product.images].sort((a, b) => a.position - b.position);
      const variants = product.variants
        .filter((v) => v.isActive !== false)
        .map((v) => ({
          id: v.variantId,
          label: formatVariantLabel(v.size, v.color),
          stock: v.stock,
        }));
      return {
        productSlug: product.productId,
        name: product.title,
        image: sortedImages[0]?.url || "",
        unitPrice: egpToPiasters(product.priceAfterDiscount ?? product.price),
        variants,
      };
    })
    .filter((item) => item.variants.length > 0);

  const activeBundles = bundles.filter((b) => b.isActive);
  const bundleDetails = await Promise.all(
    activeBundles.map((b) =>
      api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${b.bundleId}`)
        .then((res) => res.bundle)
        .catch(() => null),
    ),
  );
  const bundleItems: OrderAddableItem[] = activeBundles
    .map((bundle, index) => ({
      productSlug: bundleSlug(bundle.bundleId),
      name: bundle.title,
      image: bundle.imageUrl || "",
      unitPrice: egpToPiasters(bundle.priceAfterDiscount ?? bundle.price),
      variants: bundleDetails[index] ? bundleOptions(bundleDetails[index]) : [],
    }))
    .filter((item) => item.variants.length > 0);

  return [...productItems, ...bundleItems];
}

export async function cancelAccountOrder(request: Request, orderId: string): Promise<void> {
  await requireUser(request);
  await api(request, `/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
  });
}

export async function createReview(request: Request, body: CreateReviewBody): Promise<void> {
  await requireUser(request);
  const path = isBundleSlug(body.productSlug)
    ? `/api/reviews/bundles/${bundleIdFromSlug(body.productSlug)}`
    : `/api/reviews/products/${body.productSlug}`;

  try {
    await api(request, path, {
      method: "POST",
      body: JSON.stringify({
        rating: body.rating,
        comment: body.body,
      }),
    });
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.code === "REVIEW_ALREADY_EXISTS") {
        throw new ApiError(409, ERROR_CODES.ALREADY_REVIEWED, "Already reviewed");
      }
      if (err.status === 403) {
        throw new ApiError(
          403,
          ERROR_CODES.REVIEW_NOT_ALLOWED,
          "You can't review this product yet",
        );
      }
    }
    throw err;
  }
}

function mapAddress(a: BackendAddressListItem): SavedAddress {
  return {
    id: a.addressId,
    fullName: a.name,
    phone: a.phone ?? "",
    governorateId: a.cityId,
    governorateName: a.cityName,
    address: a.address,
    apartment: null,
    isDefault: false,
  };
}

export async function getAddresses(request: Request): Promise<{
  addresses: SavedAddress[];
  governorates: Governorate[];
  limit: number;
}> {
  await requireUser(request);
  const [addressesRes, citiesRes] = await Promise.all([
    api<{ addresses: BackendAddressListItem[] }>(request, "/api/addresses").catch((err) => {
      if (err instanceof ApiError && err.status === 403) return { addresses: [] };
      throw err;
    }),
    api<{ cities: BackendCityListItem[] }>(request, "/api/cities?activeOnly=true").catch(() => ({
      cities: [],
    })),
  ]);

  return {
    addresses: addressesRes.addresses.map(mapAddress),
    governorates: citiesRes.cities.map((c) => ({
      id: c.cityId,
      name: c.cityName,
      shippingFee: 0,
    })),
    limit: MAX_SAVED_ADDRESSES,
  };
}

export async function addAddress(request: Request, body: SavedAddressBody): Promise<void> {
  await requireUser(request);
  await api(request, "/api/addresses", {
    method: "POST",
    body: JSON.stringify({
      name: body.fullName,
      phone: body.phone,
      cityId: body.governorateId,
      address: body.apartment ? `${body.address}, ${body.apartment}` : body.address,
    }),
  });
}

export async function updateAddress(
  request: Request,
  id: string,
  body: SavedAddressBody,
): Promise<void> {
  await requireUser(request);
  try {
    await api(request, `/api/addresses/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: body.fullName,
        phone: body.phone,
        cityId: body.governorateId,
        address: body.apartment ? `${body.address}, ${body.apartment}` : body.address,
      }),
    });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      throw data(null, { status: 404 });
    }
    throw err;
  }
}

export async function setDefaultAddress(request: Request, _id: string): Promise<void> {
  await requireUser(request);
}

export async function deleteAddress(request: Request, id: string): Promise<void> {
  await requireUser(request);
  try {
    await api(request, `/api/addresses/${id}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      throw data(null, { status: 404 });
    }
    throw err;
  }
}

export async function getCheckoutAddresses(
  request: Request,
): Promise<{ addresses: SavedAddress[]; limit: number } | null> {
  const session = await getRawSession(request);
  if (session?.user.role !== "user") return null;
  const res = await api<{ addresses: BackendAddressListItem[] }>(request, "/api/addresses").catch(
    () => null,
  );
  if (!res) return null;
  return {
    addresses: res.addresses.map(mapAddress),
    limit: MAX_SAVED_ADDRESSES,
  };
}

export async function getOrderClaim(
  request: Request,
  _token: string,
): Promise<{ signedIn: boolean; claimed: boolean }> {
  const signedIn = (await getSession(request)) !== null;
  return { signedIn, claimed: signedIn };
}

export async function claimOrder(request: Request, _token: string): Promise<void> {
  await requireUser(request);
}
