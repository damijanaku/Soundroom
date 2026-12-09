import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import {
  backendFromEnvironment,
  type SoundroomBackend,
  SoundroomApiError,
} from "./api-client.js";
import { DATA_MODEL_RESOURCE_URI, dataModelContext } from "./context.js";

type BackendProvider = () => SoundroomBackend;

function success(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function failure(error: unknown) {
  const message =
    error instanceof SoundroomApiError || error instanceof Error
      ? error.message
      : "Soundroom request failed.";
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}

export function createSoundroomMcpServer(
  backendProvider: BackendProvider = backendFromEnvironment,
): McpServer {
  const server = new McpServer({
    name: "soundroom",
    version: "0.1.0",
  });
  let backend: SoundroomBackend | undefined;
  const getBackend = () => (backend ??= backendProvider());

  server.registerTool(
    "search_tracks",
    {
      title: "Search Soundroom tracks",
      description:
        "Search the authenticated user's available Soundroom catalog. Filters are combined: a track must match every supplied filter. Returns track UUIDs suitable for other Soundroom tools.",
      inputSchema: z.object({
        query: z
          .string()
          .trim()
          .min(3)
          .max(200)
          .optional()
          .describe("Optional title or artist query; if supplied, use 3–200 characters."),
        artist_id: z.string().uuid().optional().describe("Filter by artist UUID."),
        album_id: z.string().uuid().optional().describe("Filter by album UUID."),
        year: z.number().int().min(1900).max(2100).optional().describe("Album release year."),
        tag_ids: z
          .array(z.string().uuid())
          .max(20)
          .optional()
          .describe("Genre/tag UUIDs. A track must match all selected tags."),
        page: z.number().int().min(1).max(500).default(1).describe("One-based result page."),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ query, artist_id, album_id, year, tag_ids, page }) => {
      try {
        const result = await getBackend().searchTracks({
          q: query,
          artistId: artist_id,
          albumId: album_id,
          year,
          tagIds: tag_ids,
          page,
        });
        return success(result);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_favorites",
    {
      title: "List Soundroom favorites",
      description:
        "Read the favorites belonging to the configured Soundroom agent account. Does not expose other users' favorites.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async () => {
      try {
        return success(await getBackend().listFavorites());
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_listening_history",
    {
      title: "List Soundroom listening history",
      description:
        "Read one page of listening history for the configured Soundroom agent account, newest first.",
      inputSchema: z.object({
        page: z.number().int().min(1).max(500).default(1).describe("One-based result page."),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ page }) => {
      try {
        return success(await getBackend().listListeningHistory(page));
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "set_track_favorite",
    {
      title: "Set a Soundroom favorite",
      description:
        "Write the favorite state for a track on the configured Soundroom agent account. Requires the track UUID from the catalog. This affects that account's data only.",
      inputSchema: z.object({
        track_id: z.string().uuid().describe("UUID of an available track."),
        is_favorite: z.boolean().describe("True to favorite the track; false to remove it."),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ track_id, is_favorite }) => {
      try {
        const result = await getBackend().setFavorite(track_id, is_favorite);
        return success(result);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerResource(
    "soundroom-data-model",
    DATA_MODEL_RESOURCE_URI,
    {
      title: "Soundroom data model and API guide",
      description:
        "Context about Soundroom catalog relationships, user-owned data, and useful API routes.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: dataModelContext,
        },
      ],
    }),
  );

  return server;
}
