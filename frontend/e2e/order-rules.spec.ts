import { expect, type Page, test } from "@playwright/test";
import { query } from "./support/db";
import { asNewVisitor, WRIST_WRAPS, watchErrors } from "./support/flows";

let phoneCounter = 0;
const uniquePhone = () =>
  `015${String(Date.now() + phoneCounter++)
    .slice(-8)
    .padStart(8, "0")}`;

async function useSettings(settings: Record<string, unknown>): Promise<void> {
  await query(
    `INSERT INTO shop_schema.store_settings (id, data) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
    [JSON.stringify(settings)],
  );
}

async function checkout(page: Page, phone: string): Promise<void> {
  await asNewVisitor(page);
  await page.goto(`/products/${WRIST_WRAPS.id}`);
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("group", { name: "Size:" })
    .getByRole("button", { name: "medium", exact: true })
    .click();
  await page.getByRole("button", { name: "Buy Now" }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await page.getByLabel("Full name").fill("Rules Tester");
  await page.getByLabel("Mobile", { exact: true }).fill(phone);
  await page.getByLabel("Governorate").selectOption({ label: "Cairo" });
  await page.getByLabel("Address", { exact: true }).fill("5 Rules Street, Maadi");
  await page.getByRole("button", { name: "Place order" }).click();
}

async function placeOrder(page: Page, phone: string): Promise<string> {
  await checkout(page, phone);
  await expect(page).toHaveURL(/\/order\/[0-9a-f-]{36}(\?placed=1)?$/);
  const [row] = await query<{ order_id: string }>(
    "SELECT order_id FROM shop_schema.orders WHERE phone = $1 ORDER BY order_date DESC LIMIT 1",
    [phone],
  );
  if (!row) throw new Error(`No order for ${phone}`);
  return row.order_id;
}

test.describe.configure({ mode: "serial" });

test.afterEach(async () => {
  await query("DELETE FROM shop_schema.store_settings");
});

test("the order link shows the order to anyone who has it, in any browser", async ({
  page,
  browser,
}) => {
  const errors = watchErrors(page);
  const orderId = await placeOrder(page, uniquePhone());
  await expect(page.getByText(`Order ${orderId}`)).toBeVisible();
  const link = new URL(page.url()).pathname;

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(link);
  await expect(stranger.getByText(`Order ${orderId}`)).toBeVisible();
  await expect(stranger.getByRole("region", { name: "Items" })).toContainText(WRIST_WRAPS.title, {
    ignoreCase: true,
  });

  const missing = await stranger.goto("/order/00000000-0000-4000-8000-000000000000");
  expect(missing?.status()).toBe(404);
  const malformed = await stranger.goto("/order/not-a-token");
  expect(malformed?.status()).toBe(404);
  expect(errors).toEqual([]);
});

test("free shipping shown at checkout is what the order is charged", async ({ page }) => {
  await useSettings({ freeShippingThreshold: 100 });
  const orderId = await placeOrder(page, uniquePhone());

  await expect(page.getByRole("region", { name: "Items" })).toContainText("Free");
  const [row] = await query<{ shipping_price: string }>(
    "SELECT shipping_price FROM shop_schema.orders WHERE order_id = $1",
    [orderId],
  );
  expect(Number(row?.shipping_price)).toBe(0);
});

test("a phone that already has the most open orders allowed gets a clear message", async ({
  page,
  browser,
}) => {
  await useSettings({ maxOpenOrdersPerPhone: 1 });
  const phone = uniquePhone();
  await placeOrder(page, phone);

  const again = await (await browser.newContext()).newPage();
  await checkout(again, phone);
  await expect(again.getByText("This phone number already has 1 open order.")).toBeVisible();
  await expect(again).toHaveURL(/\/checkout/);
});
