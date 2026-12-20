import { expect, test } from "@playwright/test";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const email = process.env.INITIAL_ADMIN_EMAIL ?? "admin@example.com";
const password = process.env.INITIAL_ADMIN_PASSWORD ?? "change-me-now";
const uploadFile =
  process.env.E2E_UPLOAD_FILE ??
  fileURLToPath(new URL("./fixtures/upload.mp3", import.meta.url));

test("editor uploads an MP3 recording and finds it in the library", async ({
  page,
}) => {
  const stamp = Date.now();
  const title = `E2E upload ${stamp}`;
  const artist = "E2E Test Artist";

  // The API rejects duplicate audio hashes, so append a unique ID3v1 tag to
  // make every upload (and retry) a distinct file.
  const original = await readFile(uploadFile);
  const id3v1 = Buffer.alloc(128, 0);
  id3v1.write("TAG", 0, "ascii");
  id3v1.write(title.slice(0, 30), 3, "ascii");
  id3v1.write(artist.slice(0, 30), 33, "ascii");
  id3v1.write(`e2e-${stamp}`.slice(0, 28), 97, "ascii");
  const uniqueFile = join(tmpdir(), `soundroom-e2e-upload-${stamp}.mp3`);
  await writeFile(uniqueFile, Buffer.concat([original, id3v1]));

  try {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/library$/);

    await page.goto("/upload");
    await expect(
      page.getByRole("heading", { name: "Add a recording" }),
    ).toBeVisible();

    await page.locator("#track-file").setInputFiles(uniqueFile);

    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Artist").fill(artist);
    await page.getByRole("button", { name: "Upload recording" }).click();

    const success = page.getByRole("status");
    await expect(success).toContainText(title);
    await expect(success).toContainText(artist);

    await page.getByRole("link", { name: "View in library" }).click();
    await expect(page).toHaveURL(/\/library$/);
    await page
      .getByRole("searchbox", { name: "Search by title or artist" })
      .fill(title);
    await page.getByRole("button", { name: "Search library" }).click();
    await expect(
      page.getByRole("button", { name: `Play ${title}` }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("button", { name: `Play ${title}` }),
    ).toBeVisible();
  } finally {
    await unlink(uniqueFile).catch(() => {});
  }
});
