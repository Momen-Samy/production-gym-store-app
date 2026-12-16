import { expect, type Page, test } from "@playwright/test";
import { latestOrderId, variantStock } from "./support/db";
import { adminPage, WRIST_WRAPS, watchErrors } from "./support/flows";

async function guestOrder(page: Page, size: "medium" | "large", quantity: number): Promise<string> {
  await page.goto(`/products/${WRIST_WRAPS.id}`);
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("group", { name: "Size:" })
    .getByRole("button", { name: size, exact: true })
    .click();
  for (let i = 1; i < quantity; i++)
    await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Buy Now" }).click();
  await expect(page).toHaveURL(/\/checkout/);

  await page.getByLabel("Full name").fill("Stock Tester");
  await page.getByLabel("Mobile", { exact: true }).fill("01012345678");
  await page.getByLabel("Governorate").selectOption({ label: "Cairo" });
  await page.getByLabel("Address", { exact: true }).fill("12 Test Street, Nasr City");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/order\/[^/?]+\?placed=1|\/order\/[^/?]+$/);
  return latestOrderId();
}

async function moveTo(admin: Page, action: string, confirm?: string) {
  await admin.getByRole("region", { name: "Status" }).getByRole("button", { name: action }).click();
  if (confirm) await admin.getByRole("alertdialog").getByRole("button", { name: confirm }).click();
}

const statusBadge = (admin: Page) => admin.getByRole("region", { name: "Status" });

test.describe.configure({ mode: "serial" });

test("placing an order checks stock but only delivery takes it, and a return puts it back", async ({
  page,
  browser,
}) => {
  const errors = watchErrors(page);
  const before = await variantStock(WRIST_WRAPS.title, "large");

  const orderId = await guestOrder(page, "large", 2);
  expect(await variantStock(WRIST_WRAPS.title, "large")).toBe(before);
  expect(errors).toEqual([]);

  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders/${orderId}`);
  await moveTo(admin, "Confirm order");
  await expect(statusBadge(admin)).toContainText(/confirmed/i);
  await moveTo(admin, "Mark shipped");
  await expect(statusBadge(admin)).toContainText(/shipped/i);
  expect(await variantStock(WRIST_WRAPS.title, "large")).toBe(before);

  await moveTo(admin, "Mark delivered", "Yes, delivered");
  await expect(statusBadge(admin)).toContainText(/delivered/i);
  expect(await variantStock(WRIST_WRAPS.title, "large")).toBe(before - 2);

  await moveTo(admin, "Mark returned", "Yes, returned");
  await expect(statusBadge(admin)).toContainText(/returned/i);
  expect(await variantStock(WRIST_WRAPS.title, "large")).toBe(before);
});

test("canceling an order leaves stock untouched", async ({ page, browser }) => {
  const before = await variantStock(WRIST_WRAPS.title, "medium");
  const orderId = await guestOrder(page, "medium", 1);

  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders/${orderId}`);
  await moveTo(admin, "Cancel order", "Yes, cancel");
  await expect(statusBadge(admin)).toContainText(/canceled/i);
  expect(await variantStock(WRIST_WRAPS.title, "medium")).toBe(before);
});

test("delivery is refused with a clear message when stock ran out", async ({ page, browser }) => {
  const orderId = await guestOrder(page, "medium", 1);
  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders/${orderId}`);
  await moveTo(admin, "Confirm order");
  await expect(statusBadge(admin)).toContainText(/confirmed/i);
  await moveTo(admin, "Mark shipped");
  await expect(statusBadge(admin)).toContainText(/shipped/i);

  const { query } = await import("./support/db");
  await query(
    `UPDATE shop_schema.product_variants SET stock = 0
     WHERE product_id = $1 AND size = 'medium'`,
    [WRIST_WRAPS.id],
  );
  try {
    await moveTo(admin, "Mark delivered", "Yes, delivered");
    await expect(admin.getByText("Not enough stock to deliver this order")).toBeVisible();
    await admin.reload();
    await expect(statusBadge(admin)).toContainText(/shipped/i);
  } finally {
    await query(
      `UPDATE shop_schema.product_variants SET stock = 15
       WHERE product_id = $1 AND size = 'medium'`,
      [WRIST_WRAPS.id],
    );
  }
});
