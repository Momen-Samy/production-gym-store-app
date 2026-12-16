import { asc, eq, inArray, sql, and } from "drizzle-orm";
import type { UploadedImage } from "../../common/services/r2-storage.service";
import { toMoney, toNumber } from "../../common/utils/money";
import { db, withTransaction, type DbExecutor } from "../../config/database";
import { bundleReviews, productReviews } from "../reviews/reviews.model";
import { productOrderItems } from "../orders/orders.model";
import type {
  BundleCreateDto,
  BundleDetailsRow,
  BundleItemDetails,
  BundleListItem,
  BundleUpdateDto,
  CatalogImage,
  ProductCreateDto,
  ProductDeleteMode,
  ProductDetailsRow,
  ProductListItem,
  ProductUpdateDto,
} from "./catalog.dto";
import {
  bundleImages,
  bundleItems,
  bundles,
  productImages,
  products,
  productVariants,
  type NewBundle,
  type NewProduct,
} from "./catalog.model";

export interface DeleteProductRepoResult {
  product: ProductDetailsRow;
  mode: ProductDeleteMode;
  imageKeysToDelete: string[];
}

export interface CatalogRepository {
  getAllProducts(): Promise<ProductListItem[]>;
  getProductById(productId: string): Promise<ProductDetailsRow | null>;
  getProductsByIds(productIds: string[]): Promise<{ productId: string }[]>;
  getVariantsByIds(
    variantIds: string[],
  ): Promise<{ variantId: string; productId: string }[]>;
  createProduct(data: ProductCreateDto): Promise<ProductDetailsRow>;
  updateProduct(
    productId: string,
    data: ProductUpdateDto,
  ): Promise<ProductDetailsRow | null>;
  deleteProduct(productId: string): Promise<DeleteProductRepoResult | null>;
  addProductImages(
    productId: string,
    images: UploadedImage[],
  ): Promise<boolean>;
  getAllBundles(): Promise<BundleListItem[]>;
  getBundleById(
    bundleId: string,
    options?: { includeProductImages?: boolean },
  ): Promise<BundleDetailsRow | null>;
  createBundle(data: BundleCreateDto): Promise<BundleDetailsRow>;
  updateBundle(
    bundleId: string,
    data: BundleUpdateDto,
  ): Promise<BundleDetailsRow | null>;
  addBundleImages(bundleId: string, images: UploadedImage[]): Promise<boolean>;
}

function computeSavedMoney(
  price: string,
  priceAfterDiscount: string | null,
): string | null {
  if (priceAfterDiscount === null) {
    return null;
  }
  return toMoney(toNumber(price) - toNumber(priceAfterDiscount));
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

export class PostgresCatalogRepository implements CatalogRepository {
  private async fetchProductDetails(
    executor: DbExecutor,
    productId: string,
  ): Promise<ProductDetailsRow | null> {
    const productRows = await executor
      .select({
        productId: products.productId,
        title: products.title,
        description: products.description,
        price: products.price,
        priceAfterDiscount: products.priceAfterDiscount,
        collection: products.collection,
        isActive: products.isActive,
      })
      .from(products)
      .where(eq(products.productId, productId))
      .limit(1);

    const product = productRows[0];
    if (!product) {
      return null;
    }

    const imageRows = await executor
      .select({
        imageId: productImages.imageId,
        key: productImages.key,
        url: productImages.url,
        position: productImages.position,
      })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.position), asc(productImages.imageId));

    const variantRows = await executor
      .select({
        variantId: productVariants.variantId,
        size: productVariants.size,
        color: productVariants.color,
        stock: productVariants.stock,
        isActive: productVariants.isActive,
      })
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .orderBy(asc(productVariants.variantId));

    const ratingRows = await executor
      .select({
        rating: sql<number>`coalesce(round(avg(${productReviews.rating})::numeric, 2), 0)::float`,
      })
      .from(productReviews)
      .where(
        and(
          eq(productReviews.productId, productId),
          eq(productReviews.status, "approved"),
        ),
      );

    return {
      productId: product.productId,
      title: product.title,
      description: product.description,
      price: toNumber(product.price),
      priceAfterDiscount:
        product.priceAfterDiscount !== null
          ? toNumber(product.priceAfterDiscount)
          : null,
      collection: product.collection,
      isActive: product.isActive,
      variants: variantRows,
      images: imageRows,
      rating: ratingRows[0]?.rating ?? 0,
    };
  }

  private async fetchBundleDetails(
    executor: DbExecutor,
    bundleId: string,
    includeProductImages = false,
  ): Promise<BundleDetailsRow | null> {
    const bundleRows = await executor
      .select({
        bundleId: bundles.bundleId,
        title: bundles.title,
        description: bundles.description,
        price: bundles.price,
        priceAfterDiscount: bundles.priceAfterDiscount,
        collection: bundles.collection,
        isActive: bundles.isActive,
      })
      .from(bundles)
      .where(eq(bundles.bundleId, bundleId))
      .limit(1);

    const bundle = bundleRows[0];
    if (!bundle) {
      return null;
    }

    const imageRows = await executor
      .select({
        imageId: bundleImages.imageId,
        key: bundleImages.key,
        url: bundleImages.url,
        position: bundleImages.position,
      })
      .from(bundleImages)
      .where(eq(bundleImages.bundleId, bundleId))
      .orderBy(asc(bundleImages.position), asc(bundleImages.imageId));

    const bundleImage = imageRows[0] ?? null;

    const itemRows = await executor
      .select({
        bundleItemId: bundleItems.bundleItemId,
        productId: products.productId,
        productTitle: products.title,
        productIsActive: products.isActive,
        variantId: productVariants.variantId,
        size: productVariants.size,
        color: productVariants.color,
        stock: productVariants.stock,
        variantIsActive: productVariants.isActive,
      })
      .from(bundleItems)
      .innerJoin(products, eq(bundleItems.productId, products.productId))
      .innerJoin(
        productVariants,
        eq(bundleItems.variantId, productVariants.variantId),
      )
      .where(eq(bundleItems.bundleId, bundleId))
      .orderBy(asc(bundleItems.bundleItemId));

    const distinctProductIds: string[] = [];
    const seenProductIds = new Set<string>();
    for (const row of itemRows) {
      if (!seenProductIds.has(row.productId)) {
        seenProductIds.add(row.productId);
        distinctProductIds.push(row.productId);
      }
    }

    const firstProductImageByProductId = new Map<string, CatalogImage>();
    if (distinctProductIds.length > 0) {
      const productImageRows = await executor
        .select({
          productId: productImages.productId,
          imageId: productImages.imageId,
          key: productImages.key,
          url: productImages.url,
          position: productImages.position,
        })
        .from(productImages)
        .where(inArray(productImages.productId, distinctProductIds))
        .orderBy(asc(productImages.position), asc(productImages.imageId));

      for (const row of productImageRows) {
        if (!firstProductImageByProductId.has(row.productId)) {
          firstProductImageByProductId.set(row.productId, {
            imageId: row.imageId,
            key: row.key,
            url: row.url,
            position: row.position,
          });
        }
      }
    }

    const items: BundleItemDetails[] = itemRows.map((row) => ({
      bundleItemId: row.bundleItemId,
      productId: row.productId,
      productTitle: row.productTitle,
      productImageUrl:
        firstProductImageByProductId.get(row.productId)?.url ?? null,
      variantId: row.variantId,
      size: row.size,
      color: row.color,
      stock: row.stock,
      isActive: row.productIsActive && row.variantIsActive,
    }));

    const combinedImages: CatalogImage[] = [...imageRows];

    if (includeProductImages) {
      const seenKeys = new Set(combinedImages.map((img) => img.key));
      let nextPosition =
        imageRows.reduce((max, img) => Math.max(max, img.position), 0) + 1;

      for (const productId of distinctProductIds) {
        const mainImg = firstProductImageByProductId.get(productId);
        if (mainImg && !seenKeys.has(mainImg.key)) {
          seenKeys.add(mainImg.key);
          combinedImages.push({
            imageId: mainImg.imageId,
            key: mainImg.key,
            url: mainImg.url,
            position: nextPosition,
          });
          nextPosition += 1;
        }
      }
    }

    const ratingRows = await executor
      .select({
        rating: sql<number>`coalesce(round(avg(${bundleReviews.rating})::numeric, 2), 0)::float`,
      })
      .from(bundleReviews)
      .where(
        and(
          eq(bundleReviews.bundleId, bundleId),
          eq(bundleReviews.status, "approved"),
        ),
      );

    return {
      bundleId: bundle.bundleId,
      title: bundle.title,
      description: bundle.description,
      price: toNumber(bundle.price),
      priceAfterDiscount:
        bundle.priceAfterDiscount !== null
          ? toNumber(bundle.priceAfterDiscount)
          : null,
      collection: bundle.collection,
      isActive: bundle.isActive,
      bundleImage,
      images: combinedImages,
      items,
      rating: ratingRows[0]?.rating ?? 0,
    };
  }

  async getAllProducts(): Promise<ProductListItem[]> {
    const [productRows, imageRows, ratingRows, stockRows] = await Promise.all([
      db
        .select({
          productId: products.productId,
          title: products.title,
          price: products.price,
          priceAfterDiscount: products.priceAfterDiscount,
          collection: products.collection,
          isActive: products.isActive,
        })
        .from(products)
        .orderBy(asc(products.productId)),
      db
        .select({
          productId: productImages.productId,
          url: productImages.url,
        })
        .from(productImages)
        .orderBy(asc(productImages.position), asc(productImages.imageId)),
      db
        .select({
          productId: productReviews.productId,
          rating: sql<number>`coalesce(round(avg(${productReviews.rating})::numeric, 2), 0)::float`,
        })
        .from(productReviews)
        .where(eq(productReviews.status, "approved"))
        .groupBy(productReviews.productId),
      db
        .select({
          productId: productVariants.productId,
          stock: sql<number>`coalesce(sum(${productVariants.stock}) filter (where ${productVariants.isActive}), 0)::int`,
        })
        .from(productVariants)
        .groupBy(productVariants.productId),
    ]);
    const stockMap = new Map(stockRows.map((row) => [row.productId, row.stock]));

    const imageMap = buildFirstImageMap(imageRows, (row) => row.productId);
    const ratingMap = new Map<string, number>(
      ratingRows.map((row) => [row.productId, row.rating]),
    );

    return productRows.map((product) => ({
      productId: product.productId,
      title: product.title,
      price: product.price,
      priceAfterDiscount: product.priceAfterDiscount,
      savedMoney: computeSavedMoney(product.price, product.priceAfterDiscount),
      collection: product.collection,
      isActive: product.isActive,
      imageUrl: imageMap.get(product.productId) ?? null,
      rating: ratingMap.get(product.productId) ?? 0,
      stock: stockMap.get(product.productId) ?? 0,
    }));
  }

  async getProductById(productId: string): Promise<ProductDetailsRow | null> {
    return this.fetchProductDetails(db, productId);
  }

  async getProductsByIds(
    productIds: string[],
  ): Promise<{ productId: string }[]> {
    if (productIds.length === 0) {
      return [];
    }
    return db
      .select({ productId: products.productId })
      .from(products)
      .where(inArray(products.productId, productIds));
  }

  async getVariantsByIds(
    variantIds: string[],
  ): Promise<{ variantId: string; productId: string }[]> {
    if (variantIds.length === 0) {
      return [];
    }
    return db
      .select({
        variantId: productVariants.variantId,
        productId: productVariants.productId,
      })
      .from(productVariants)
      .where(inArray(productVariants.variantId, variantIds));
  }

  async createProduct(data: ProductCreateDto): Promise<ProductDetailsRow> {
    return withTransaction(async (tx) => {
      const [created] = await tx
        .insert(products)
        .values({
          title: data.title,
          description: data.description,
          price: toMoney(data.price),
          priceAfterDiscount:
            data.priceAfterDiscount !== null
              ? toMoney(data.priceAfterDiscount)
              : null,
          collection: data.collection,
          isActive: data.isActive,
        })
        .returning({ productId: products.productId });

      if (!created) {
        throw new Error("Failed to create product");
      }

      if (data.variants.length > 0) {
        await tx.insert(productVariants).values(
          data.variants.map((v) => ({
            productId: created.productId,
            size: v.size,
            color: v.color,
            stock: v.stock,
            isActive: v.isActive,
          })),
        );
      }

      const details = await this.fetchProductDetails(tx, created.productId);
      if (!details) {
        throw new Error("Failed to fetch created product");
      }
      return details;
    });
  }

  async updateProduct(
    productId: string,
    data: ProductUpdateDto,
  ): Promise<ProductDetailsRow | null> {
    return withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ productId: products.productId })
        .from(products)
        .where(eq(products.productId, productId))
        .limit(1);

      if (!existing) {
        return null;
      }

      const updates: Partial<NewProduct> = {};
      if (data.title !== undefined) {
        updates.title = data.title;
      }
      if (data.description !== undefined) {
        updates.description = data.description;
      }
      if (data.price !== undefined) {
        updates.price = toMoney(data.price);
      }
      if (data.priceAfterDiscount !== undefined) {
        updates.priceAfterDiscount =
          data.priceAfterDiscount !== null
            ? toMoney(data.priceAfterDiscount)
            : null;
      }
      if (data.collection !== undefined) {
        updates.collection = data.collection;
      }
      if (data.isActive !== undefined) {
        updates.isActive = data.isActive;
      }

      if (Object.keys(updates).length > 0) {
        await tx
          .update(products)
          .set(updates)
          .where(eq(products.productId, productId));
      }

      if (data.variants !== undefined) {
        const existingVariants = await tx
          .select({
            variantId: productVariants.variantId,
            size: productVariants.size,
            color: productVariants.color,
          })
          .from(productVariants)
          .where(eq(productVariants.productId, productId));

        const existingByKey = new Map<string, string>();
        for (const row of existingVariants) {
          existingByKey.set(`${row.size}::${row.color}`, row.variantId);
        }

        const incomingKeys = new Set<string>();
        const toInsert: {
          productId: string;
          size: (typeof data.variants)[number]["size"];
          color: string;
          stock: number;
          isActive: boolean;
        }[] = [];

        for (const v of data.variants) {
          const key = `${v.size}::${v.color}`;
          incomingKeys.add(key);
          const existingVariantId = existingByKey.get(key);
          if (existingVariantId !== undefined) {
            await tx
              .update(productVariants)
              .set({ stock: v.stock, isActive: v.isActive })
              .where(eq(productVariants.variantId, existingVariantId));
          } else {
            toInsert.push({
              productId,
              size: v.size,
              color: v.color,
              stock: v.stock,
              isActive: v.isActive,
            });
          }
        }

        if (toInsert.length > 0) {
          await tx.insert(productVariants).values(toInsert);
        }

        // Soft-deactivate omitted variants to preserve variantIds for existing references
        const toDeactivateIds: string[] = [];
        for (const [key, variantId] of existingByKey) {
          if (!incomingKeys.has(key)) {
            toDeactivateIds.push(variantId);
          }
        }
        if (toDeactivateIds.length > 0) {
          await tx
            .update(productVariants)
            .set({ isActive: false })
            .where(inArray(productVariants.variantId, toDeactivateIds));
        }
      }
      if (data.removeImageIds && data.removeImageIds.length > 0) {
        await tx
          .delete(productImages)
          .where(
            and(
              eq(productImages.productId, productId),
              inArray(productImages.imageId, data.removeImageIds),
            ),
          );
      }

      if (data.imagePositions && data.imagePositions.length > 0) {
        for (const item of data.imagePositions) {
          await tx
            .update(productImages)
            .set({ position: item.position })
            .where(
              and(
                eq(productImages.productId, productId),
                eq(productImages.imageId, item.imageId),
              ),
            );
        }
      }

      return this.fetchProductDetails(tx, productId);
    });
  }

  async deleteProduct(
    productId: string,
  ): Promise<DeleteProductRepoResult | null> {
    return withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ productId: products.productId })
        .from(products)
        .where(eq(products.productId, productId))
        .for("update")
        .limit(1);

      if (!existing) {
        return null;
      }

      const [orderItemRef] = await tx
        .select({ orderItemId: productOrderItems.orderItemId })
        .from(productOrderItems)
        .where(eq(productOrderItems.productId, productId))
        .limit(1);

      const [bundleItemRef] = await tx
        .select({ bundleItemId: bundleItems.bundleItemId })
        .from(bundleItems)
        .where(eq(bundleItems.productId, productId))
        .limit(1);

      if (orderItemRef || bundleItemRef) {
        await tx
          .update(products)
          .set({ isActive: false })
          .where(eq(products.productId, productId));

        const product = await this.fetchProductDetails(tx, productId);
        if (!product) {
          return null;
        }
        return {
          product,
          mode: "soft",
          imageKeysToDelete: [],
        };
      }

      const product = await this.fetchProductDetails(tx, productId);
      if (!product) {
        return null;
      }

      await tx.delete(products).where(eq(products.productId, productId));

      return {
        product,
        mode: "hard",
        imageKeysToDelete: product.images.map((img) => img.key),
      };
    });
  }

  async addProductImages(
    productId: string,
    images: UploadedImage[],
  ): Promise<boolean> {
    if (images.length === 0) {
      return true;
    }

    return withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ productId: products.productId })
        .from(products)
        .where(eq(products.productId, productId))
        .for("update")
        .limit(1);

      if (!existing) {
        return false;
      }

      const [posRow] = await tx
        .select({
          maxPosition: sql<number>`coalesce(max(${productImages.position}), 0)::int`,
        })
        .from(productImages)
        .where(eq(productImages.productId, productId));

      const startPosition = (posRow?.maxPosition ?? 0) + 1;

      await tx.insert(productImages).values(
        images.map((img, index) => ({
          productId,
          key: img.key,
          url: img.url,
          position: startPosition + index,
        })),
      );

      return true;
    });
  }

  async getAllBundles(): Promise<BundleListItem[]> {
    const [bundleRows, imageRows, ratingRows, partStockRows] = await Promise.all([
      db
        .select({
          bundleId: bundles.bundleId,
          title: bundles.title,
          price: bundles.price,
          priceAfterDiscount: bundles.priceAfterDiscount,
          collection: bundles.collection,
          isActive: bundles.isActive,
        })
        .from(bundles)
        .orderBy(asc(bundles.bundleId)),
      db
        .select({
          bundleId: bundleImages.bundleId,
          url: bundleImages.url,
        })
        .from(bundleImages)
        .orderBy(asc(bundleImages.position), asc(bundleImages.imageId)),
      db
        .select({
          bundleId: bundleReviews.bundleId,
          rating: sql<number>`coalesce(round(avg(${bundleReviews.rating})::numeric, 2), 0)::float`,
        })
        .from(bundleReviews)
        .where(eq(bundleReviews.status, "approved"))
        .groupBy(bundleReviews.bundleId),
      db
        .select({
          bundleId: bundleItems.bundleId,
          stock: sql<number>`coalesce(sum(${productVariants.stock}) filter (where ${productVariants.isActive} and ${products.isActive}), 0)::int`,
        })
        .from(bundleItems)
        .innerJoin(productVariants, eq(productVariants.variantId, bundleItems.variantId))
        .innerJoin(products, eq(products.productId, bundleItems.productId))
        .groupBy(bundleItems.bundleId, bundleItems.productId),
    ]);
    const bundleStockMap = new Map<string, number>();
    for (const row of partStockRows) {
      const current = bundleStockMap.get(row.bundleId);
      bundleStockMap.set(row.bundleId, current === undefined ? row.stock : Math.min(current, row.stock));
    }

    const imageMap = buildFirstImageMap(imageRows, (row) => row.bundleId);
    const bundlesMissingOwnImage = bundleRows
      .filter((b) => !imageMap.has(b.bundleId))
      .map((b) => b.bundleId);

    if (bundlesMissingOwnImage.length > 0) {
      const linkedProductRows = await db
        .select({
          bundleId: bundleItems.bundleId,
          productId: bundleItems.productId,
        })
        .from(bundleItems)
        .where(inArray(bundleItems.bundleId, bundlesMissingOwnImage))
        .orderBy(asc(bundleItems.bundleItemId));

      const linkedProductIds = [
        ...new Set(linkedProductRows.map((r) => r.productId)),
      ];
      if (linkedProductIds.length > 0) {
        const linkedProductImageRows = await db
          .select({
            productId: productImages.productId,
            url: productImages.url,
          })
          .from(productImages)
          .where(inArray(productImages.productId, linkedProductIds))
          .orderBy(asc(productImages.position), asc(productImages.imageId));
        const productImageMap = buildFirstImageMap(
          linkedProductImageRows,
          (row) => row.productId,
        );
        for (const row of linkedProductRows) {
          if (!imageMap.has(row.bundleId)) {
            const url = productImageMap.get(row.productId);
            if (url) {
              imageMap.set(row.bundleId, url);
            }
          }
        }
      }
    }

    const ratingMap = new Map<string, number>(
      ratingRows.map((row) => [row.bundleId, row.rating]),
    );

    return bundleRows.map((bundle) => ({
      bundleId: bundle.bundleId,
      title: bundle.title,
      price: bundle.price,
      priceAfterDiscount: bundle.priceAfterDiscount,
      savedMoney: computeSavedMoney(bundle.price, bundle.priceAfterDiscount),
      collection: bundle.collection,
      isActive: bundle.isActive,
      imageUrl: imageMap.get(bundle.bundleId) ?? null,
      rating: ratingMap.get(bundle.bundleId) ?? 0,
      stock: bundleStockMap.get(bundle.bundleId) ?? 0,
    }));
  }

  async getBundleById(
    bundleId: string,
    options?: { includeProductImages?: boolean },
  ): Promise<BundleDetailsRow | null> {
    return this.fetchBundleDetails(
      db,
      bundleId,
      options?.includeProductImages ?? false,
    );
  }

  async createBundle(data: BundleCreateDto): Promise<BundleDetailsRow> {
    return withTransaction(async (tx) => {
      const [created] = await tx
        .insert(bundles)
        .values({
          title: data.title,
          description: data.description,
          price: toMoney(data.price),
          priceAfterDiscount:
            data.priceAfterDiscount !== null
              ? toMoney(data.priceAfterDiscount)
              : null,
          collection: data.collection,
          isActive: data.isActive,
        })
        .returning({ bundleId: bundles.bundleId });

      if (!created) {
        throw new Error("Failed to create bundle");
      }

      const uniqueVariantIds = [...new Set(data.variantIds)];
      if (uniqueVariantIds.length > 0) {
        const variantRows = await tx
          .select({
            variantId: productVariants.variantId,
            productId: productVariants.productId,
          })
          .from(productVariants)
          .where(inArray(productVariants.variantId, uniqueVariantIds));
        const productByVariantId = new Map(
          variantRows.map((v) => [v.variantId, v.productId]),
        );
        const itemsToInsert = uniqueVariantIds.map((variantId) => {
          const productId = productByVariantId.get(variantId);
          if (!productId) {
            throw new Error(`Variant ${variantId} not found`);
          }
          return {
            bundleId: created.bundleId,
            productId,
            variantId,
          };
        });
        await tx.insert(bundleItems).values(itemsToInsert);
      }

      const details = await this.fetchBundleDetails(tx, created.bundleId);
      if (!details) {
        throw new Error("Failed to fetch created bundle");
      }
      return details;
    });
  }

  async updateBundle(
    bundleId: string,
    data: BundleUpdateDto,
  ): Promise<BundleDetailsRow | null> {
    return withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ bundleId: bundles.bundleId })
        .from(bundles)
        .where(eq(bundles.bundleId, bundleId))
        .limit(1);

      if (!existing) {
        return null;
      }

      const updates: Partial<NewBundle> = {};
      if (data.title !== undefined) {
        updates.title = data.title;
      }
      if (data.description !== undefined) {
        updates.description = data.description;
      }
      if (data.price !== undefined) {
        updates.price = toMoney(data.price);
      }
      if (data.priceAfterDiscount !== undefined) {
        updates.priceAfterDiscount =
          data.priceAfterDiscount !== null
            ? toMoney(data.priceAfterDiscount)
            : null;
      }
      if (data.collection !== undefined) {
        updates.collection = data.collection;
      }
      if (data.isActive !== undefined) {
        updates.isActive = data.isActive;
      }

      if (Object.keys(updates).length > 0) {
        await tx
          .update(bundles)
          .set(updates)
          .where(eq(bundles.bundleId, bundleId));
      }

      if (data.removeImageIds && data.removeImageIds.length > 0) {
        await tx
          .delete(bundleImages)
          .where(
            and(
              eq(bundleImages.bundleId, bundleId),
              inArray(bundleImages.imageId, data.removeImageIds),
            ),
          );
      }

      if (data.imagePositions && data.imagePositions.length > 0) {
        for (const item of data.imagePositions) {
          await tx
            .update(bundleImages)
            .set({ position: item.position })
            .where(
              and(
                eq(bundleImages.bundleId, bundleId),
                eq(bundleImages.imageId, item.imageId),
              ),
            );
        }
      }

      if (data.variantIds !== undefined) {
        await tx.delete(bundleItems).where(eq(bundleItems.bundleId, bundleId));

        const uniqueVariantIds = [...new Set(data.variantIds)];
        if (uniqueVariantIds.length > 0) {
          const variantRows = await tx
            .select({
              variantId: productVariants.variantId,
              productId: productVariants.productId,
            })
            .from(productVariants)
            .where(inArray(productVariants.variantId, uniqueVariantIds));
          const productByVariantId = new Map(
            variantRows.map((v) => [v.variantId, v.productId]),
          );
          const itemsToInsert = uniqueVariantIds.map((variantId) => {
            const productId = productByVariantId.get(variantId);
            if (!productId) {
              throw new Error(`Variant ${variantId} not found`);
            }
            return {
              bundleId,
              productId,
              variantId,
            };
          });
          await tx.insert(bundleItems).values(itemsToInsert);
        }
      }

      return this.fetchBundleDetails(tx, bundleId);
    });
  }

  async addBundleImages(
    bundleId: string,
    images: UploadedImage[],
  ): Promise<boolean> {
    if (images.length === 0) {
      return true;
    }

    return withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ bundleId: bundles.bundleId })
        .from(bundles)
        .where(eq(bundles.bundleId, bundleId))
        .for("update")
        .limit(1);

      if (!existing) {
        return false;
      }

      const [posRow] = await tx
        .select({
          maxPosition: sql<number>`coalesce(max(${bundleImages.position}), 0)::int`,
        })
        .from(bundleImages)
        .where(eq(bundleImages.bundleId, bundleId));

      const startPosition = (posRow?.maxPosition ?? 0) + 1;

      await tx.insert(bundleImages).values(
        images.map((img, index) => ({
          bundleId,
          key: img.key,
          url: img.url,
          position: startPosition + index,
        })),
      );

      return true;
    });
  }
}

export const catalogRepository = new PostgresCatalogRepository();
