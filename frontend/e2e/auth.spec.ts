import { expect, test } from "@playwright/test";
import { latestResetToken } from "./support/db";
import { asNewVisitor, newCustomer, signIn, watchErrors } from "./support/flows";

test("a customer registers, signs out, signs in, and resets a forgotten password", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const customer = newCustomer("auth");

  await page.goto("/register");
  await page.getByLabel("Full Name").fill(customer.name);
  await page.getByLabel("Mobile Number").fill(customer.phone);
  await page.getByLabel("Email Address").fill(customer.email);
  await page.getByLabel("Password", { exact: true }).fill(customer.password);
  await page.getByLabel("Confirm Password").fill(customer.password);
  await page.locator("form").getByRole("button", { name: "Create Account" }).click();
  await expect(page).not.toHaveURL(/\/register/);

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();

  await signIn(page, customer.email, customer.password);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/account/);
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.goto("/forgot-password");
  await page.getByLabel("Email Address").fill(customer.email);
  await page.locator("form").getByRole("button").last().click();
  await expect.poll(() => latestResetToken().catch(() => ""), { timeout: 20_000 }).not.toBe("");
  const token = await latestResetToken();

  await page.goto(`/reset-password?token=${token}`);
  await page.getByLabel("New Password", { exact: true }).fill("brandnew123");
  await page.getByLabel("Confirm New Password").fill("brandnew123");
  await page.getByRole("button", { name: "Save New Password" }).click();
  await expect(
    page
      .getByRole("link", { name: "Sign In" })
      .or(page.getByRole("button", { name: "Sign In" }))
      .first(),
  ).toBeVisible();

  await signIn(page, customer.email, "brandnew123");
  expect(errors).toEqual([]);
});

test("a wrong password shows an error and stays on the sign-in page", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email Address").fill("nobody@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrongpass123");
  await page.locator("form").getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("alert").first()).toBeVisible();
});

test("repeated wrong passwords are slowed down with a clear message", async ({ page }) => {
  await asNewVisitor(page);
  await page.goto("/login");
  const alert = page.getByRole("alert");
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await page.getByLabel("Email Address").fill("nobody@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong-password");
    await page
      .locator("form")
      .getByRole("button", { name: /sign in/i })
      .click();
    await expect(alert).toBeVisible();
    if (attempt < 4) {
      await expect(alert).toContainText("Invalid email or password");
    }
  }
  await expect(alert).toContainText("Too many attempts");
});
