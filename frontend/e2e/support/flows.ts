import { type Browser, expect, type Page } from "@playwright/test";
import { E2E_URL, seededAccounts } from "./env";

export const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

export const WRIST_WRAPS = {
  id: "113cfb30-5459-4892-9eef-a7136cc71ed8",
  title: "WRIST WRAPS (PAIR)",
};

export const uniqueEmail = (label: string) =>
  `${label}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;

export type Customer = { name: string; email: string; phone: string; password: string };

export const newCustomer = (label: string): Customer => ({
  name: `${label[0]?.toUpperCase()}${label.slice(1)} Tester`,
  email: uniqueEmail(label),
  phone: "01012345678",
  password: "testpass123",
});

let visitor = 0;

export async function asNewVisitor(page: Page): Promise<void> {
  visitor += 1;
  const ip = `198.51.${Math.floor(visitor / 250) % 250}.${(visitor % 250) + 1}`;
  await page.route(
    (url) => url.origin === E2E_URL,
    (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": ip } }),
  );
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await asNewVisitor(page);
  await page.goto("/login");
  await page.getByLabel("Email Address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .locator("form")
    .getByRole("button", { name: /sign in/i })
    .click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function signInAsAdmin(page: Page): Promise<void> {
  const { admin } = seededAccounts();
  await signIn(page, admin.email, admin.password);
}

export async function signInAsCustomer(page: Page): Promise<void> {
  const { customer } = seededAccounts();
  await signIn(page, customer.email, customer.password);
}

export async function adminPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signInAsAdmin(page);
  return page;
}

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}
