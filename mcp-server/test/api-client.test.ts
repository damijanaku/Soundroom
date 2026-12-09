import assert from "node:assert/strict";
import { test } from "node:test";

import {
  SoundroomApiClient,
  SoundroomApiError,
} from "../src/api-client.js";

test("API client logs in once and sends session and CSRF credentials", async () => {
  const requests: Array<{
    method: string;
    pathname: string;
    search: string;
    cookie: string | null;
    csrf: string | null;
  }> = [];
  const fetchStub: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const headers = new Headers(init?.headers);
    requests.push({
      method: init?.method ?? "GET",
      pathname: url.pathname,
      search: url.search,
      cookie: headers.get("cookie"),
      csrf: headers.get("x-csrf-token"),
    });

    if (url.pathname === "/api/auth/login") {
      return Response.json(
        { csrf_token: "test-csrf" },
        {
          headers: {
            "set-cookie": "soundroom_session=test-session; HttpOnly; Path=/",
          },
        },
      );
    }
    if (url.pathname === "/api/tracks") {
      return Response.json({ items: [], total: 0 });
    }
    if (url.pathname === "/api/tracks/11111111-1111-4111-8111-111111111111/favorite") {
      return Response.json({ track_id: "11111111-1111-4111-8111-111111111111", is_favorite: true });
    }
    return Response.json({ detail: "Not found" }, { status: 404 });
  };
  const api = new SoundroomApiClient(
    {
      apiUrl: "https://soundroom.example",
      email: "agent@example.com",
      password: "test-only",
    },
    fetchStub,
  );

  await api.searchTracks({
    q: "Blue Train",
    artistId: "22222222-2222-4222-8222-222222222222",
    tagIds: ["33333333-3333-4333-8333-333333333333"],
    page: 2,
  });
  await api.setFavorite("11111111-1111-4111-8111-111111111111", true);

  assert.equal(requests.filter((request) => request.pathname === "/api/auth/login").length, 1);
  assert.equal(requests[1].search.includes("q=Blue+Train"), true);
  assert.equal(requests[1].search.includes("artist_id="), true);
  assert.equal(requests[1].search.includes("tag_ids="), true);
  assert.equal(requests[1].cookie, "soundroom_session=test-session");
  assert.equal(requests[2].method, "PUT");
  assert.equal(requests[2].cookie, "soundroom_session=test-session");
  assert.equal(requests[2].csrf, "test-csrf");
});

test("API client rejects backend authentication failures without exposing passwords", async () => {
  const fetchStub: typeof fetch = async () =>
    Response.json({ detail: "Invalid email or password." }, { status: 401 });
  const api = new SoundroomApiClient(
    {
      apiUrl: "https://soundroom.example",
      email: "agent@example.com",
      password: "never-include-this",
    },
    fetchStub,
  );

  await assert.rejects(api.listFavorites(), (error: unknown) => {
    assert.ok(error instanceof SoundroomApiError);
    assert.match(error.message, /credentials/);
    assert.doesNotMatch(error.message, /never-include-this/);
    return true;
  });
});
