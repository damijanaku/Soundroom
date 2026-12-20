import { expect, test } from "@playwright/test";

const email = process.env.E2E_EMAIL ?? "listener@example.com";
const password = process.env.E2E_PASSWORD ?? "listener-password";
const track = process.env.E2E_TRACK ?? "E2E Track One";

test("listener searches for a library track and plays it", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("heading", { name: "Your listening room" }),
  ).toBeVisible();

  await page
    .getByRole("searchbox", { name: "Search by title or artist" })
    .fill(track);
  await page.getByRole("button", { name: "Search library" }).click();

  const playButton = page.getByRole("button", { name: `Play ${track}` });
  await expect(playButton).toBeVisible();

  const streamResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/tracks/") &&
      response.url().endsWith("/stream") &&
      response.request().method() === "GET",
  );

  await playButton.click();
  expect((await streamResponse).status()).toBeLessThan(400);

  await expect(
    page.getByRole("region", { name: "Now playing" }),
  ).toContainText(track);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("button", { name: `Play ${track}` }),
  ).toBeVisible();
});
