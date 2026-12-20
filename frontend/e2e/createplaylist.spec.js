import { expect, test } from "@playwright/test";

const email = process.env.E2E_EMAIL ?? "listener@example.com";
const password = process.env.E2E_PASSWORD ?? "listener-password";
const track = process.env.E2E_TRACK ?? "E2E Track One";
const track2 = process.env.E2E_TRACK2 ?? "E2E Track Two";

test("listener creates a playlist, adds two tracks and plays it", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("heading", { name: "Your listening room" }),
  ).toBeVisible();

  await page.goto("/playlists");
  await expect(
    page.getByRole("heading", { name: "Make a playlist" }),
  ).toBeVisible();

  const playlistName = `E2E playlist ${Date.now()}`;

  await page.getByLabel("Playlist name").fill(playlistName);
  await page.getByRole("button", { name: "Create playlist" }).click();

  await expect(page.getByRole("status")).toContainText(
    `“${playlistName}” is ready.`,
  );

  await page.getByRole("heading", { name: playlistName }).click();

  const search = page.getByLabel("Search by title or artist");

  await search.fill(track);
  const firstResult = page
    .locator(".playlist-search-result")
    .filter({ has: page.getByText(track, { exact: true }) });
  const firstAddButton = firstResult.getByRole("button", {
    name: "Add",
    exact: true,
  });

  await expect(firstAddButton).toBeVisible();
  await firstAddButton.click();
  await expect(firstResult.getByRole("button", { name: "Added" })).toBeVisible();

  await search.fill(track2);
  const secondResult = page
    .locator(".playlist-search-result")
    .filter({ has: page.getByText(track2, { exact: true }) });
  const secondAddButton = secondResult.getByRole("button", {
    name: "Add",
    exact: true,
  });

  await expect(secondAddButton).toBeVisible();
  await secondAddButton.click();
  await expect(secondResult.getByRole("button", { name: "Added" })).toBeVisible();

  await expect(
    page.locator(".playlist-item").filter({ hasText: track }),
  ).toBeVisible();
  await expect(
    page.locator(".playlist-item").filter({ hasText: track2 }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: playlistName }),
  ).toBeVisible();
  await expect(
    page.locator(".playlist-item").filter({ hasText: track }),
  ).toBeVisible();
  await expect(
    page.locator(".playlist-item").filter({ hasText: track2 }),
  ).toBeVisible();

  const playAllButton = page.getByRole("button", { name: "Play all" });

  await expect(playAllButton).toBeEnabled();
  await playAllButton.click();

  await expect(
    page.getByRole("region", { name: "Now playing" }),
  ).toContainText(track);

  await expect(
    page.getByRole("button", { name: "Pause" }),
  ).toBeVisible();
});
