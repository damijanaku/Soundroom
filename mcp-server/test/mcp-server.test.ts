import assert from "node:assert/strict";
import { test } from "node:test";

import { Client, InMemoryTransport } from "@modelcontextprotocol/client";

import type { SoundroomBackend } from "../src/api-client.js";
import {
  createSoundroomMcpServer,
} from "../src/server.js";

test("MCP client can search, write a favorite, and read the model resource", async () => {
  const favoriteWrites: Array<{ trackId: string; favorite: boolean }> = [];
  const backend: SoundroomBackend = {
    async searchTracks(input) {
      return {
        items: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            title: input.q,
            artist_name: "Test Artist",
          },
        ],
        total: 1,
        page: input.page,
      };
    },
    async listFavorites() {
      return favoriteWrites.map(({ trackId }) => ({ id: trackId }));
    },
    async listListeningHistory(page) {
      return { items: [], page };
    },
    async setFavorite(trackId, favorite) {
      favoriteWrites.push({ trackId, favorite });
      return { track_id: trackId, is_favorite: favorite };
    },
  };

  const server = createSoundroomMcpServer(() => backend);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "soundroom-test", version: "1.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);

  try {
    const tools = await client.listTools();
    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      [
        "list_favorites",
        "list_listening_history",
        "search_tracks",
        "set_track_favorite",
      ],
    );

    const search = await client.callTool({
      name: "search_tracks",
      arguments: { query: "Blue Train", page: 1 },
    });
    const searchResult = JSON.parse(
      (search.content[0] as { text: string }).text,
    ) as { items: Array<{ id: string }> };
    const trackId = searchResult.items[0].id;

    const write = await client.callTool({
      name: "set_track_favorite",
      arguments: { track_id: trackId, is_favorite: true },
    });
    assert.equal(write.isError, undefined);
    assert.deepEqual(favoriteWrites, [{ trackId, favorite: true }]);

    const favorites = await client.callTool({
      name: "list_favorites",
      arguments: {},
    });
    assert.match((favorites.content[0] as { text: string }).text, /11111111/);

    const resource = await client.readResource({
      uri: "soundroom://context/data-model",
    });
    assert.match(
      (resource.contents[0] as { text: string }).text,
      /ListeningHistory/,
    );
  } finally {
    await client.close();
    await server.close();
  }
});

test("MCP SDK validates bad arguments before a backend call", async () => {
  let called = false;
  const backend: SoundroomBackend = {
    async searchTracks() {
      called = true;
      return {};
    },
    async listFavorites() {
      return [];
    },
    async listListeningHistory() {
      return {};
    },
    async setFavorite() {
      called = true;
      return {};
    },
  };
  const server = createSoundroomMcpServer(() => backend);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "soundroom-validation-test", version: "1.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);

  try {
    const result = await client.callTool({
      name: "set_track_favorite",
      arguments: { track_id: "not-a-uuid", is_favorite: true },
    });
    assert.equal(result.isError, true);
    assert.equal(called, false);
  } finally {
    await client.close();
    await server.close();
  }
});
