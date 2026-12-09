import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import {
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { signInPage } from "./page";

export type StewardEnv = Env & { OAUTH_PROVIDER: OAuthHelpers };
export type Props = { userId: string; passkey: string; signedInAt: string };

type StoredPasskey = { id: string; publicKey: string; counter: number; transports?: string[] };
type Txn = { authRequest: AuthRequest; challenge?: string; mode?: "register" | "authenticate" };

const USER_ID = "site-owner";
const TXN_TTL = 600;
const EXPIRED = "This sign-in link has expired. Start again from Claude.";

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

async function passkeys(env: StewardEnv) {
  return (await env.OAUTH_KV.get<StoredPasskey[]>("passkeys", "json")) ?? [];
}

async function readTxn(env: StewardEnv, txn: unknown) {
  if (typeof txn !== "string" || !/^[0-9a-f-]{36}$/.test(txn)) return null;
  return env.OAUTH_KV.get<Txn>(`txn:${txn}`, "json");
}

async function setupCodeMatches(env: StewardEnv, code: unknown) {
  if (!env.SETUP_CODE || typeof code !== "string") return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all(
    [code, env.SETUP_CODE].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  return crypto.subtle.timingSafeEqual(a!, b!);
}

export async function handleAuth(request: Request, env: StewardEnv): Promise<Response | null> {
  const url = new URL(request.url);

  if (url.pathname === "/authorize" && request.method === "GET") {
    const authRequest = await env.OAUTH_PROVIDER.parseAuthRequest(request);
    const txn = crypto.randomUUID();
    await env.OAUTH_KV.put(`txn:${txn}`, JSON.stringify({ authRequest } satisfies Txn), {
      expirationTtl: TXN_TTL,
    });
    return new Response(signInPage(txn, (await passkeys(env)).length > 0), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  if (url.pathname === "/passkey/options" && request.method === "POST") {
    const body = (await request.json()) as { txn?: string; code?: string; register?: boolean };
    const txn = await readTxn(env, body.txn);
    if (!txn) return json({ error: EXPIRED }, 400);
    const stored = await passkeys(env);
    if (body.register || stored.length === 0) {
      if (!(await setupCodeMatches(env, body.code)))
        return json({ error: "That setup code is not right." }, 403);
      const options = await generateRegistrationOptions({
        rpName: "Your site",
        rpID: env.RP_ID,
        userName: USER_ID,
        userID: Uint8Array.from(new TextEncoder().encode(USER_ID)),
        attestationType: "none",
        excludeCredentials: stored.map((p) => ({ id: p.id })),
        authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
      });
      await env.OAUTH_KV.put(
        `txn:${body.txn}`,
        JSON.stringify({ ...txn, challenge: options.challenge, mode: "register" } satisfies Txn),
        { expirationTtl: TXN_TTL },
      );
      return json({ options });
    }
    const options = await generateAuthenticationOptions({
      rpID: env.RP_ID,
      userVerification: "preferred",
      allowCredentials: stored.map((p) => ({ id: p.id })),
    });
    await env.OAUTH_KV.put(
      `txn:${body.txn}`,
      JSON.stringify({ ...txn, challenge: options.challenge, mode: "authenticate" } satisfies Txn),
      { expirationTtl: TXN_TTL },
    );
    return json({ options });
  }

  if (url.pathname === "/passkey/verify" && request.method === "POST") {
    const body = (await request.json()) as {
      txn?: string;
      response?: RegistrationResponseJSON & AuthenticationResponseJSON;
    };
    const txn = await readTxn(env, body.txn);
    if (!txn?.challenge || !body.response) return json({ error: EXPIRED }, 400);
    await env.OAUTH_KV.delete(`txn:${body.txn}`);
    const stored = await passkeys(env);
    let passkeyId: string;
    if (txn.mode === "register") {
      const v = await verifyRegistrationResponse({
        response: body.response,
        expectedChallenge: txn.challenge,
        expectedOrigin: env.ORIGIN,
        expectedRPID: env.RP_ID,
      });
      if (!v.verified || !v.registrationInfo)
        return json({ error: "The passkey could not be verified." }, 400);
      const c = v.registrationInfo.credential;
      passkeyId = c.id;
      stored.push({
        id: c.id,
        publicKey: b64(c.publicKey),
        counter: c.counter,
        transports: c.transports,
      });
    } else {
      const match = stored.find((p) => p.id === body.response?.id);
      if (!match) return json({ error: "That passkey is not registered for this site." }, 403);
      const v = await verifyAuthenticationResponse({
        response: body.response,
        expectedChallenge: txn.challenge,
        expectedOrigin: env.ORIGIN,
        expectedRPID: env.RP_ID,
        credential: { id: match.id, publicKey: unb64(match.publicKey), counter: match.counter },
      });
      if (!v.verified) return json({ error: "The passkey could not be verified." }, 403);
      match.counter = v.authenticationInfo.newCounter;
      passkeyId = match.id;
    }
    await env.OAUTH_KV.put("passkeys", JSON.stringify(stored));
    const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
      request: txn.authRequest,
      userId: USER_ID,
      metadata: { label: "Site owner" },
      scope: txn.authRequest.scope,
      props: {
        userId: USER_ID,
        passkey: passkeyId,
        signedInAt: new Date().toISOString(),
      } satisfies Props,
    });
    return json({ redirectTo });
  }

  return null;
}
