import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import {
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { z } from "zod";
import { type Requester, signInPage } from "./page";

export type StewardEnv = Env & { OAUTH_PROVIDER: OAuthHelpers };
export type Props = { userId: string; passkey: string; signedInAt: string };

type StoredPasskey = { id: string; publicKey: string; counter: number; transports?: string[] };
type Txn =
  | { authRequest: AuthRequest; mode?: undefined }
  | { authRequest: AuthRequest; mode: "register" | "authenticate"; challenge: string };

const USER_ID = "site-owner";
const TXN_TTL = 600;
const EXPIRED = "This sign-in link has expired. Start again from the app.";
const CLAUDE_HOSTS = new Set(["claude.ai", "claude.com"]);

const OptionsBody = z.object({
  txn: z.string().uuid(),
  code: z.string().optional(),
  register: z.boolean().optional(),
});
const VerifyBody = z.object({
  txn: z.string().uuid(),
  response: z.looseObject({ id: z.string() }),
});

/** A sign-in problem the page should show as it is. */
class SignInError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

async function passkeys(env: StewardEnv) {
  return (await env.OAUTH_KV.get<StoredPasskey[]>("passkeys", "json")) ?? [];
}

async function readTxn(env: StewardEnv, txn: string) {
  const found = await env.OAUTH_KV.get<Txn>(`txn:${txn}`, "json");
  if (!found) throw new SignInError(EXPIRED, 400);
  return found;
}

async function setupCodeMatches(env: StewardEnv, code: string | undefined) {
  if (!env.SETUP_CODE || !code) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all(
    [code, env.SETUP_CODE].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  return crypto.subtle.timingSafeEqual(a!, b!);
}

/** Who is asking: any app can register itself, so the page must say which one this is. */
async function requester(env: StewardEnv, authRequest: AuthRequest): Promise<Requester> {
  const client = await env.OAUTH_PROVIDER.lookupClient(authRequest.clientId);
  const returnHost = new URL(authRequest.redirectUri).hostname;
  return {
    name: client?.clientName || "An unnamed app",
    returnHost,
    isClaude: CLAUDE_HOSTS.has(returnHost),
  };
}

async function parse<T>(request: Request, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new SignInError(EXPIRED, 400);
  return parsed.data;
}

async function authorizePage(request: Request, env: StewardEnv) {
  const authRequest = await env.OAUTH_PROVIDER.parseAuthRequest(request);
  const txn = crypto.randomUUID();
  await env.OAUTH_KV.put(`txn:${txn}`, JSON.stringify({ authRequest } satisfies Txn), {
    expirationTtl: TXN_TTL,
  });
  const page = signInPage(txn, (await passkeys(env)).length > 0, await requester(env, authRequest));
  return new Response(page, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

async function passkeyOptions(request: Request, env: StewardEnv) {
  const body = await parse(request, OptionsBody);
  const txn = await readTxn(env, body.txn);
  const stored = await passkeys(env);
  const register = body.register || stored.length === 0;
  if (register && !(await setupCodeMatches(env, body.code)))
    throw new SignInError("That setup code is not right.", 403);
  const options = register
    ? await generateRegistrationOptions({
        rpName: "Your site",
        rpID: env.RP_ID,
        userName: USER_ID,
        userID: new TextEncoder().encode(USER_ID) as Uint8Array<ArrayBuffer>,
        attestationType: "none",
        excludeCredentials: stored.map((p) => ({ id: p.id })),
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      })
    : await generateAuthenticationOptions({
        rpID: env.RP_ID,
        userVerification: "required",
        allowCredentials: stored.map((p) => ({ id: p.id })),
      });
  const next: Txn = {
    authRequest: txn.authRequest,
    mode: register ? "register" : "authenticate",
    challenge: options.challenge,
  };
  await env.OAUTH_KV.put(`txn:${body.txn}`, JSON.stringify(next), { expirationTtl: TXN_TTL });
  return json({ options });
}

async function passkeyVerify(request: Request, env: StewardEnv) {
  const body = await parse(request, VerifyBody);
  const txn = await readTxn(env, body.txn);
  if (!txn.mode) throw new SignInError(EXPIRED, 400);
  await env.OAUTH_KV.delete(`txn:${body.txn}`);
  const stored = await passkeys(env);
  let passkeyId: string;
  if (txn.mode === "register") {
    const v = await verifyRegistrationResponse({
      response: body.response as unknown as RegistrationResponseJSON,
      expectedChallenge: txn.challenge,
      expectedOrigin: env.ORIGIN,
      expectedRPID: env.RP_ID,
    }).catch(() => null);
    if (!v?.verified || !v.registrationInfo)
      throw new SignInError("The passkey could not be verified. Try again.", 400);
    const c = v.registrationInfo.credential;
    passkeyId = c.id;
    stored.push({
      id: c.id,
      publicKey: b64(c.publicKey),
      counter: c.counter,
      transports: c.transports,
    });
  } else {
    const match = stored.find((p) => p.id === body.response.id);
    if (!match) throw new SignInError("That passkey is not registered for this site.", 403);
    const v = await verifyAuthenticationResponse({
      response: body.response as unknown as AuthenticationResponseJSON,
      expectedChallenge: txn.challenge,
      expectedOrigin: env.ORIGIN,
      expectedRPID: env.RP_ID,
      credential: { id: match.id, publicKey: unb64(match.publicKey), counter: match.counter },
    }).catch(() => null);
    if (!v?.verified) throw new SignInError("The passkey could not be verified. Try again.", 403);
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

export async function handleAuth(request: Request, env: StewardEnv): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const route =
    pathname === "/authorize" && request.method === "GET"
      ? authorizePage
      : pathname === "/passkey/options" && request.method === "POST"
        ? passkeyOptions
        : pathname === "/passkey/verify" && request.method === "POST"
          ? passkeyVerify
          : null;
  if (!route) return null;
  try {
    return await route(request, env);
  } catch (err) {
    if (err instanceof SignInError) return json({ error: err.message }, err.status);
    console.error(JSON.stringify({ msg: "sign-in failed", path: pathname, error: String(err) }));
    return json({ error: "Something went wrong signing in. Start again from the app." }, 500);
  }
}
