# Spikes

Each spike states its pass condition before it runs and its observed result after.
Account: personal Cloudflare account (id a1e2cf857e6d98ea25b6a3c6c70db18b).

## Spike 2: write a commit to Artifacts from inside a Worker

Pass condition: a deployed Worker clones an existing Artifacts repo's `main`
shallowly, commits a file to a new branch and to `main`, pushes both, and a
local `git clone` sees both commits with history intact.

Method: the Artifacts binding cannot read or write files inside a repo (docs,
"isomorphic-git" example). The Worker uses `isomorphic-git` 1.45.3 with an
in-memory file system and a write token from `repo.createToken("write", 600)`.
Code: `spikes/artifacts-write`.

Result, 7 Dec 2026: **pass**.

- Repo create plus first push of 60 files (about 240 KB): 2.5 s.
- Shallow clone, commit, push to a new branch: 0.73 s. Same to `main`: 0.54 to 0.60 s.
- Local `git clone` with a read token shows `origin/main` (three commits, linear)
  and `origin/preview-1`, 60 files.
- Two pushes to `main` at once: one wins, `main` stays linear, nothing is
  overwritten. The loser threw an uncaught exception (Cloudflare error 1101)
  rather than returning `push.ok = false`.

Consequences for the steward:

- Catch a rejected push explicitly, then re-clone, re-apply the edit and retry.
- Shallow clone (`depth: 1`) is enough for edits; history reads use the binding.

## Spike 3: the steward as a Claude app connector with passkey sign-in

Pass condition: on claude.ai (web) and in the Claude phone app, Hugh adds the
Worker's `/mcp` URL as a custom connector, the OAuth flow opens the Worker's
sign-in page, a passkey is created (first time, with a one-time setup code) or
used, and Claude then calls the `whoami` tool and gets `site-owner` back.

Method: one Worker, `@cloudflare/workers-oauth-provider` 1.4.0 `OAuthProvider`
(single-Worker form; the docs now recommend split authorization and resource
Workers, but the combined form is still supported), `createMcpHandler` from
`agents` 0.35.0 (stateless, no Durable Object), SimpleWebAuthn 14 for passkeys,
KV for OAuth state and the stored passkey. Code: `spikes/connector-passkey`.

Server-side result, 7 Dec 2026: `/mcp` without a token returns 401 with a
`resource_metadata` pointer; protected resource and authorization server
metadata are served with S256 PKCE; dynamic client registration works; the
sign-in page renders. **Claude app test: pending Hugh.**

## Spike 1: connect an Artifacts repo to Workers Builds by API, with preview URLs

Pass condition: a Worker connected to an Artifacts repo by REST API (not the
dashboard) builds and deploys on a push to `main`, and a push to another branch
produces a working preview URL.

Docs, 7 Dec 2026: the Builds API documents only the GitHub payload; Artifacts
connections are documented for the dashboard only. Build tokens can be listed
(`GET /builds/tokens`) but not created by API. The Builds API needs a user API
token; account-owned tokens get "Invalid token".

Method: two Artifacts repos with the same tiny Worker (`spike-build-site`,
`spike-build-api`). Hugh connects `spike-build-site` in the dashboard, which
creates a build token; its stored trigger shows the Artifacts payload shape; the
twin is then connected by API with that shape. Runner: `spikes/builds-api/cf.sh`.

## Spike 5: bump dependencies with no npm in a Worker

Pass condition: a commit that changes only an exact pin in `package.json` (no
lockfile in the repo) builds and deploys, and the deployed Worker reports the
new version, which its build script reads from `node_modules`.

Method: the spike site pins `wrangler` 4.170.0 with no lockfile; the test commit
bumps it to 4.171.0.
