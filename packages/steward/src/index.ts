import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { createMcpHandler } from "agents/mcp/server";
import { type StewardEnv, handleAuth } from "./auth";
import { createServer } from "./tools";

const defaultHandler: ExportedHandler<StewardEnv> = {
  async fetch(request, env) {
    return (await handleAuth(request, env)) ?? new Response("Not found", { status: 404 });
  },
};

function createProvider(origin: string) {
  return new OAuthProvider<StewardEnv>({
    apiRoute: "/mcp",
    apiHandler: {
      fetch: (request, env, ctx) => createMcpHandler(() => createServer(env))(request, env, ctx),
    },
    defaultHandler,
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/token",
    clientRegistrationEndpoint: "/register",
    resourceMetadata: { resource: `${origin}/mcp`, resource_name: "Your site" },
  });
}

// The resource URL needs env.ORIGIN, which only exists per request; it is fixed per deployment.
let provider: OAuthProvider<StewardEnv> | undefined;

export default {
  fetch(request, env, ctx) {
    provider ??= createProvider(env.ORIGIN);
    return provider.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<StewardEnv>;
