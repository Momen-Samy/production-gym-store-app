import { expect, type Page, test } from "@playwright/test";
import { query } from "./support/db";
import { signInAsAdmin } from "./support/flows";

async function save(page: Page) {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await query("DELETE FROM shop_schema.store_settings");
});

test("admin adds, reorders by removing, and saves social links that show in the footer", async ({
  page,
  browser,
}) => {
  await signInAsAdmin(page);
  await page.goto("/admin/settings");
  await expect(page.getByText("No social links yet")).toBeVisible();

  await page.getByRole("button", { name: "Add social link" }).click();
  await page.getByLabel("Platform for link 1").selectOption("instagram");
  await page.getByLabel("Social link 1").fill("https://instagram.com/oxgym");

  await page.getByRole("button", { name: "Add social link" }).click();
  await page.getByLabel("Platform for link 2").selectOption("tiktok");
  await page.getByLabel("Social link 2").fill("https://www.tiktok.com/@oxgym");

  await page.getByRole("button", { name: "Add social link" }).click();
  await page.getByLabel("Platform for link 3").selectOption("youtube");
  await page.getByLabel("Social link 3").fill("https://youtube.com/@oxgym");
  await save(page);

  await page.reload();
  await expect(page.getByLabel("Social link 1")).toHaveValue("https://instagram.com/oxgym");
  await expect(page.getByLabel("Social link 2")).toHaveValue("https://www.tiktok.com/@oxgym");
  await expect(page.getByLabel("Social link 3")).toHaveValue("https://youtube.com/@oxgym");

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  const footer = visitor.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Instagram" })).toHaveAttribute(
    "href",
    "https://instagram.com/oxgym",
  );
  await expect(footer.getByRole("link", { name: "TikTok" })).toHaveAttribute(
    "href",
    "https://www.tiktok.com/@oxgym",
  );
  await expect(footer.getByRole("link", { name: "YouTube" })).toHaveAttribute(
    "href",
    "https://youtube.com/@oxgym",
  );
  await expect(footer.getByRole("link", { name: "Facebook" })).toHaveCount(0);

  await page.getByRole("button", { name: "Remove link 2" }).click();
  await save(page);
  await visitor.reload();
  await expect(footer.getByRole("link", { name: "TikTok" })).toHaveCount(0);
  await expect(footer.getByRole("link", { name: "YouTube" })).toBeVisible();
});

test("a social link that isn't a full https link is refused with a message", async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Add social link" }).click();
  const index = await page.getByRole("button", { name: /^Remove link/ }).count();
  await page.getByLabel(`Social link ${index}`).fill("instagram.com/oxgym");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Enter a full link starting with https://")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /^Remove link/ })).toHaveCount(index - 1);
});

test("contact settings are saved and used by the store", async ({ page, browser }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/settings");
  await page.getByLabel("WhatsApp number").fill("01012345678");
  await save(page);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  await expect(
    visitor.getByRole("contentinfo").getByRole("link", { name: "WhatsApp" }),
  ).toHaveAttribute("href", /wa\.me\/201012345678/);
});
