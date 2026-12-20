import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const apiUrl = (process.env.E2E_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const adminEmail = process.env.INITIAL_ADMIN_EMAIL ?? "admin@example.com";
const adminPassword = process.env.INITIAL_ADMIN_PASSWORD ?? "change-me-now";
const artist = process.env.E2E_ARTIST ?? "E2E Test Artist";

const fixtures = [
  { title: process.env.E2E_TRACK ?? "E2E Track One", file: "track-one.mp3" },
  { title: process.env.E2E_TRACK2 ?? "E2E Track Two", file: "track-two.mp3" },
];

function sessionCookie(response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""];
  for (const cookie of cookies) {
    for (const part of cookie.split(/,(?=\s*[^;=]+=)/)) {
      const pair = part.trim().split(";")[0];
      if (pair.startsWith("soundroom_session=")) {
        return pair;
      }
    }
  }
  throw new Error("Login response did not include a soundroom_session cookie.");
}

async function login() {
  const response = await fetch(`${apiUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  if (!response.ok) {
    throw new Error(
      `Admin login failed with ${response.status}: ${await response.text()}`,
    );
  }
  const body = await response.json();
  return { cookie: sessionCookie(response), csrfToken: body.csrf_token };
}

async function trackExists(cookie, title) {
  const response = await fetch(
    `${apiUrl}/api/tracks?q=${encodeURIComponent(title)}`,
    { headers: { Cookie: cookie } },
  );
  if (!response.ok) {
    throw new Error(
      `Could not list tracks (${response.status}): ${await response.text()}`,
    );
  }
  const body = await response.json();
  return (body.items ?? []).some((track) => track.title === title);
}

async function uploadTrack({ cookie, csrfToken }, title, file) {
  const bytes = await readFile(join(here, "fixtures", file));
  const form = new FormData();
  form.append(
    "file",
    new Blob([bytes], { type: "audio/mpeg" }),
    file,
  );
  form.append("title", title);
  form.append("artist", artist);

  const response = await fetch(`${apiUrl}/api/tracks`, {
    method: "POST",
    headers: { Cookie: cookie, "X-CSRF-Token": csrfToken },
    body: form,
  });
  if (!response.ok) {
    throw new Error(
      `Uploading fixture "${title}" failed with ${response.status}: ${await response.text()}`,
    );
  }
}

const session = await login();

for (const { title, file } of fixtures) {
  if (await trackExists(session.cookie, title)) {
    console.log(`Track "${title}" already exists; skipping.`);
    continue;
  }
  await uploadTrack(session, title, file);
  console.log(`Uploaded track "${title}" from ${file}.`);
}
