import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { createMcpHandler } from "agents/mcp/server";
import { type StewardEnv, handleAuth } from "./auth";
import { createServer } from "./tools";

const defaultHandler: ExportedHandler<StewardEnv> = {
  async fetch(request, env) {
    return (await handleAuth(request, env)) ?? new Response("Not found", { status: 404 });
  },
};

export default new OAuthProvider<StewardEnv>({
  apiRoute: "/mcp",
  apiHandler: {
    fetch: (request, env, ctx) => createMcpHandler(() => createServer(env))(request, env, ctx),
  },
  defaultHandler,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
  resourceMetadata: {
    resource: "https://spike-steward.hughstephens.workers.dev/mcp",
    resource_name: "Your site",
  },
});
