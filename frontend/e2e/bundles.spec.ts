import { expect, type Locator, type Page, test } from "@playwright/test";
import { query, variantStock } from "./support/db";
import { adminPage, newCustomer, WRIST_WRAPS, watchErrors } from "./support/flows";

const KNEE_WRAPS = "KNEE WRAPS (PAIR)";

async function variantId(title: string, size: string): Promise<string> {
  const [row] = await query<{ variant_id: string }>(
    `SELECT v.variant_id FROM shop_schema.product_variants v
     JOIN shop_schema.products p USING (product_id)
     WHERE p.title = $1 AND v.size = $2 AND v.is_active`,
    [title, size],
  );
  if (!row) throw new Error(`No variant ${title} / ${size}`);
  return row.variant_id;
}

async function pick(page: Page, product: string, size: string): Promise<void> {
  await page
    .getByRole("group", { name: product })
    .getByRole("group", { name: "Size:" })
    .getByRole("button", { name: size, exact: true })
    .click();
}

async function expectPicks(scope: Locator, [wrist, knee]: [string, string]): Promise<void> {
  await expect(scope).toContainText(`${WRIST_WRAPS.title}: ${wrist}`);
  await expect(scope).toContainText(`${KNEE_WRAPS}: ${knee}`);
}

async function orderPicks(orderId: string): Promise<string[]> {
  const rows = await query<{ pick: string }>(
    `SELECT p.title || ':' || v.size AS pick
     FROM shop_schema.bundle_order_item_variants biv
     JOIN shop_schema.bundle_order_items boi ON boi.order_item_id = biv.order_item_id
     JOIN shop_schema.product_variants v ON v.variant_id = biv.variant_id
     JOIN shop_schema.products p ON p.product_id = v.product_id
     WHERE boi.order_id = $1`,
    [orderId],
  );
  return rows.map((row) => row.pick).sort();
}

test("admin builds a bundle, the customer orders and edits picks, and delivery takes only the picks", async ({
  page,
  browser,
}) => {
  const bundleName = `Picks Bundle ${Date.now()}`;
  const ids = {
    wristMedium: await variantId(WRIST_WRAPS.title, "medium"),
    wristLarge: await variantId(WRIST_WRAPS.title, "large"),
    kneeMedium: await variantId(KNEE_WRAPS, "medium"),
    kneeLarge: await variantId(KNEE_WRAPS, "large"),
  };
  const stockBefore = {
    wristMedium: await variantStock(WRIST_WRAPS.title, "medium"),
    wristLarge: await variantStock(WRIST_WRAPS.title, "large"),
    kneeMedium: await variantStock(KNEE_WRAPS, "medium"),
    kneeLarge: await variantStock(KNEE_WRAPS, "large"),
  };

  const admin = await adminPage(browser);
  const adminErrors = watchErrors(admin);
  await admin.goto("/admin/bundles/new");
  await admin.getByLabel("Name", { exact: true }).fill(bundleName);
  await admin.getByLabel("Collection").selectOption("unique");
  await admin.getByLabel("Price (EGP)", { exact: true }).fill("900");
  for (const id of [ids.wristMedium, ids.wristLarge, ids.kneeMedium]) {
    await admin.locator(`label[for="variant-${id}"]`).click();
  }
  await admin.getByRole("button", { name: "Save", exact: true }).click();
  await expect(admin).toHaveURL(/\/admin\/bundles$/);

  const [bundle] = await query<{ bundle_id: string }>(
    "SELECT bundle_id FROM shop_schema.bundles WHERE title = $1",
    [bundleName],
  );
  if (!bundle) throw new Error("The bundle was not created");

  try {
    await admin.goto(`/admin/bundles/${bundle.bundle_id}`);
    for (const id of [ids.wristMedium, ids.wristLarge, ids.kneeMedium]) {
      await expect(admin.locator(`#variant-${id}`)).toBeChecked();
    }
    await expect(admin.locator(`#variant-${ids.kneeLarge}`)).not.toBeChecked();
    await admin.locator(`label[for="variant-${ids.kneeLarge}"]`).click();
    await admin.getByRole("button", { name: "Save", exact: true }).click();
    await expect(admin).toHaveURL(/\/admin\/bundles$/);
    const offered = await query<{ variant_id: string }>(
      "SELECT variant_id FROM shop_schema.bundle_items WHERE bundle_id = $1",
      [bundle.bundle_id],
    );
    expect(offered.map((row) => row.variant_id).sort()).toEqual(Object.values(ids).sort());

    const errors = watchErrors(page);
    const customer = newCustomer("bundle");
    await page.goto("/register");
    await page.getByLabel("Full Name").fill(customer.name);
    await page.getByLabel("Mobile Number").fill(customer.phone);
    await page.getByLabel("Email Address").fill(customer.email);
    await page.getByLabel("Password", { exact: true }).fill(customer.password);
    await page.getByLabel("Confirm Password").fill(customer.password);
    await page.locator("form").getByRole("button", { name: "Create Account" }).click();
    await expect(page).not.toHaveURL(/\/register/);

    await page.goto(`/products/bundle-${bundle.bundle_id}`);
    await page.waitForLoadState("networkidle");
    await pick(page, WRIST_WRAPS.title, "large");
    await pick(page, KNEE_WRAPS, "medium");
    await page.getByRole("button", { name: "Buy Now" }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expectPicks(page.getByRole("main"), ["large", "medium"]);
    await page.getByLabel("Full name").fill(customer.name);
    await page.getByLabel("Mobile", { exact: true }).fill(customer.phone);
    await page.getByLabel("Governorate").selectOption({ label: "Cairo" });
    await page.getByLabel("Address", { exact: true }).fill("7 Bundle Street, Heliopolis");
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/order\/[0-9a-f-]{36}(\?placed=1)?$/);

    const [order] = await query<{ order_id: string }>(
      `SELECT o.order_id FROM shop_schema.orders o
       JOIN shop_schema.bundle_order_items b USING (order_id)
       WHERE b.bundle_id = $1 ORDER BY o.order_date DESC LIMIT 1`,
      [bundle.bundle_id],
    );
    if (!order) throw new Error("The bundle order was not placed");
    expect(await orderPicks(order.order_id)).toEqual([
      `${KNEE_WRAPS}:medium`,
      `${WRIST_WRAPS.title}:large`,
    ]);

    await page.goto(`/account/orders/${order.order_id}`);
    const items = page.getByRole("region", { name: "Items" });
    await expectPicks(items, ["large", "medium"]);

    await items.getByRole("button", { name: "Add items" }).click();
    const dialog = page.getByRole("dialog", { name: "Add items to order" });
    await dialog.getByLabel("Search products").fill(bundleName);
    const option = dialog.getByLabel(`Option for ${bundleName}`);
    const wanted = await option
      .locator("option")
      .filter({ hasText: "WRIST WRAPS (PAIR): medium" })
      .filter({ hasText: "KNEE WRAPS (PAIR): large" })
      .getAttribute("value");
    if (!wanted) throw new Error("The bundle option to add is missing");
    await option.selectOption(wanted);
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await dialog.getByRole("button", { name: "Add 1 item" }).click();
    await expect(dialog).toBeHidden();
    await expectPicks(items, ["medium", "large"]);

    await page
      .getByRole("region", { name: "Manage order" })
      .getByRole("button", { name: "Save changes" })
      .click();
    await expect(page.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();
    expect(await orderPicks(order.order_id)).toEqual([
      `${KNEE_WRAPS}:large`,
      `${KNEE_WRAPS}:medium`,
      `${WRIST_WRAPS.title}:large`,
      `${WRIST_WRAPS.title}:medium`,
    ]);
    expect(errors).toEqual([]);

    await admin.goto(`/admin/orders/${order.order_id}`);
    const adminItems = admin.getByRole("region", { name: "Items" });
    await expectPicks(adminItems, ["large", "medium"]);
    await expectPicks(adminItems, ["medium", "large"]);

    const status = admin.getByRole("region", { name: "Status" });
    await status.getByRole("button", { name: "Confirm order" }).click();
    await expect(status).toContainText(/confirmed/i);
    await status.getByRole("button", { name: "Mark shipped" }).click();
    await expect(status).toContainText(/shipped/i);
    await status.getByRole("button", { name: "Mark delivered" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Yes, delivered" }).click();
    await expect(status).toContainText(/delivered/i);

    expect(await variantStock(WRIST_WRAPS.title, "medium")).toBe(stockBefore.wristMedium - 1);
    expect(await variantStock(WRIST_WRAPS.title, "large")).toBe(stockBefore.wristLarge - 1);
    expect(await variantStock(KNEE_WRAPS, "medium")).toBe(stockBefore.kneeMedium - 1);
    expect(await variantStock(KNEE_WRAPS, "large")).toBe(stockBefore.kneeLarge - 1);
    expect(adminErrors).toEqual([]);
  } finally {
    await query("UPDATE shop_schema.bundles SET is_active = false WHERE bundle_id = $1", [
      bundle.bundle_id,
    ]);
  }
});
