import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  type AdminColor,
  type AdminProductDetail,
  type AdminProductForm,
  type AdminProductInput,
  type AdminProductList,
  type AdminProductListItem,
  adminProductListQuery,
  type Category,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { getAdminSettings } from "./admin-settings.server";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import {
  type BackendCatalogImage,
  type BackendColor,
  type BackendProductDetails,
  type BackendProductListItem,
  egpToPiasters,
  egpToPiastersOrNull,
  piastersToEgp,
} from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

const PRODUCT_CATEGORIES: Category[] = [
  { slug: "unique", name: "Unique" },
  { slug: "legacy", name: "Legacy" },
];

const collectionName = (collection: string) => (collection === "legacy" ? "Legacy" : "Unique");

function mapImages(images: BackendCatalogImage[], title: string) {
  return [...images]
    .sort((a, b) => a.position - b.position)
    .map((img) => ({ url: img.url, alt: title }));
}

function mapProductDetail(p: BackendProductDetails): AdminProductDetail {
  return {
    id: p.productId,
    name: p.title,
    categorySlug: p.collection,
    description: p.description,
    price: egpToPiasters(p.price),
    salePrice: egpToPiastersOrNull(p.priceAfterDiscount),
    active: p.isActive ?? true,
    images: mapImages(p.images, p.title),
    variants: p.variants.map((v) => ({
      id: v.variantId,
      size: v.size,
      color: v.color,
      stock: v.stock,
      active: v.isActive ?? true,
    })),
  };
}

export async function getAdminColors(request: Request): Promise<AdminColor[]> {
  await requireAdmin(request);
  const { colors } = await api<{ colors: BackendColor[] }>(request, "/api/colors").catch(() => ({
    colors: [],
  }));
  return colors.map((c) => ({ id: c.colorId, name: c.name }));
}

export async function createAdminColor(request: Request, name: string): Promise<AdminColor> {
  await requireAdmin(request);
  const { color } = await api<{ color: BackendColor }>(request, "/api/colors", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return { id: color.colorId, name: color.name };
}

export async function deleteAdminColor(request: Request, id: string): Promise<void> {
  await requireAdmin(request);
  await api(request, `/api/colors/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

function toProductListItem(
  p: BackendProductListItem,
  detail: BackendProductDetails | undefined,
  lowStockThreshold: number,
): AdminProductListItem {
  const rawVariants = detail?.variants ?? [];
  const variants = rawVariants.map((v) => ({
    id: v.variantId,
    size: v.size,
    color: v.color,
    stock: v.stock,
    active: v.isActive ?? true,
    lowStock: v.stock <= lowStockThreshold,
  }));
  const activeVariants = variants.filter((v) => v.active);
  const stockPool = activeVariants.length > 0 ? activeVariants : variants;
  const totalStock = stockPool.reduce((sum, v) => sum + v.stock, 0);
  const lowStock = stockPool.some((v) => v.lowStock);
  return {
    id: p.productId,
    slug: p.productId,
    name: p.title,
    categorySlug: p.collection,
    categoryName: collectionName(p.collection),
    image: p.imageUrl,
    price: egpToPiasters(p.price),
    salePrice: egpToPiastersOrNull(p.priceAfterDiscount),
    active: p.isActive,
    totalStock,
    lowStock,
    variants,
  };
}

async function fetchProductDetailMap(
  request: Request,
  productIds: string[],
): Promise<Map<string, BackendProductDetails>> {
  const details = await Promise.all(
    productIds.map((id) =>
      api<{ product: BackendProductDetails }>(request, `/api/products/${id}`)
        .then((r) => r.product)
        .catch(() => null),
    ),
  );
  const detailMap = new Map<string, BackendProductDetails>();
  for (const d of details) {
    if (d) detailMap.set(d.productId, d);
  }
  return detailMap;
}

export async function getAdminProducts(request: Request): Promise<AdminProductList> {
  await requireAdmin(request);
  const query = parseQuery(request, adminProductListQuery.catch({ page: 1 }));
  const [{ products }, colors, settings] = await Promise.all([
    api<{ products: BackendProductListItem[] }>(request, "/api/products"),
    getAdminColors(request),
    getAdminSettings(request).catch(() => ({ lowStockThreshold: 5 })),
  ]);

  const needle = query.q?.toLowerCase();
  const filteredProducts = products.filter(
    (entry) => !needle || entry.title.toLowerCase().includes(needle),
  );

  if (query.stock !== "low") {
    const { items: pageProducts, ...paging } = paginate(
      filteredProducts,
      query.page,
      ADMIN_PRODUCTS_PAGE_SIZE,
    );
    const detailMap = await fetchProductDetailMap(
      request,
      pageProducts.map((p) => p.productId),
    );
    const items = pageProducts.map((p) =>
      toProductListItem(p, detailMap.get(p.productId), settings.lowStockThreshold),
    );
    return { products: items, ...paging, colors };
  }

  const detailMap = await fetchProductDetailMap(
    request,
    filteredProducts.map((p) => p.productId),
  );
  const matches = filteredProducts
    .map((p) => toProductListItem(p, detailMap.get(p.productId), settings.lowStockThreshold))
    .filter((p) => p.lowStock);

  const { items, ...paging } = paginate(matches, query.page, ADMIN_PRODUCTS_PAGE_SIZE);
  return { products: items, ...paging, colors };
}

export async function getAdminProduct(request: Request, id: string): Promise<AdminProductForm> {
  await requireAdmin(request);
  if (id === "new") {
    const colors = await getAdminColors(request);
    return { product: null, categories: PRODUCT_CATEGORIES, colors };
  }

  const [{ product }, colors] = await Promise.all([
    api<{ product: BackendProductDetails }>(request, `/api/products/${id}`).catch((err) => {
      if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
        throw data(null, { status: 404 });
      }
      throw err;
    }),
    getAdminColors(request),
  ]);

  return {
    product: mapProductDetail(product),
    categories: PRODUCT_CATEGORIES,
    colors,
  };
}

function buildImageUpdateFields(
  existingImages: BackendCatalogImage[],
  inputImages: AdminProductInput["images"],
) {
  const keptUrls = new Set(
    inputImages.filter((img) => !img.url.startsWith("pending:")).map((img) => img.url),
  );
  const removeImageIds = existingImages
    .filter((img) => !keptUrls.has(img.url))
    .map((img) => img.imageId);
  const imagePositions: { imageId: number; position: number }[] = [];

  for (let i = 0; i < inputImages.length; i++) {
    const entry = inputImages[i];
    if (!entry || entry.url.startsWith("pending:")) continue;
    const match = existingImages.find((img) => img.url === entry.url);
    if (match) {
      imagePositions.push({ imageId: match.imageId, position: i + 1 });
    }
  }

  return {
    ...(removeImageIds.length > 0 ? { removeImageIds } : {}),
    ...(imagePositions.length > 0 ? { imagePositions } : {}),
  };
}

function buildWriteInit(method: "POST" | "PUT", payload: object, newFiles: File[]): RequestInit {
  if (newFiles.length === 0) {
    return { method, body: JSON.stringify(payload) };
  }
  const fd = new FormData();
  fd.append("data", JSON.stringify(payload));
  for (const file of newFiles) {
    fd.append("images", file);
  }
  return { method, body: fd };
}

export async function saveAdminProduct(
  request: Request,
  id: string | null,
  input: AdminProductInput,
  newFiles: File[] = [],
): Promise<AdminProductDetail> {
  await requireAdmin(request);

  let imageFields: ReturnType<typeof buildImageUpdateFields> = {};
  if (id !== null) {
    const existing = await api<{ product: BackendProductDetails }>(request, `/api/products/${id}`);
    imageFields = buildImageUpdateFields(existing.product.images, input.images);
  }

  const payload = {
    title: input.name,
    description: input.description,
    price: piastersToEgp(input.price),
    priceAfterDiscount: input.salePrice === null ? null : piastersToEgp(input.salePrice),
    collection: input.categorySlug === "legacy" ? "legacy" : "unique",
    isActive: input.active,
    variants: input.variants.map((v) => ({
      size: v.size,
      color: v.color,
      stock: v.stock,
      isActive: v.active,
    })),
    ...imageFields,
  };

  const path = id === null ? "/api/products" : `/api/products/${id}`;
  const method = id === null ? "POST" : "PUT";
  const { product } = await api<{ product: BackendProductDetails }>(
    request,
    path,
    buildWriteInit(method, payload, newFiles),
  );
  return mapProductDetail(product);
}

export async function deleteAdminProduct(
  request: Request,
  id: string,
): Promise<{ mode: "hard" | "soft" }> {
  await requireAdmin(request);

  const { mode } = await api<{ mode?: "hard" | "soft" }>(request, `/api/products/${id}`, {
    method: "DELETE",
  });
  return { mode: mode ?? "soft" };
}
