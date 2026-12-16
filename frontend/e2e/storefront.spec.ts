import { expect, type Page, test } from "@playwright/test";
import { query } from "./support/db";
import { WRIST_WRAPS, watchErrors } from "./support/flows";

const cartItems = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("ox-cart") ?? "[]") as {
        variantId: string;
        quantity: number;
      }[],
  );

async function openProduct(page: Page) {
  await page.goto(`/products/${WRIST_WRAPS.id}`);
  await expect(page.getByRole("heading", { level: 1, name: WRIST_WRAPS.title })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const option = (page: Page, group: "Size:" | "Color:", name: string) =>
  page.getByRole("group", { name: group }).getByRole("button", { name, exact: true });

test.describe("product page @mobile", () => {
  test("every in-stock size and color can be picked, and the other choice follows", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openProduct(page);

    for (const name of ["medium", "large"]) await expect(option(page, "Size:", name)).toBeEnabled();
    for (const name of ["black", "red"]) await expect(option(page, "Color:", name)).toBeEnabled();

    const start = (await option(page, "Size:", "medium").getAttribute("aria-pressed")) === "true";
    const [otherSize, otherColor] = start ? ["large", "red"] : ["medium", "black"];
    const [firstSize, firstColor] = start ? ["medium", "black"] : ["large", "red"];

    await option(page, "Size:", otherSize).click();
    await expect(option(page, "Size:", otherSize)).toHaveAttribute("aria-pressed", "true");
    await expect(option(page, "Color:", otherColor)).toHaveAttribute("aria-pressed", "true");

    await option(page, "Color:", firstColor).click();
    await expect(option(page, "Color:", firstColor)).toHaveAttribute("aria-pressed", "true");
    await expect(option(page, "Size:", firstSize)).toHaveAttribute("aria-pressed", "true");

    expect(errors).toEqual([]);
  });

  test("adds the chosen variant and quantity to the cart", async ({ page }) => {
    await openProduct(page);
    await option(page, "Size:", "large").click();
    await expect(option(page, "Color:", "red")).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect(page.getByRole("group", { name: "Quantity:" })).toContainText("2");

    await page.getByRole("button", { name: "Add To Cart" }).click();
    await expect.poll(async () => (await cartItems(page)).length).toBe(1);
    const [item] = await cartItems(page);
    expect(item?.quantity).toBe(2);

    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Add To Cart" }).click();
    await expect.poll(async () => (await cartItems(page))[0]?.quantity).toBe(4);
  });

  test("the home page lists products that open their page", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    const card = page
      .getByRole("link", { name: new RegExp(WRIST_WRAPS.title.replace(/[()]/g, "\\$&")) })
      .first();
    await card.click();
    await expect(page).toHaveURL(new RegExp(`/products/${WRIST_WRAPS.id}`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(WRIST_WRAPS.title);
    expect(errors).toEqual([]);
  });

  test("an unknown page shows the not-found page", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
  });

  test("the footer has no returns, terms or privacy pages", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("©");
    for (const name of ["Returns", "Terms", "Privacy"]) {
      await expect(footer.getByRole("link", { name })).toHaveCount(0);
    }
    for (const path of ["/returns", "/terms", "/privacy"]) {
      expect((await page.goto(path))?.status()).toBe(404);
    }
    const sitemap = await (await page.request.get("/sitemap.xml")).text();
    expect(sitemap).not.toMatch(/returns|terms|privacy/);
  });
});

test.describe("bundle page", () => {
  test("the customer picks a variant for each product and the cart keeps the picks", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const [bundle] = await query<{ bundle_id: string }>(
      "SELECT bundle_id FROM shop_schema.bundles WHERE title = 'All Wraps Bundle'",
    );
    if (!bundle) throw new Error("All Wraps Bundle is not seeded");
    const added = await query<{ variant_id: string }>(
      `INSERT INTO shop_schema.bundle_items (bundle_id, product_id, variant_id)
       SELECT $1, v.product_id, v.variant_id FROM shop_schema.product_variants v
       WHERE v.product_id = $2 AND v.is_active
       ON CONFLICT DO NOTHING RETURNING variant_id`,
      [bundle.bundle_id, WRIST_WRAPS.id],
    );
    try {
      const [large] = await query<{ variant_id: string }>(
        `SELECT variant_id FROM shop_schema.product_variants
         WHERE product_id = $1 AND size = 'large' AND is_active AND stock > 0 LIMIT 1`,
        [WRIST_WRAPS.id],
      );
      if (!large) throw new Error("No large wrist wraps in stock");

      await page.goto(`/products/bundle-${bundle.bundle_id}`);
      await page.waitForLoadState("networkidle");
      const wraps = page.getByRole("group", { name: WRIST_WRAPS.title });
      await wraps
        .getByRole("group", { name: "Size:" })
        .getByRole("button", { name: "large", exact: true })
        .click();
      await page.getByRole("button", { name: "Add To Cart" }).click();

      await expect.poll(async () => (await cartItems(page)).length).toBe(1);
      const [item] = await cartItems(page);
      expect(item?.variantId.startsWith(`bundle:${bundle.bundle_id}:`)).toBe(true);
      expect(item?.variantId).toContain(large.variant_id);
      await expect(page.getByRole("dialog")).toContainText(/WRIST WRAPS \(PAIR\): large/);
      expect(errors).toEqual([]);
    } finally {
      if (added.length > 0) {
        await query(
          "DELETE FROM shop_schema.bundle_items WHERE bundle_id = $1 AND variant_id = ANY($2::uuid[])",
          [bundle.bundle_id, added.map((row) => row.variant_id)],
        );
      }
    }
  });
});

test("the main photo keeps its size while switching photos", async ({ page }) => {
  await page.goto("/products/cfbb7efb-1e41-4fb2-8f4a-05d9c2e544c3");
  await page.waitForLoadState("networkidle");
  const main = page.locator("img[fetchpriority=high]");
  const thumbs = page.getByRole("button", { name: /^Show image/ }).filter({ visible: true });
  const sizes = new Set<string>();
  for (let i = 0; i < (await thumbs.count()); i++) {
    await thumbs.nth(i).click();
    await expect(thumbs.nth(i)).toHaveAttribute("aria-pressed", "true");
    await page.waitForLoadState("networkidle");
    const box = await main.boundingBox();
    sizes.add(`${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}`);
  }
  expect(sizes.size).toBe(1);
});
