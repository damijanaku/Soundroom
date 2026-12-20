import { expect, test } from "@playwright/test";

test("listener can sign in and reach the library", async ({ page }) => {
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({ status: 401, json: { detail: "Not authenticated" } });
  });

  await page.route("**/api/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      json: {
        user: {
          id: "listener-1",
          email: "listener@example.com",
          display_name: "Test Listener",
          role: "listener",
          is_active: true,
          created_at: "2026-01-01T00:00:00Z",
        },
        csrf_token: "test-csrf-token",
      },
    });
  });

  await page.route("**/api/catalog/filters", (route) =>
    route.fulfill({
      status: 200,
      json: { artists: [], albums: [], years: [], tags: [] },
    }),
  );
  await page.route("**/api/tracks**", (route) =>
    route.fulfill({
      status: 200,
      json: { items: [], total: 0, page: 1, page_size: 20 },
    }),
  );

  await page.goto("/login");

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password is required.")).toBeVisible();

  await page.getByLabel("Email address").fill("listener@example.com");
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("heading", { name: "Your listening room" }),
  ).toBeVisible();

  await page.route("**/api/auth/logout", async (route) => {
    await route.fulfill({ status: 204 });
  });
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
});
