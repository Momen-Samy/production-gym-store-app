import type {
  Governorate,
  OrderView,
  PlaceOrderBody,
  PlaceOrderResult,
} from "@ox/backend/contracts";
import { getEnv } from "@ox/backend/env";
import { getCheckoutAddresses } from "./account.server";
import { api, apiRaw, mergeCookies, readSetCookies } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendAddress,
  type BackendCityListItem,
  type BackendOrderById,
  egpToPiasters,
  formatVariantLabel,
  isBundleVariantId,
  orderBundleLabel,
  parseBundleLineId,
} from "./backend-types.server";
import { quoteCart } from "./cart.server";
import { getRawSession } from "./session.server";

export async function getCheckoutData(request: Request) {
  const [{ cities }, saved] = await Promise.all([
    api<{ cities: BackendCityListItem[] }>(request, "/api/cities?activeOnly=true").catch(() => ({
      cities: [],
    })),
    getCheckoutAddresses(request),
  ]);

  return {
    governorates: cities.map(
      (c): Governorate => ({
        id: c.cityId,
        name: c.cityName,
        shippingFee: 0,
      }),
    ),
    saved,
    turnstileSiteKey: getEnv().TURNSTILE_SITE_KEY ?? null,
  };
}

export type PlaceOrderOutcome =
  | { ok: true; result: PlaceOrderResult; setCookies: string[] }
  | { ok: false; errors: Partial<Record<keyof PlaceOrderBody, string>> };

function mapPlaceOrderError(err: ApiError): Partial<Record<keyof PlaceOrderBody, string>> {
  switch (err.code) {
    case "INSUFFICIENT_STOCK":
    case "VARIANT_NOT_FOUND":
    case "BUNDLE_NOT_FOUND":
    case "BUNDLE_UNAVAILABLE":
    case "VARIANT_PRODUCT_MISMATCH":
    case "ORDER_TOTAL_EXCEEDED":
      return { items: err.message };
    case "ADDRESS_NOT_FOUND":
    case "CITY_NOT_FOUND":
      return { governorateId: "Select a governorate" };
    case "PHONE_REQUIRED":
      return { phone: "Enter your mobile number" };
    case "TOO_MANY_OPEN_ORDERS":
      return { phone: err.message };
    case "FORBIDDEN":
      return { items: "Sign in with a customer account to place an order" };
    default:
      return { items: err.message };
  }
}

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

async function verifyTurnstile(token: string | undefined): Promise<string | null> {
  const secret = getEnv().TURNSTILE_SECRET_KEY;
  if (!secret) return null;
  if (!token) return "Complete the check to place your order";
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await res.json()) as { success?: boolean };
    return result.success ? null : "The check expired. Complete it again to place your order";
  } catch {
    return "Could not verify the check. Try again";
  }
}

function splitOrderItems(
  items: PlaceOrderBody["items"],
  lines: { variantId: string; productSlug: string }[],
) {
  const productItems: { variantId: string; productId?: string; quantity: number }[] = [];
  const bundleItems: { bundleId: string; quantity: number; variantIds?: string[] }[] = [];
  for (const item of items) {
    if (isBundleVariantId(item.variantId)) {
      const { bundleId, variantIds } = parseBundleLineId(item.variantId);
      bundleItems.push({
        bundleId,
        quantity: item.quantity,
        ...(variantIds.length > 0 ? { variantIds } : {}),
      });
      continue;
    }
    const line = lines.find((l) => l.variantId === item.variantId);
    const productId = item.productId || line?.productSlug;
    productItems.push({
      variantId: item.variantId,
      ...(productId ? { productId } : {}),
      quantity: item.quantity,
    });
  }
  return { productItems, bundleItems };
}

type OrderErrors = Partial<Record<keyof PlaceOrderBody, string>>;

function quoteProblems(quote: Awaited<ReturnType<typeof quoteCart>>): OrderErrors | null {
  if (quote.promo && quote.promo.status !== "applied") {
    return { promoCode: quote.promo.message };
  }
  if (quote.lines.length === 0) {
    return { items: "Your cart is empty" };
  }
  if (quote.lines.some((line) => line.problem)) {
    return { items: "Some items are no longer available" };
  }
  return null;
}

async function createCheckoutAddress(
  request: Request,
  body: PlaceOrderBody,
  headers: Record<string, string> | undefined,
): Promise<string> {
  const created = await api<{ address: BackendAddress }>(request, "/api/addresses", {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: body.customerName,
      phone: body.phone,
      cityId: body.governorateId,
      address: body.apartment ? `${body.address}, ${body.apartment}` : body.address,
    }),
  });
  return created.address.addressId;
}

async function startGuestSession(
  request: Request,
): Promise<{ cookieHeader: string; setCookies: string[] } | null> {
  const anonRes = await apiRaw(request, "/api/auth/sign-in/anonymous", {
    method: "POST",
    body: "{}",
  });
  if (!anonRes.ok) return null;
  const setCookies = readSetCookies(anonRes);
  return { cookieHeader: mergeCookies(request.headers.get("Cookie"), setCookies), setCookies };
}

export async function placeOrder(
  request: Request,
  body: PlaceOrderBody,
): Promise<PlaceOrderOutcome> {
  const botCheckError = await verifyTurnstile(body.turnstileToken);
  if (botCheckError) {
    return { ok: false, errors: { turnstileToken: botCheckError } };
  }

  const quote = await quoteCart(request, {
    items: body.items,
    governorateId: body.governorateId,
    promoCode: body.promoCode || undefined,
  });
  const quoteErrors = quoteProblems(quote);
  if (quoteErrors) {
    return { ok: false, errors: quoteErrors };
  }
  if (quote.shipping === null) {
    return { ok: false, errors: { governorateId: "Select a governorate" } };
  }

  const rawSession = await getRawSession(request);
  if (rawSession?.user.role === "admin") {
    return {
      ok: false,
      errors: { items: "Sign in with a customer account to place an order" },
    };
  }

  const session = rawSession
    ? { cookieHeader: request.headers.get("Cookie"), setCookies: [] }
    : await startGuestSession(request);
  if (!session) {
    return { ok: false, errors: { items: "Could not start guest checkout. Try again" } };
  }
  const { cookieHeader, setCookies } = session;

  const authedHeaders = cookieHeader ? { Cookie: cookieHeader } : undefined;
  let addressId = body.addressId;
  let temporaryAddress = false;

  if (!addressId) {
    try {
      addressId = await createCheckoutAddress(request, body, authedHeaders);
      temporaryAddress = Boolean(rawSession && !rawSession.user.isAnonymous && !body.saveAddress);
    } catch (err) {
      if (err instanceof ApiError) return { ok: false, errors: mapPlaceOrderError(err) };
      throw err;
    }
  }

  const { productItems, bundleItems } = splitOrderItems(body.items, quote.lines);

  let created: { orderId: string; accessToken: string };
  try {
    created = await api<{ orderId: string; accessToken: string }>(request, "/api/orders", {
      method: "POST",
      headers: authedHeaders,
      body: JSON.stringify({
        addressId,
        method: "cash",
        ...(productItems.length > 0 ? { productItems } : {}),
        ...(bundleItems.length > 0 ? { bundleItems } : {}),
      }),
    });
  } catch (err) {
    if (err instanceof ApiError) return { ok: false, errors: mapPlaceOrderError(err) };
    throw err;
  }

  if (temporaryAddress) {
    await api<void>(request, `/api/addresses/${addressId}`, {
      method: "DELETE",
      headers: authedHeaders,
    }).catch(() => null);
  }

  return {
    ok: true,
    result: { order: { number: created.orderId, token: created.accessToken } },
    setCookies,
  };
}

function toOrderView(order: BackendOrderById, token: string): OrderView {
  return {
    number: order.orderId,
    token,
    status: order.status,
    customerName: order.recipientName ?? "",
    phone: order.phone,
    governorateName: order.cityName,
    address: order.address,
    apartment: null,
    notes: null,
    lines: [
      ...order.productOrderItems.map((item) => ({
        productName: item.productTitle,
        variantLabel: formatVariantLabel(item.variant.size, item.variant.color),
        image: item.imageUrl || "",
        unitPrice: egpToPiasters(item.unitPrice),
        quantity: item.quantity,
        lineTotal: egpToPiasters(item.lineTotal),
      })),
      ...order.bundleOrderItems.map((item) => ({
        productName: item.bundleTitle,
        variantLabel: orderBundleLabel(item),
        image: item.imageUrl || "",
        unitPrice: egpToPiasters(item.unitPrice),
        quantity: item.quantity,
        lineTotal: egpToPiasters(item.lineTotal),
      })),
    ],
    subtotal: egpToPiasters(order.subtotal),
    discount: 0,
    shippingFee: egpToPiasters(order.shippingPrice),
    total: egpToPiasters(order.totalAmount),
  };
}

const ORDER_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getOrder(request: Request, token: string): Promise<OrderView | null> {
  if (!ORDER_TOKEN.test(token)) return null;
  try {
    const { order } = await api<{ order: BackendOrderById }>(
      request,
      `/api/orders/link/${encodeURIComponent(token)}`,
    );
    return toOrderView(order, token);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) return null;
    throw err;
  }
}
