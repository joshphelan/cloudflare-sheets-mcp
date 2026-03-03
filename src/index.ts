import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createMcpHandler } from "agents/mcp";
import { createTokenFetcher } from "./auth.js";
import { authHandler } from "./auth-handler.js";
import { registerDiscoveryTools } from "./tools/discovery.js";
import { registerReadingTools } from "./tools/reading.js";
import { registerWritingTools } from "./tools/writing.js";
import type { Env } from "./types.js";

function createServer(env: Env): McpServer {
  const server = new McpServer({
    name: "cloudflare-sheets-mcp",
    version: "1.0.0",
  });

  const getAccessToken = createTokenFetcher(env.GOOGLE_SERVICE_ACCOUNT_JSON);

  registerDiscoveryTools(server, getAccessToken);
  registerReadingTools(server, getAccessToken);
  registerWritingTools(server, getAccessToken);

  return server;
}

export default new OAuthProvider({
  apiRoute: "/mcp",
  apiHandler: {
    fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
      const server = createServer(env);
      return createMcpHandler(server, {
        route: "/mcp",
        enableJsonResponse: true,
      })(request, env, ctx);
    },
  } as any,
  defaultHandler: authHandler as any,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
});
