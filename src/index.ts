import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createMcpHandler } from "agents/mcp";
import { createTokenFetcher } from "./auth.js";
import { registerDiscoveryTools } from "./tools/discovery.js";
import { registerReadingTools } from "./tools/reading.js";
import { registerWritingTools } from "./tools/writing.js";
import type { Env } from "./types.js";

function createServer(env: Env): McpServer {
  const server = new McpServer({
    name: "google-sheets-mcp",
    version: "1.0.0",
  });

  const getAccessToken = createTokenFetcher(env.GOOGLE_SERVICE_ACCOUNT_JSON);

  registerDiscoveryTools(server, getAccessToken);
  registerReadingTools(server, getAccessToken);
  registerWritingTools(server, getAccessToken);

  return server;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === "/" || url.pathname === "/health") {
      return jsonResponse({ status: "ok", tools: 10 });
    }

    // MCP endpoint
    if (url.pathname === "/sse" || url.pathname === "/mcp") {
      // Bearer auth check
      const authHeader = request.headers.get("Authorization");
      if (!authHeader || authHeader !== `Bearer ${env.BEARER_TOKEN}`) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      // Create a fresh server per request (required by MCP SDK 1.26.0+)
      const server = createServer(env);
      const handler = createMcpHandler(server, {
        route: url.pathname,
        corsOptions: {
          origin: "*",
          methods: "GET, POST, DELETE, OPTIONS",
          headers:
            "Content-Type, Authorization, mcp-session-id, mcp-protocol-version",
        },
      });
      return handler(request, env, ctx);
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
} satisfies ExportedHandler<Env>;
