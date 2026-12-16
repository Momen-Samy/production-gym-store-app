import {
  BUNDLES_CATEGORY,
  type Category,
  LIMITED_EDITION_STOCK,
  type ProductListItem,
  type ProductListQuery,
  productListQuery,
  STORE_PRODUCTS_PAGE_SIZE,
  type StoreCatalogPage,
  storeCatalogQuery,
} from "@ox/backend/contracts";
import { api } from "./api.server";
import {
  type BackendBundleListItem,
  type BackendProductListItem,
  bundleSlug,
  egpToPiasters,
  egpToPiastersOrNull,
} from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";

const STATIC_CATEGORIES: Category[] = [
  { slug: "unique", name: "Unique" },
  { slug: "legacy", name: "Legacy" },
  { slug: BUNDLES_CATEGORY, name: "Bundles" },
];

function stockFlags(isActive: boolean, stock: number) {
  const inStock = isActive && stock > 0;
  return { inStock, limitedEdition: inStock && stock <= LIMITED_EDITION_STOCK };
}

export function toProductListItem(p: BackendProductListItem): ProductListItem {
  return {
    slug: p.productId,
    name: p.title,
    categorySlug: p.collection,
    price: egpToPiasters(p.price),
    salePrice: egpToPiastersOrNull(p.priceAfterDiscount),
    image: p.imageUrl || "",
    rating: p.rating > 0 ? p.rating : null,
    reviewCount: 0,
    ...stockFlags(p.isActive, p.stock),
  };
}

export function toBundleListItem(b: BackendBundleListItem): ProductListItem {
  return {
    slug: bundleSlug(b.bundleId),
    name: b.title,
    categorySlug: BUNDLES_CATEGORY,
    price: egpToPiasters(b.price),
    salePrice: egpToPiastersOrNull(b.priceAfterDiscount),
    image: b.imageUrl || "",
    rating: b.rating > 0 ? b.rating : null,
    reviewCount: 0,
    ...stockFlags(b.isActive, b.stock),
  };
}

export async function getCategories(_request: Request): Promise<{ categories: Category[] }> {
  return { categories: STATIC_CATEGORIES };
}

export async function getProducts(
  request: Request,
  input: Partial<ProductListQuery> = {},
): Promise<{ products: ProductListItem[] }> {
  const query = productListQuery.parse(input);
  const limitParam = query.limit ? `?limit=${query.limit}` : "";

  if (query.category === BUNDLES_CATEGORY) {
    const { bundles } = await api<{ bundles: BackendBundleListItem[] }>(
      request,
      `/api/bundles${limitParam}`,
    );
    const items = bundles.filter((b) => b.isActive).map(toBundleListItem);
    return { products: query.limit ? items.slice(0, query.limit) : items };
  }

  if (query.excludeCategory === BUNDLES_CATEGORY || query.category) {
    const { products } = await api<{ products: BackendProductListItem[] }>(
      request,
      query.category ? "/api/products" : `/api/products${limitParam}`,
    );
    const items = products.filter((p) => p.isActive).map(toProductListItem);
    const filtered = query.category
      ? items.filter((p) => p.categorySlug === query.category)
      : items;
    return { products: query.limit ? filtered.slice(0, query.limit) : filtered };
  }

  const [{ products }, { bundles }] = await Promise.all([
    api<{ products: BackendProductListItem[] }>(request, "/api/products"),
    api<{ bundles: BackendBundleListItem[] }>(request, "/api/bundles"),
  ]);

  const combined = [
    ...products.filter((p) => p.isActive).map(toProductListItem),
    ...bundles.filter((b) => b.isActive).map(toBundleListItem),
  ];
  return { products: query.limit ? combined.slice(0, query.limit) : combined };
}

export async function getStoreCatalog(request: Request): Promise<StoreCatalogPage> {
  const query = parseQuery(request, storeCatalogQuery);
  const [{ products }, { bundles }] = await Promise.all([
    api<{ products: BackendProductListItem[] }>(request, "/api/products"),
    api<{ bundles: BackendBundleListItem[] }>(request, "/api/bundles"),
  ]);

  const activeProducts = products.filter((p) => p.isActive).map(toProductListItem);
  const activeBundles = bundles.filter((b) => b.isActive).map(toBundleListItem);
  const needle = query.q?.toLowerCase();

  const matchesSearch = (item: ProductListItem) =>
    !needle || item.name.toLowerCase().includes(needle);

  const searchedProducts = activeProducts.filter(matchesSearch);
  const searchedBundles = activeBundles.filter(matchesSearch);

  let filtered: ProductListItem[];
  switch (query.category) {
    case "products":
      filtered = searchedProducts;
      break;
    case "bundles":
      filtered = searchedBundles;
      break;
    case "unique":
    case "legacy":
      filtered = searchedProducts.filter((item) => item.categorySlug === query.category);
      break;
    default:
      filtered = [...searchedProducts, ...searchedBundles];
      break;
  }

  const { items, total, page, pageCount } = paginate(
    filtered,
    query.page,
    STORE_PRODUCTS_PAGE_SIZE,
  );

  return {
    items,
    total,
    page,
    pageCount,
    counts: {
      all: searchedProducts.length + searchedBundles.length,
      products: searchedProducts.length,
      bundles: searchedBundles.length,
    },
  };
}
