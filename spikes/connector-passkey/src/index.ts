import OAuthProvider, {
  type AuthRequest,
  type OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { z } from "zod";
import { signInPage } from "./page";

interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
  ORIGIN: string;
  RP_ID: string;
  SETUP_CODE: string;
}

type Props = { userId: string; signedInAt: string };
type StoredCredential = { id: string; publicKey: string; counter: number; transports?: string[] };
type Txn = { authRequest: AuthRequest; challenge?: string; mode?: "register" | "authenticate" };

const USER_ID = "site-owner";
const TXN_TTL = 600;

function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}
function unb64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function credentials(env: Env): Promise<StoredCredential[]> {
  return (await env.OAUTH_KV.get<StoredCredential[]>("passkeys", "json")) ?? [];
}

async function readTxn(env: Env, txn: unknown): Promise<Txn | null> {
  if (typeof txn !== "string" || !/^[0-9a-f-]{36}$/.test(txn)) return null;
  return env.OAUTH_KV.get<Txn>(`txn:${txn}`, "json");
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function createServer() {
  const server = new McpServer({ name: "spike-steward", version: "0.0.0" });
  server.registerTool(
    "whoami",
    { description: "Return who is signed in to this site's steward and when they signed in." },
    async () => {
      const props = getMcpAuthContext()?.props as Props | undefined;
      return {
        content: [{ type: "text", text: JSON.stringify(props ?? { error: "no auth context" }) }],
      };
    },
  );
  server.registerTool(
    "echo",
    { description: "Echo a message back.", inputSchema: z.object({ message: z.string() }) },
    async ({ message }) => ({ content: [{ type: "text", text: `Steward heard: ${message}` }] }),
  );
  return server;
}

const mcpHandler = createMcpHandler(createServer);

const defaultHandler: ExportedHandler<Env> = {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/authorize" && request.method === "GET") {
      const authRequest = await env.OAUTH_PROVIDER.parseAuthRequest(request);
      const txn = crypto.randomUUID();
      await env.OAUTH_KV.put(`txn:${txn}`, JSON.stringify({ authRequest } satisfies Txn), {
        expirationTtl: TXN_TTL,
      });
      const enrolled = (await credentials(env)).length > 0;
      return new Response(signInPage(txn, enrolled), {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
    }

    if (url.pathname === "/passkey/options" && request.method === "POST") {
      const body = (await request.json()) as { txn?: string; code?: string };
      const txn = await readTxn(env, body.txn);
      if (!txn)
        return json({ error: "This sign-in link has expired. Start again from Claude." }, 400);
      const creds = await credentials(env);
      if (creds.length === 0) {
        if (!env.SETUP_CODE || body.code !== env.SETUP_CODE)
          return json({ error: "That setup code is not right." }, 403);
        const options = await generateRegistrationOptions({
          rpName: "Your site",
          rpID: env.RP_ID,
          userName: USER_ID,
          userID: new TextEncoder().encode(USER_ID),
          attestationType: "none",
          authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
        });
        await env.OAUTH_KV.put(
          `txn:${body.txn}`,
          JSON.stringify({ ...txn, challenge: options.challenge, mode: "register" }),
          { expirationTtl: TXN_TTL },
        );
        return json({ options });
      }
      const options = await generateAuthenticationOptions({
        rpID: env.RP_ID,
        userVerification: "preferred",
        allowCredentials: creds.map((c) => ({ id: c.id })),
      });
      await env.OAUTH_KV.put(
        `txn:${body.txn}`,
        JSON.stringify({ ...txn, challenge: options.challenge, mode: "authenticate" }),
        { expirationTtl: TXN_TTL },
      );
      return json({ options });
    }

    if (url.pathname === "/passkey/verify" && request.method === "POST") {
      const body = (await request.json()) as { txn?: string; response?: any };
      const txn = await readTxn(env, body.txn);
      if (!txn?.challenge)
        return json({ error: "This sign-in link has expired. Start again from Claude." }, 400);
      await env.OAUTH_KV.delete(`txn:${body.txn}`);
      const creds = await credentials(env);
      if (txn.mode === "register") {
        if (creds.length > 0) return json({ error: "A passkey already exists." }, 409);
        const v = await verifyRegistrationResponse({
          response: body.response,
          expectedChallenge: txn.challenge,
          expectedOrigin: env.ORIGIN,
          expectedRPID: env.RP_ID,
        });
        if (!v.verified || !v.registrationInfo)
          return json({ error: "Passkey could not be verified." }, 400);
        const c = v.registrationInfo.credential;
        await env.OAUTH_KV.put(
          "passkeys",
          JSON.stringify([
            { id: c.id, publicKey: b64(c.publicKey), counter: c.counter, transports: c.transports },
          ]),
        );
      } else {
        const stored = creds.find((c) => c.id === body.response?.id);
        if (!stored) return json({ error: "That passkey is not registered for this site." }, 403);
        const v = await verifyAuthenticationResponse({
          response: body.response,
          expectedChallenge: txn.challenge,
          expectedOrigin: env.ORIGIN,
          expectedRPID: env.RP_ID,
          credential: {
            id: stored.id,
            publicKey: unb64(stored.publicKey),
            counter: stored.counter,
          },
        });
        if (!v.verified) return json({ error: "Passkey could not be verified." }, 403);
        stored.counter = v.authenticationInfo.newCounter;
        await env.OAUTH_KV.put("passkeys", JSON.stringify(creds));
      }
      const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
        request: txn.authRequest,
        userId: USER_ID,
        metadata: { label: "Site owner" },
        scope: txn.authRequest.scope,
        props: { userId: USER_ID, signedInAt: new Date().toISOString() } satisfies Props,
      });
      return json({ redirectTo });
    }

    return new Response("Not found", { status: 404 });
  },
};

export default new OAuthProvider<Env>({
  apiRoute: "/mcp",
  apiHandler: { fetch: (request, env, ctx) => mcpHandler(request, env, ctx) },
  defaultHandler,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
  resourceMetadata: {
    resource: "https://spike-steward.hughstephens.workers.dev/mcp",
    resource_name: "Your site",
  },
});
