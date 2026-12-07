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
