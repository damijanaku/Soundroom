import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { createSoundroomMcpServer } from "./server.js";

serveStdio(() => createSoundroomMcpServer());
console.error("Soundroom MCP server ready on stdio.");
