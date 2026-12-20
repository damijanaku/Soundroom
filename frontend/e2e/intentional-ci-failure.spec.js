import { expect, test } from "@playwright/test";

test("temporary CI artifact check fails on purpose", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "This heading does not exist" })).toBeVisible();
});
