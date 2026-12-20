import { expect, test } from "@playwright/test";

const adminEmail = process.env.INITIAL_ADMIN_EMAIL ?? "admin@example.com";
const adminPassword = process.env.INITIAL_ADMIN_PASSWORD ?? "change-me-now";

test("admin creates a listener account that can sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/library$/);
  await page.goto("/admin/users");
  await expect(
    page.getByRole("heading", { name: "People & access" }),
  ).toBeVisible();

  const stamp = Date.now();
  const listenerEmail =
    process.env.E2E_LISTENER_EMAIL || `e2e-listener-${stamp}@example.com`;
  const listenerPassword =
    process.env.E2E_LISTENER_PASSWORD || `E2E-${stamp}-listener`;

  await page.getByLabel("Email address").fill(listenerEmail);
  await page.getByLabel("Display name").fill("E2E Listener");
  await page.getByLabel("Temporary password").fill(listenerPassword);
  await page
    .locator("form.user-form")
    .getByLabel("Role")
    .selectOption("listener");
  await page.getByRole("button", { name: "Create account" }).click();

  const listenerRow = page
    .getByRole("row")
    .filter({ hasText: listenerEmail });
  await expect(listenerRow).toContainText("Listener");
  await expect(listenerRow).toContainText("Active");

  await page.reload();
  await expect(
    page.getByRole("row").filter({ hasText: listenerEmail }),
  ).toContainText("Listener");

  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email address").fill(listenerEmail);
  await page.getByLabel("Password").fill(listenerPassword);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("main").getByText(listenerEmail, { exact: true }),
  ).toBeVisible();
});
