import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { effectivePrice, toMoney, toNumber } from "../common/utils/money";
import { closeDatabase, db } from "../config/database";
import { addresses } from "../modules/addresses/addresses.model";
import { account, user } from "../modules/auth/auth.model";
import {
  bundleImages,
  bundleItems,
  bundles,
  productImages,
  products,
  productVariants,
  type Collection,
  type Size,
} from "../modules/catalog/catalog.model";
import { cities } from "../modules/cities/cities.model";
import { colors } from "../modules/colors/colors.model";
import { EGYPT_CITIES } from "./egypt-cities";
import {
  bundleOrderItems,
  orders,
  payments,
  productOrderItems,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "../modules/orders/orders.model";

interface RawProductJson {
  product_id: string;
  title: string;
  description: string;
  price: number;
  price_after_discount: number | null;
  collection: Collection;
  is_active: boolean;
}

interface RawProductVariantJson {
  variant_id: string;
  product_id: string;
  size: Size;
  color: string;
  stock: number;
  is_active: boolean;
}

interface RawProductImageJson {
  image_id: number;
  product_id: string;
  key: string;
  url: string;
  position: number;
}

interface RawBundleJson {
  title: string;
  description: string;
  price: number;
  priceAfterDiscount: number | null;
  collection: Collection;
  isActive: boolean;
  variantIds: string[];
}

interface RawBundleImageJson {
  image_id: number;
  bundle_id: string;
  key: string;
  url: string;
  position: number;
}

interface SeedBundleConfig {
  bundleId: string;
  fileName: string;
}

interface SeedAddressInput {
  address: string;
  name: string;
  phone: string;
  cityName: string;
}

interface SeedCustomer {
  name: string;
  email: string;
  password?: string;
  phone: string;
  isAnonymous: boolean;
  addresses: SeedAddressInput[];
}

interface SeedOrderProductItem {
  productTitle: string;
  size: Size;
  color: string;
  quantity: number;
}

interface SeedOrderBundleItem {
  bundleTitle: string;
  quantity: number;
}

interface SeedOrder {
  customerEmail: string;
  recipientName: string;
  phone: string;
  email: string | null;
  address: string;
  cityName: string;
  status: OrderStatus;
  method: PaymentMethod;
  paymentStatus: PaymentStatus;
  providerRef: string | null;
  daysAgo: number;
  productItems: SeedOrderProductItem[];
  bundleItems: SeedOrderBundleItem[];
}

const DATA_DIR = resolve(__dirname, "../../data");

function loadJsonFile<T>(fileName: string): T {
  const raw = readFileSync(resolve(DATA_DIR, fileName), "utf8");
  return JSON.parse(raw) as T;
}

const SEED_BUNDLE_CONFIGS: SeedBundleConfig[] = [
  {
    bundleId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c01",
    fileName: "bundle-one.json",
  },
  {
    bundleId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c02",
    fileName: "bundle-two.json",
  },
];

const SEED_CITIES = EGYPT_CITIES;

const PRIMARY_USER_EMAIL = (
  process.env.USER_EMAIL || "momen@test.com"
).toLowerCase();
const PRIMARY_USER_PASSWORD = process.env.USER_PASSWORD || "P@ssw0rd!123";

const SEED_CUSTOMERS: SeedCustomer[] = [
  {
    name: "Momen",
    email: PRIMARY_USER_EMAIL,
    password: PRIMARY_USER_PASSWORD,
    phone: "01012345678",
    isAnonymous: false,
    addresses: [
      {
        name: "Home - Nasr City",
        address: "42 Abbas El Akkad St, Nasr City",
        phone: "01012345678",
        cityName: "Cairo",
      },
      {
        name: "Gym Locker",
        address: "15 Lebanon Sq, Mohandessin",
        phone: "01012345678",
        cityName: "Giza",
      },
    ],
  },
  {
    name: "Sara Mahmoud",
    email: "sara@gym.com",
    phone: "01022223333",
    isAnonymous: false,
    addresses: [
      {
        name: "Smouha Apartment",
        address: "8 Victor Emmanuel Sq, Smouha",
        phone: "01022223333",
        cityName: "Alexandria",
      },
    ],
  },
  {
    name: "Omar Khaled",
    email: "omar@gym.com",
    phone: "01033334444",
    isAnonymous: false,
    addresses: [
      {
        name: "Home",
        address: "21 El Gomhoria St",
        phone: "01033334444",
        cityName: "Dakahlia",
      },
    ],
  },
  {
    name: "Guest",
    email: "guest-1@anonymous.local",
    phone: "01055551111",
    isAnonymous: true,
    addresses: [
      {
        name: "Maadi Dropoff",
        address: "19 Road 9, Maadi",
        phone: "01055551111",
        cityName: "Cairo",
      },
    ],
  },
  {
    name: "Guest",
    email: "guest-2@anonymous.local",
    phone: "01055552222",
    isAnonymous: true,
    addresses: [
      {
        name: "Sheikh Zayed Villa",
        address: "Villa 14, Beverly Hills",
        phone: "01055552222",
        cityName: "Giza",
      },
    ],
  },
];

const SEED_ORDERS: SeedOrder[] = [
  {
    customerEmail: PRIMARY_USER_EMAIL,
    recipientName: "Momen",
    phone: "01012345678",
    email: PRIMARY_USER_EMAIL,
    address: "42 Abbas El Akkad St, Nasr City",
    cityName: "Cairo",
    status: "delivered",
    method: "card",
    paymentStatus: "paid",
    providerRef: "PAYMOB-10001",
    daysAgo: 10,
    productItems: [
      {
        productTitle: "Figure-8 Straps",
        size: "medium",
        color: "black",
        quantity: 2,
      },
      {
        productTitle: "ELBOW WRAPS (PAIR)",
        size: "large",
        color: "red",
        quantity: 1,
      },
    ],
    bundleItems: [{ bundleTitle: "HER Power Bundle", quantity: 1 }],
  },
  {
    customerEmail: PRIMARY_USER_EMAIL,
    recipientName: "Momen",
    phone: "01012345678",
    email: PRIMARY_USER_EMAIL,
    address: "15 Lebanon Sq, Mohandessin",
    cityName: "Giza",
    status: "pending",
    method: "cash",
    paymentStatus: "pending",
    providerRef: null,
    daysAgo: 1,
    productItems: [
      {
        productTitle: "KNEE WRAPS (PAIR)",
        size: "medium",
        color: "black",
        quantity: 1,
      },
    ],
    bundleItems: [],
  },
  {
    customerEmail: "sara@gym.com",
    recipientName: "Sara Mahmoud",
    phone: "01022223333",
    email: "sara@gym.com",
    address: "8 Victor Emmanuel Sq, Smouha",
    cityName: "Alexandria",
    status: "delivered",
    method: "wallet",
    paymentStatus: "paid",
    providerRef: "WALLET-20001",
    daysAgo: 3,
    productItems: [
      {
        productTitle: "WRIST WRAPS (PAIR)",
        size: "medium",
        color: "black",
        quantity: 2,
      },
    ],
    bundleItems: [{ bundleTitle: "All Wraps Bundle", quantity: 1 }],
  },
  {
    customerEmail: "omar@gym.com",
    recipientName: "Omar Khaled",
    phone: "01033334444",
    email: "omar@gym.com",
    address: "21 El Gomhoria St",
    cityName: "Dakahlia",
    status: "pending",
    method: "card",
    paymentStatus: "paid",
    providerRef: "PAYMOB-10002",
    daysAgo: 2,
    productItems: [],
    bundleItems: [{ bundleTitle: "All Wraps Bundle", quantity: 1 }],
  },
  {
    customerEmail: "guest-1@anonymous.local",
    recipientName: "Guest",
    phone: "01055551111",
    email: null,
    address: "19 Road 9, Maadi",
    cityName: "Cairo",
    status: "pending",
    method: "cash",
    paymentStatus: "pending",
    providerRef: null,
    daysAgo: 1,
    productItems: [
      {
        productTitle: "Figure-8 Straps",
        size: "large",
        color: "red",
        quantity: 1,
      },
      {
        productTitle: "HAND CUFFS (2 PIECES)",
        size: "medium",
        color: "black",
        quantity: 1,
      },
    ],
    bundleItems: [],
  },
  {
    customerEmail: "guest-2@anonymous.local",
    recipientName: "Guest",
    phone: "01055552222",
    email: null,
    address: "Villa 14, Beverly Hills",
    cityName: "Giza",
    status: "canceled",
    method: "card",
    paymentStatus: "failed",
    providerRef: "PAYMOB-ERR-01",
    daysAgo: 5,
    productItems: [
      {
        productTitle: "ELBOW WRAPS (PAIR)",
        size: "medium",
        color: "black",
        quantity: 1,
      },
    ],
    bundleItems: [],
  },
  {
    customerEmail: "sara@gym.com",
    recipientName: "Sara Mahmoud",
    phone: "01022223333",
    email: "sara@gym.com",
    address: "8 Victor Emmanuel Sq, Smouha",
    cityName: "Alexandria",
    status: "returned",
    method: "card",
    paymentStatus: "refunded",
    providerRef: "PAYMOB-REF-01",
    daysAgo: 7,
    productItems: [
      {
        productTitle: "KNEE WRAPS (PAIR)",
        size: "large",
        color: "red",
        quantity: 1,
      },
    ],
    bundleItems: [],
  },
];

function centsToMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}

function variantKey(size: Size, color: string): string {
  return `${size}:${color}`;
}

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.SEED_CONFIRM !== "wipe-everything"
  ) {
    throw new Error(
      "Refusing to seed in production: it deletes all users, orders and products. Set SEED_CONFIRM=wipe-everything to do it anyway.",
    );
  }

  const { products: rawProducts } = loadJsonFile<{
    products: RawProductJson[];
  }>("products_202612111452.json");
  const { product_variants: rawVariants } = loadJsonFile<{
    product_variants: RawProductVariantJson[];
  }>("product_variants_202612111453.json");
  const { product_images: rawImages } = loadJsonFile<{
    product_images: RawProductImageJson[];
  }>("product_images_202612111453.json");
  const { bundle_images: rawBundleImages } = loadJsonFile<{
    bundle_images: RawBundleImageJson[];
  }>("bundle_images.json");

  const seedBundles = SEED_BUNDLE_CONFIGS.map((cfg) => ({
    bundleId: cfg.bundleId,
    ...loadJsonFile<RawBundleJson>(cfg.fileName),
  }));

  await db.execute(sql`TRUNCATE
    shop_schema."user",
    shop_schema.session,
    shop_schema.account,
    shop_schema.verification,
    shop_schema.addresses,
    shop_schema.orders,
    shop_schema.cities,
    shop_schema.colors,
    shop_schema.products,
    shop_schema.bundles
    RESTART IDENTITY CASCADE`);

  const adminHash = await hashPassword(
    process.env.ADMIN_BOOTSTRAP_PASSWORD || "(?<Password>P@ssw0rd)",
  );

  const [adminUser] = await db
    .insert(user)
    .values({
      id: randomUUID(),
      name: "Admin",
      email: (
        process.env.ADMIN_BOOTSTRAP_EMAIL || "mohamedsaid566@gmail.com"
      ).toLowerCase(),
      emailVerified: true,
      phone: "01025627711",
      role: "admin",
      isAnonymous: false,
    })
    .returning();

  await db.insert(account).values({
    id: randomUUID(),
    accountId: adminUser!.id,
    providerId: "credential",
    userId: adminUser!.id,
    password: adminHash,
  });

  const insertedCities = await db
    .insert(cities)
    .values(SEED_CITIES)
    .returning({
      cityId: cities.cityId,
      cityName: cities.cityName,
      shippingPrice: cities.shippingPrice,
    });

  const cityByName = new Map(
    insertedCities.map((city) => [city.cityName, city]),
  );

  const seedColorNames = [
    ...new Set([
      "standard",
      ...rawVariants
        .map((v) => v.color.trim().toLowerCase())
        .filter(Boolean),
    ]),
  ].sort();

  await db.insert(colors).values(seedColorNames.map((name) => ({ name })));

  const variantsByProductId = new Map<string, RawProductVariantJson[]>();
  for (const variant of rawVariants) {
    const list = variantsByProductId.get(variant.product_id);
    if (list) {
      list.push(variant);
    } else {
      variantsByProductId.set(variant.product_id, [variant]);
    }
  }

  const imagesByProductId = new Map<string, RawProductImageJson[]>();
  for (const img of rawImages) {
    const list = imagesByProductId.get(img.product_id);
    if (list) {
      list.push(img);
    } else {
      imagesByProductId.set(img.product_id, [img]);
    }
  }

  const productInfoByTitle = new Map<
    string,
    {
      productId: string;
      effectiveUnitCents: number;
      variants: Map<string, string>;
    }
  >();
  let totalVariants = 0;
  let totalProductImages = 0;

  for (const item of rawProducts) {
    const priceStr = toMoney(item.price);
    const discountStr =
      item.price_after_discount !== null && item.price_after_discount > 0
        ? toMoney(item.price_after_discount)
        : null;

    const [insertedProduct] = await db
      .insert(products)
      .values({
        productId: item.product_id,
        title: item.title,
        description: item.description,
        price: priceStr,
        priceAfterDiscount: discountStr,
        collection: item.collection,
        isActive: item.is_active,
      })
      .returning({ productId: products.productId });

    if (!insertedProduct) {
      throw new Error(`Failed to insert product: ${item.title}`);
    }

    const itemImages = (imagesByProductId.get(item.product_id) ?? []).sort(
      (a, b) => a.position - b.position || a.image_id - b.image_id,
    );
    if (itemImages.length > 0) {
      await db.insert(productImages).values(
        itemImages.map((img) => ({
          productId: insertedProduct.productId,
          key: img.key,
          url: img.url,
          position: img.position,
        })),
      );
      totalProductImages += itemImages.length;
    }

    const variantMap = new Map<string, string>();
    const itemVariants = variantsByProductId.get(item.product_id) ?? [];
    if (itemVariants.length > 0) {
      const insertedVariants = await db
        .insert(productVariants)
        .values(
          itemVariants.map((variant) => ({
            variantId: variant.variant_id,
            productId: insertedProduct.productId,
            size: variant.size,
            color: variant.color.toLowerCase(),
            stock: variant.stock,
            isActive: variant.is_active,
          })),
        )
        .returning({
          variantId: productVariants.variantId,
          size: productVariants.size,
          color: productVariants.color,
        });

      for (const variant of insertedVariants) {
        variantMap.set(
          variantKey(variant.size, variant.color),
          variant.variantId,
        );
      }
      totalVariants += insertedVariants.length;
    }

    productInfoByTitle.set(item.title, {
      productId: insertedProduct.productId,
      effectiveUnitCents: Math.round(
        effectivePrice(priceStr, discountStr) * 100,
      ),
      variants: variantMap,
    });
  }

  const productIdByVariantId = new Map<string, string>();
  for (const v of rawVariants) {
    productIdByVariantId.set(v.variant_id, v.product_id);
  }
  const imagesByBundleId = new Map<string, RawBundleImageJson[]>();
  for (const img of rawBundleImages) {
    const list = imagesByBundleId.get(img.bundle_id);
    if (list) {
      list.push(img);
    } else {
      imagesByBundleId.set(img.bundle_id, [img]);
    }
  }
  const bundleInfoByTitle = new Map<
    string,
    { bundleId: string; effectiveUnitCents: number }
  >();
  let totalBundleImages = 0;

  for (const bundle of seedBundles) {
    const priceStr = toMoney(bundle.price);
    const discountStr =
      bundle.priceAfterDiscount !== null
        ? toMoney(bundle.priceAfterDiscount)
        : null;

    const [insertedBundle] = await db
      .insert(bundles)
      .values({
        bundleId: bundle.bundleId,
        title: bundle.title,
        description: bundle.description,
        price: priceStr,
        priceAfterDiscount: discountStr,
        collection: bundle.collection,
        isActive: bundle.isActive,
      })
      .returning({ bundleId: bundles.bundleId });

    if (!insertedBundle) {
      throw new Error(`Failed to insert bundle: ${bundle.title}`);
    }

    const itemBundleImages = (
      imagesByBundleId.get(insertedBundle.bundleId) ?? []
    ).sort((a, b) => a.position - b.position || a.image_id - b.image_id);
    if (itemBundleImages.length > 0) {
      await db.insert(bundleImages).values(
        itemBundleImages.map((img) => ({
          bundleId: insertedBundle.bundleId,
          key: img.key,
          url: img.url,
          position: img.position,
        })),
      );
      totalBundleImages += itemBundleImages.length;
    }

    const uniqueVariantIds = [...new Set(bundle.variantIds)];
    const bundleItemValues: Array<{
      bundleId: string;
      productId: string;
      variantId: string;
    }> = [];
    for (const variantId of uniqueVariantIds) {
      const productId = productIdByVariantId.get(variantId);
      if (!productId) {
        throw new Error(
          `Missing seeded variantId ${variantId} for bundle: ${bundle.title}`,
        );
      }
      bundleItemValues.push({
        bundleId: insertedBundle.bundleId,
        productId,
        variantId,
      });
    }

    if (bundleItemValues.length > 0) {
      await db.insert(bundleItems).values(bundleItemValues);
    }

    bundleInfoByTitle.set(bundle.title, {
      bundleId: insertedBundle.bundleId,
      effectiveUnitCents: Math.round(
        effectivePrice(priceStr, discountStr) * 100,
      ),
    });
  }

  const defaultCustomerHash = await hashPassword("Password123!");
  const userIdByEmail = new Map<string, string>();
  let registeredCount = 0;
  let guestCount = 0;
  let totalAddresses = 0;

  for (const customer of SEED_CUSTOMERS) {
    const userId = randomUUID();
    await db.insert(user).values({
      id: userId,
      name: customer.name,
      email: customer.email.toLowerCase(),
      emailVerified: !customer.isAnonymous,
      phone: customer.phone,
      role: "user",
      isAnonymous: customer.isAnonymous,
    });

    if (!customer.isAnonymous) {
      const passwordHash = customer.password
        ? await hashPassword(customer.password)
        : defaultCustomerHash;
      await db.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
      registeredCount += 1;
    } else {
      guestCount += 1;
    }

    userIdByEmail.set(customer.email.toLowerCase(), userId);

    if (customer.addresses.length > 0) {
      await db.insert(addresses).values(
        customer.addresses.map((addr) => {
          const city = cityByName.get(addr.cityName);
          if (!city) {
            throw new Error(`Missing seeded city for address: ${addr.cityName}`);
          }
          return {
            address: addr.address,
            name: addr.name,
            phone: addr.phone,
            cityId: city.cityId,
            customerId: userId,
          };
        }),
      );
      totalAddresses += customer.addresses.length;
    }
  }

  const now = Date.now();
  for (const seedOrder of SEED_ORDERS) {
    const customerId = userIdByEmail.get(seedOrder.customerEmail.toLowerCase());
    if (!customerId) {
      throw new Error(
        `Missing seeded customer for order: ${seedOrder.customerEmail}`,
      );
    }

    const city = cityByName.get(seedOrder.cityName);
    if (!city) {
      throw new Error(`Missing seeded city for order: ${seedOrder.cityName}`);
    }

    let subtotalCents = 0;
    const productItemValues: Array<{
      productId: string;
      variantId: string;
      quantity: number;
      unitPrice: string;
    }> = [];

    for (const item of seedOrder.productItems) {
      const productInfo = productInfoByTitle.get(item.productTitle);
      if (!productInfo) {
        throw new Error(`Missing seeded product: ${item.productTitle}`);
      }
      const variantId = productInfo.variants.get(
        variantKey(item.size, item.color),
      );
      if (variantId === undefined) {
        throw new Error(
          `Missing seeded variant ${item.size}:${item.color} for ${item.productTitle}`,
        );
      }

      subtotalCents += productInfo.effectiveUnitCents * item.quantity;
      productItemValues.push({
        productId: productInfo.productId,
        variantId,
        quantity: item.quantity,
        unitPrice: centsToMoney(productInfo.effectiveUnitCents),
      });
    }

    const bundleItemValues: Array<{
      bundleId: string;
      quantity: number;
      unitPrice: string;
    }> = [];

    for (const item of seedOrder.bundleItems) {
      const bundleInfo = bundleInfoByTitle.get(item.bundleTitle);
      if (!bundleInfo) {
        throw new Error(`Missing seeded bundle: ${item.bundleTitle}`);
      }

      subtotalCents += bundleInfo.effectiveUnitCents * item.quantity;
      bundleItemValues.push({
        bundleId: bundleInfo.bundleId,
        quantity: item.quantity,
        unitPrice: centsToMoney(bundleInfo.effectiveUnitCents),
      });
    }

    const shippingCents = Math.round(toNumber(city.shippingPrice) * 100);
    const totalCents = subtotalCents + shippingCents;
    const orderDate = new Date(now - seedOrder.daysAgo * 24 * 60 * 60 * 1000);

    const [createdOrder] = await db
      .insert(orders)
      .values({
        userId: customerId,
        recipientName: seedOrder.recipientName,
        phone: seedOrder.phone,
        email: seedOrder.email,
        address: seedOrder.address,
        cityName: city.cityName,
        subtotal: centsToMoney(subtotalCents),
        shippingPrice: centsToMoney(shippingCents),
        status: seedOrder.status,
        method: seedOrder.method,
        orderDate,
      })
      .returning({ orderId: orders.orderId });

    if (!createdOrder) {
      throw new Error("Failed to insert seeded order");
    }

    if (productItemValues.length > 0) {
      await db.insert(productOrderItems).values(
        productItemValues.map((item) => ({
          orderId: createdOrder.orderId,
          ...item,
        })),
      );
    }

    if (bundleItemValues.length > 0) {
      await db.insert(bundleOrderItems).values(
        bundleItemValues.map((item) => ({
          orderId: createdOrder.orderId,
          ...item,
        })),
      );
    }

    if (totalCents > 0) {
      await db.insert(payments).values({
        orderId: createdOrder.orderId,
        amount: centsToMoney(totalCents),
        method: seedOrder.method,
        status: seedOrder.paymentStatus,
        providerRef: seedOrder.providerRef,
        paymentDate: orderDate,
      });
    }
  }

  console.log(
    `Seed complete: 1 admin, ${registeredCount} users, ${guestCount} guests, ${totalAddresses} addresses, ${SEED_CITIES.length} cities, ${rawProducts.length} products (${totalVariants} variants, ${totalProductImages} images), ${seedBundles.length} bundles (${totalBundleImages} images), ${SEED_ORDERS.length} orders.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
