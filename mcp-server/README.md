# Soundroom MCP server

This local MCP server lets OpenCode use Soundroom through the existing FastAPI
backend. It uses the official [Model Context Protocol TypeScript SDK v2](https://github.com/modelcontextprotocol/typescript-sdk)
and the stdio transport. The server does not connect to PostgreSQL directly.

## Requirements and setup

- Node.js 20 or newer
- A reachable Soundroom backend (`SOUNDROOM_API_URL`)
- A dedicated, active **listener** account for the agent

Create a separate listener account in Soundroom; do not use an administrator's
or editor's personal credentials. The account must be able to sign in through
`POST /api/auth/login`. MCP reads its credentials from the environment:

```sh
export SOUNDROOM_API_URL="https://your-soundroom-backend.example"
export SOUNDROOM_AGENT_EMAIL="soundroom-agent@example.com"
read -rs "SOUNDROOM_AGENT_PASSWORD?Agent account password: "
printf '\n'
export SOUNDROOM_AGENT_PASSWORD
```

The password is entered without echo and is not part of the command history.
Do not add real credentials to `opencode.json`, this README, or any committed
file. OpenCode passes the environment values to the local MCP process.

Install dependencies from the repository root:

```sh
npm --prefix mcp-server ci
```

Then start OpenCode from the repository root. Its project configuration runs
`npm --prefix mcp-server run start` over stdio. The server can start before
credentials are set so OpenCode can discover its tools and resource; an actual
backend tool call will return a setup error until the required environment
variables are available.

Check the connection with:

```sh
opencode mcp list
```

The `soundroom` server should be listed as connected. OpenCode watches its
configuration, so no restart is needed after changing `opencode.json`.

## Tools

The official SDK validates the schemas before a handler makes any backend call.

| Tool | Purpose | Arguments |
| --- | --- | --- |
| `search_tracks` | Search available tracks and combine catalog filters | Optional `query` (3–200 chars), `artist_id` UUID, `album_id` UUID, `year` (1900–2100), up to 20 `tag_ids` UUIDs, and `page` (1–500) |
| `list_favorites` | Read favorites belonging to the agent account | None |
| `list_listening_history` | Read one page of the agent account's listening history | `page` (1–500) |
| `set_track_favorite` | Add or remove a favorite for the agent account | `track_id` UUID and `is_favorite` boolean |

Search filters are combined on the backend. Multiple tag IDs use AND semantics.
The write tool sends the session cookie and CSRF token obtained from the
backend's existing login route. It only changes the dedicated agent account's
favorite state, and is idempotent. It cannot operate on another user's data.

## Resource

`soundroom://context/data-model` provides the agent with the catalog model,
user-owned data rules, relevant API routes, and notes about authentication.

## Example with an agent

Use a known test track and the dedicated agent account. Ask OpenCode:

> In Soundroom, search for “Blue Train”. From the returned results choose the
> exact track by the intended artist, mark it as a favorite, then list my
> favorites to verify it was saved. Use the Soundroom MCP tools.

This task should cause at least three calls: `search_tracks`,
`set_track_favorite`, and `list_favorites`. The favorite is written to the
agent account, not to the administrator or the person running OpenCode.

## Local tests

Run the TypeScript checks and tests without a live backend or real credentials:

```sh
cd mcp-server
npm run typecheck
npm test
```

The integration test connects an official MCP client to the server in memory,
uses a fake backend, makes multiple tool calls, verifies the resource, and
checks that invalid UUID input is rejected before the backend is called.
