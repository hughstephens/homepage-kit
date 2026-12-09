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
sign-in page renders.

Claude app result, 9 Dec 2026: **pass on the web.** Hugh added the connector on
claude.ai, created a passkey with the setup code, and Claude's `whoami` call
returned the signed-in user. KV afterwards held the passkey, one grant and one
access token. Phone app: UNCONFIRMED (Hugh reported "whoami worked fine" without
naming the phone).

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

Findings, 9 Dec 2026:

- The dashboard stores an Artifacts connection as `git_repository.provider_type:
"cloudflare_artifacts"`, `provider_account_id` and `provider_account_name` set
  to the Artifacts namespace (`default`), `repo_id` set to the Artifacts repo's
  internal id (from `wrangler artifacts repos get --json`), `repo_name` the repo name.
- Without `build_token_uuid` the create call fails with 12002 "Invalid request body".
- `POST /builds/workers` with that shape and the dashboard-made build token
  succeeds. A push to `main` then built and deployed the twin Worker; its live
  response shows `"via": "api-connected build"`. **Production half: pass.**
- A build token is per account, so `create-site` needs one dashboard step per
  friend (connect the first Worker) or an existing build token to reuse.
- `GET /builds/workers/{tag}` shows `previews_enabled: true` and the preview
  deploy command for both Workers (API and dashboard alike). The triggers list
  shows only the `main` trigger for both.
- Branch pushes started **no** preview build on either Worker, including the
  one Hugh connected and set up for previews in the dashboard (waited 8 to 10
  minutes, distinct commits). `previews_enabled: true` alone does nothing.
- Adding a second trigger by API fixes it: `POST /builds/triggers` with the
  Worker's `external_script_id`, the `repo_connection_uuid` and
  `build_token_uuid` from the existing trigger, `branch_includes: ["*"]`,
  `branch_excludes: ["main"]`, deploy command `npx wrangler preview`. The next
  branch push built within a minute.
- That build failed until the site's `wrangler.jsonc` had a `previews` block
  (`"previews": {}`); `wrangler preview` requires it.
- With both in place, a push to `preview-1` built and published
  `https://preview-1-spike-build-api.hughstephens.workers.dev` (pattern
  `<branch>-<worker>.<subdomain>.workers.dev`), serving the branch build while
  production kept serving `main`. **Preview half: pass.**

Result: **pass**, with three requirements for `create-site` and the template:
a build token made once in the dashboard per account (the API cannot create
one), an explicit preview trigger created by API, and `"previews": {}` in the
site's Wrangler config. Preview URLs are public unless access controls are
added; fine for a friend's draft pages, but worth a line in the site guide.

## Spike 5: bump dependencies with no npm in a Worker

Pass condition: a commit that changes only an exact pin in `package.json` (no
lockfile in the repo) builds and deploys, and the deployed Worker reports the
new version, which its build script reads from `node_modules`.

Method: the spike site pins `wrangler` 4.170.0 with no lockfile; the test commit
bumps it to 4.171.0.

Result, 9 Dec 2026: **pass.** On `spike-build-site` (dashboard-connected), a
commit changing only `"wrangler": "4.170.0"` to `"4.171.0"` in `package.json`,
with no lockfile in the repo, was pushed at 06:36:45 UTC. The build ran at
06:36:59 and the live Worker answered `"wrangler":"4.171.0"` within 45 seconds
of the push. Workers Builds installs without a frozen lockfile when none is
committed (the build log shows it detects bun and runs `bun install`; dependency
caching is skipped without a lockfile, so installs are uncached), so the steward's updater only has to edit exact pins; no npm is
needed in the Worker. Trade-off: unpinned transitive dependencies can change
between builds, which the smoke check and visual comparison must catch.
