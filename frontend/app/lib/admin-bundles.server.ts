import {
  ADMIN_BUNDLES_PAGE_SIZE,
  type AdminBundleDetail,
  type AdminBundleForm,
  type AdminBundleInput,
  type AdminBundleItemSummary,
  type AdminBundleList,
  type AdminBundleListItem,
  type AdminBundleSelectableProduct,
  adminBundleListQuery,
  type Category,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { getAdminSettings } from "./admin-settings.server";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendBundleDetails,
  type BackendBundleListItem,
  type BackendCatalogImage,
  type BackendProductDetails,
  type BackendProductListItem,
  egpToPiasters,
  egpToPiastersOrNull,
  piastersToEgp,
} from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

const COLLECTIONS: Category[] = [
  { slug: "unique", name: "Unique" },
  { slug: "legacy", name: "Legacy" },
];

const collectionName = (collection: string) => (collection === "legacy" ? "Legacy" : "Unique");

function firstSortedImageUrl(images: BackendCatalogImage[]): string | null {
  if (images.length === 0) return null;
  const sorted = [...images].sort((a, b) => a.position - b.position || a.imageId - b.imageId);
  return sorted[0]?.url ?? null;
}

function mapBundleDetail(b: BackendBundleDetails): AdminBundleDetail {
  return {
    id: b.bundleId,
    name: b.title,
    collection: b.collection,
    description: b.description,
    price: egpToPiasters(b.price),
    salePrice: egpToPiastersOrNull(b.priceAfterDiscount),
    active: b.isActive ?? true,
    bundleImage: b.bundleImage
      ? { imageId: b.bundleImage.imageId, url: b.bundleImage.url, alt: b.title }
      : null,
    selectedVariantIds: (b.items ?? []).map((item) => item.variantId),
  };
}

function toBundleListItem(
  b: BackendBundleListItem,
  detail: BackendBundleDetails | undefined,
  lowStockThreshold: number,
): AdminBundleListItem {
  const items: AdminBundleItemSummary[] = (detail?.items ?? []).map((item) => ({
    id: item.bundleItemId,
    productId: item.productId,
    productName: item.productTitle,
    productImage: item.productImageUrl,
    variantId: item.variantId,
    size: item.size,
    color: item.color,
    stock: item.stock,
    active: item.isActive,
    lowStock: item.stock <= lowStockThreshold,
  }));

  const activeItems = items.filter((item) => item.active);
  const stockPool = activeItems.length > 0 ? activeItems : items;
  const lowStock = stockPool.some((item) => item.lowStock);

  return {
    id: b.bundleId,
    name: b.title,
    collection: b.collection,
    collectionName: collectionName(b.collection),
    image: detail?.bundleImage?.url ?? b.imageUrl,
    price: egpToPiasters(b.price),
    salePrice: egpToPiastersOrNull(b.priceAfterDiscount),
    active: b.isActive,
    lowStock,
    items,
  };
}

async function fetchBundleDetailMap(
  request: Request,
  bundleIds: string[],
): Promise<Map<string, BackendBundleDetails>> {
  const details = await Promise.all(
    bundleIds.map((id) =>
      api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${id}`)
        .then((r) => r.bundle)
        .catch(() => null),
    ),
  );
  const map = new Map<string, BackendBundleDetails>();
  for (const d of details) {
    if (d) map.set(d.bundleId, d);
  }
  return map;
}

async function fetchSelectableProducts(request: Request): Promise<AdminBundleSelectableProduct[]> {
  const { products } = await api<{ products: BackendProductListItem[] }>(request, "/api/products");
  const details = await Promise.all(
    products.map((p) =>
      api<{ product: BackendProductDetails }>(request, `/api/products/${p.productId}`)
        .then((r) => r.product)
        .catch(() => null),
    ),
  );

  return details
    .filter((d): d is BackendProductDetails => d !== null)
    .map((d) => ({
      id: d.productId,
      name: d.title,
      collection: d.collection,
      collectionName: collectionName(d.collection),
      image: firstSortedImageUrl(d.images),
      active: d.isActive ?? true,
      variants: d.variants.map((v) => ({
        id: v.variantId,
        size: v.size,
        color: v.color,
        stock: v.stock,
        active: v.isActive ?? true,
      })),
    }));
}

export async function getAdminBundles(request: Request): Promise<AdminBundleList> {
  await requireAdmin(request);
  const query = parseQuery(request, adminBundleListQuery.catch({ page: 1 }));
  const [{ bundles }, settings] = await Promise.all([
    api<{ bundles: BackendBundleListItem[] }>(request, "/api/bundles"),
    getAdminSettings(request).catch(() => ({ lowStockThreshold: 5 })),
  ]);

  const needle = query.q?.toLowerCase();
  const filtered = bundles.filter(
    (bundle) => !needle || bundle.title.toLowerCase().includes(needle),
  );

  if (query.stock !== "low") {
    const { items: pageBundles, ...paging } = paginate(
      filtered,
      query.page,
      ADMIN_BUNDLES_PAGE_SIZE,
    );
    const detailMap = await fetchBundleDetailMap(
      request,
      pageBundles.map((b) => b.bundleId),
    );
    const items = pageBundles.map((b) =>
      toBundleListItem(b, detailMap.get(b.bundleId), settings.lowStockThreshold),
    );
    return { bundles: items, ...paging };
  }

  const detailMap = await fetchBundleDetailMap(
    request,
    filtered.map((b) => b.bundleId),
  );
  const matches = filtered
    .map((b) => toBundleListItem(b, detailMap.get(b.bundleId), settings.lowStockThreshold))
    .filter((b) => b.lowStock);

  const { items, ...paging } = paginate(matches, query.page, ADMIN_BUNDLES_PAGE_SIZE);
  return { bundles: items, ...paging };
}

export async function getAdminBundle(request: Request, id: string): Promise<AdminBundleForm> {
  await requireAdmin(request);

  if (id === "new") {
    const products = await fetchSelectableProducts(request);
    return { bundle: null, collections: COLLECTIONS, products };
  }

  const [{ bundle }, products] = await Promise.all([
    api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${id}`).catch((err) => {
      if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
        throw data(null, { status: 404 });
      }
      throw err;
    }),
    fetchSelectableProducts(request),
  ]);

  return {
    bundle: mapBundleDetail(bundle),
    collections: COLLECTIONS,
    products,
  };
}

function buildWriteInit(
  method: "POST" | "PUT",
  payload: object,
  newFile: File | null,
): RequestInit {
  if (!newFile) {
    return { method, body: JSON.stringify(payload) };
  }
  const fd = new FormData();
  fd.append("data", JSON.stringify(payload));
  fd.append("images", newFile);
  return { method, body: fd };
}

export async function saveAdminBundle(
  request: Request,
  id: string | null,
  input: AdminBundleInput,
  newFile: File | null = null,
): Promise<AdminBundleDetail> {
  await requireAdmin(request);

  let removeImageIds: number[] | undefined;
  if (id !== null && input.bundleImage === null && !newFile) {
    const existing = await api<{ bundle: BackendBundleDetails }>(request, `/api/bundles/${id}`);
    if (existing.bundle.bundleImage) {
      removeImageIds = [existing.bundle.bundleImage.imageId];
    }
  }

  const payload = {
    title: input.name,
    description: input.description,
    price: piastersToEgp(input.price),
    priceAfterDiscount: input.salePrice === null ? null : piastersToEgp(input.salePrice),
    collection: input.collection,
    isActive: input.active,
    variantIds: input.variantIds,
    ...(removeImageIds ? { removeImageIds } : {}),
  };

  const path = id === null ? "/api/bundles" : `/api/bundles/${id}`;
  const method = id === null ? "POST" : "PUT";
  const { bundle } = await api<{ bundle: BackendBundleDetails }>(
    request,
    path,
    buildWriteInit(method, payload, newFile),
  );
  return mapBundleDetail(bundle);
}

export async function deleteAdminBundle(request: Request, id: string): Promise<void> {
  await requireAdmin(request);
  await api(request, `/api/bundles/${id}`, { method: "DELETE" });
}
