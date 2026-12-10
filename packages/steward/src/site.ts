import git, { TREE } from "isomorphic-git";
import { type Checkout, type GitRemote, PushRejected } from "./git/remote";
import type { Platform } from "./platform";

const MAIN = "main";
const AUTHOR = { name: "Site steward", email: "steward@homepage-kit.invalid" };
/** A lost push race is retried this many times in all (a product decision). */
const PUSH_ATTEMPTS = 5;
const BUSY = "The site is busy saving another change. Try again in a minute.";
/** Workers Builds lists builds for this long; an older commit's build has long finished. */
const BUILD_LISTING_MS = 90 * 24 * 60 * 60 * 1000;

export const TRAILER = {
  publish: "Steward-Publish",
  proposalCommit: "Steward-Proposal-Commit",
  liveVersion: "Steward-Live-Version",
  undoOf: "Steward-Undo-Of",
} as const;

/** A problem Claude should explain to the site owner, not a crash. */
export class SiteError extends Error {}

export class ConflictError extends SiteError {
  constructor(
    readonly paths: string[],
    why: string,
  ) {
    super(`${why} These files changed in both places: ${paths.join(", ")}.`);
  }
}

export type FileChange = { path: string; content?: string; delete?: boolean };
/** before and after are "mode:oid" keys, so a mode-only change counts as a change. */
type FileDiff = { path: string; before: string | null; after: string | null };
const SYMLINK_MODE = "120000";

export function cleanPath(input: string) {
  const parts = input
    .replace(/\\/g, "/")
    .split("/")
    .filter((p) => p && p !== ".");
  if (
    input.startsWith("/") ||
    parts.some((p) => p === "..") ||
    parts[0] === ".git" ||
    !parts.length
  )
    throw new SiteError(`"${input}" is not a file path inside the site.`);
  return parts.join("/");
}

async function head(co: Checkout) {
  return git.resolveRef({ ...co, ref: "HEAD" });
}

async function files(co: Checkout, commit: string) {
  const out = new Map<string, string>();
  await git.walk({
    ...co,
    trees: [TREE({ ref: commit })],
    map: async (path, [entry]) => {
      if (path !== "." && (await entry?.type()) === "blob")
        out.set(path, `${(await entry!.mode()).toString(8)}:${await entry!.oid()}`);
      return true;
    },
  });
  return out;
}

async function diff(co: Checkout, from: string, to: string): Promise<FileDiff[]> {
  const [a, b] = await Promise.all([files(co, from), files(co, to)]);
  const out: FileDiff[] = [];
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    const before = a.get(path) ?? null;
    const after = b.get(path) ?? null;
    if (before !== after) out.push({ path, before, after });
  }
  return out.sort((x, y) => x.path.localeCompare(y.path));
}

/**
 * Apply a file diff onto the checked-out branch. A file that has since changed to
 * something other than the diff's starting point is a conflict, and nothing is applied.
 */
async function applyDiff(co: Checkout, changes: FileDiff[], why: string) {
  const current = await files(co, await head(co));
  const conflicts = changes.filter((c) => {
    const now = current.get(c.path) ?? null;
    return now !== c.after && now !== c.before;
  });
  if (conflicts.length)
    throw new ConflictError(
      conflicts.map((c) => c.path),
      why,
    );
  // Deletions first, so a file can replace a folder of the same name and the reverse.
  const ordered = [...changes].sort((a, b) => Number(a.after !== null) - Number(b.after !== null));
  for (const c of ordered) {
    if ((current.get(c.path) ?? null) === c.after) continue;
    if (c.after === null) {
      await co.fs.unlink(`${co.dir}/${c.path}`);
      await git.remove({ ...co, filepath: c.path });
      await pruneEmptyFolders(co, c.path);
    } else {
      const [mode, oid] = c.after.split(":") as [string, string];
      const { blob } = await git.readBlob({ ...co, oid });
      const full = `${co.dir}/${c.path}`;
      if (mode === SYMLINK_MODE) {
        await co.fs.unlink(full).catch(() => {});
        await co.fs.symlink(new TextDecoder().decode(blob), full);
      } else {
        await co.fs.writeFile(full, blob, { mode: parseInt(mode, 8) });
      }
      // force: a tracked file can match .gitignore, and must still be restored.
      await git.add({ ...co, filepath: c.path, force: true });
    }
  }
}

/** Remove the folders a deleted file leaves empty, so a file can take their place. */
async function pruneEmptyFolders(co: Checkout, path: string) {
  const parts = path.split("/").slice(0, -1);
  while (parts.length) {
    const folder = `${co.dir}/${parts.join("/")}`;
    if ((await co.fs.readdir(folder)).length) return;
    await co.fs.rmdir(folder);
    parts.pop();
  }
}

async function writeChanges(co: Checkout, changes: FileChange[]) {
  for (const change of changes) {
    const path = cleanPath(change.path);
    const full = `${co.dir}/${path}`;
    if (change.delete) {
      const isFile = await co.fs.stat(full).then(
        (s) => !s.isDirectory(),
        () => false,
      );
      if (!isFile) throw new SiteError(`Cannot delete ${path}: there is no such file.`);
      await co.fs.unlink(full);
      await git.remove({ ...co, filepath: path });
    } else if (typeof change.content === "string") {
      await co.fs.writeFile(full, change.content);
      await git.add({ ...co, filepath: path, force: true });
    } else {
      throw new SiteError(`The change to ${path} needs either content or delete.`);
    }
  }
}

async function nothingStaged(co: Checkout) {
  const status = await git.statusMatrix({ ...co });
  return status.every(([, h, , s]) => h === 1 && s === 1);
}

async function commit(co: Checkout, message: string) {
  return git.commit({ ...co, message, author: AUTHOR });
}

function subject(message: string) {
  return message.split("\n")[0] ?? "";
}

export function trailers(message: string) {
  const out: Record<string, string> = {};
  for (const line of message.trim().split("\n").reverse()) {
    const m = /^([A-Za-z-]+): (.+)$/.exec(line);
    if (!m) break;
    out[m[1]!] = m[2]!;
  }
  return out;
}

async function requireClone(
  remote: GitRemote,
  branch: string,
  opts?: { depth?: number; checkout?: boolean },
) {
  const co = await remote.clone(branch, opts);
  if (!co) throw new SiteError(`The site has no ${branch} branch.`);
  return co;
}

/** Run one clone, change and push attempt, starting again when another writer wins the push. */
async function withPushRetry<T>(attempt: () => Promise<T>) {
  for (let i = 0; i < PUSH_ATTEMPTS; i++) {
    try {
      return await attempt();
    } catch (err) {
      if (!(err instanceof PushRejected)) throw err;
    }
  }
  throw new SiteError(BUSY);
}

function newProposalName() {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return `change-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function isProposal(branch: string) {
  return /^change-[0-9a-f]{6}$/.test(branch);
}

export async function listFiles(remote: GitRemote, ref = MAIN) {
  const co = await requireClone(remote, ref, { depth: 1, checkout: false });
  return [...(await files(co, await head(co))).keys()].sort();
}

export async function readFile(remote: GitRemote, path: string, ref = MAIN) {
  const co = await requireClone(remote, ref, { depth: 1, checkout: false });
  const filepath = cleanPath(path);
  const blob = await git
    .readBlob({ ...co, oid: await head(co), filepath })
    .then((r) => r.blob)
    .catch(() => {
      throw new SiteError(`There is no file ${filepath} on ${ref}.`);
    });
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(blob);
  } catch {
    throw new SiteError(`${filepath} is not a text file, so it cannot be shown as text.`);
  }
}

/**
 * A proposal is a branch holding exactly one commit on top of main. Revising it
 * replays its changes onto the current main, adds the new ones and replaces the branch.
 * The returned version names that exact commit: publish requires it, so what goes live
 * is what the owner previewed.
 */
export async function proposeChange(
  remote: GitRemote,
  input: { summary: string; changes: FileChange[]; proposal?: string },
) {
  const name = input.proposal ?? newProposalName();
  if (!isProposal(name)) throw new SiteError(`"${name}" is not a proposal name.`);
  const co = await requireClone(remote, MAIN, { depth: 1 });
  const base = await head(co);
  if (input.proposal) {
    const previous = await remote.fetch(co, name, 2);
    if (!previous) throw new SiteError(`There is no open proposal called ${name}.`);
    const { commit: prev } = await git.readCommit({ ...co, oid: previous });
    await applyDiff(
      co,
      await diff(co, prev.parent[0]!, previous),
      `The site changed since ${name} was made. Start a new proposal instead.`,
    );
  }
  await writeChanges(co, input.changes);
  if (await nothingStaged(co))
    throw new SiteError(
      "Those changes are the same as the live site, so there is nothing to propose.",
    );
  const sha = await commit(co, input.summary.trim());
  // A revision replaces the branch, so it needs force. A new name must not overwrite an
  // existing proposal, so it does not.
  await remote.push(co, sha, name, { force: Boolean(input.proposal) }).catch((err) => {
    if (err instanceof PushRejected && !input.proposal)
      throw new SiteError("That proposal name was taken. Propose the change again.");
    throw err;
  });
  return { proposal: name, version: sha.slice(0, 7), commit: sha, base };
}

/**
 * The live Worker version, recorded only when it is known to contain main as it stands.
 * Until main's last build has succeeded, the deployed version predates it, and an
 * instant rollback to it would also hide that earlier publish.
 */
async function settledLiveVersion(co: Checkout, platform: Platform, mainHead: string) {
  const build = await platform.buildFor(mainHead);
  if (build && build.outcome !== "success") return null;
  if (!build) {
    const { commit: c } = await git.readCommit({ ...co, oid: mainHead });
    if (Date.now() - c.committer.timestamp * 1000 < BUILD_LISTING_MS) return null;
  }
  return platform.liveVersion();
}

export async function publishChange(
  remote: GitRemote,
  platform: Platform,
  input: { proposal: string; version: string },
) {
  if (!isProposal(input.proposal))
    throw new SiteError(`"${input.proposal}" is not a proposal name.`);
  return withPushRetry(async () => {
    const co = await requireClone(remote, MAIN, { depth: 1 });
    const mainHead = await head(co);
    const proposalHead = await remote.fetch(co, input.proposal, 2);
    if (!proposalHead) throw new SiteError(`There is no open proposal called ${input.proposal}.`);
    if (input.version.length < 7 || !proposalHead.startsWith(input.version))
      throw new SiteError(
        `${input.proposal} changed since version ${input.version} was previewed. Show the owner the latest preview before publishing.`,
      );
    const build = await platform.buildFor(proposalHead);
    if (!build || !build.outcome)
      throw new SiteError(
        `The preview of ${input.proposal} is still building. Publish once it is ready.`,
      );
    if (build.outcome !== "success")
      throw new SiteError(
        `The preview of ${input.proposal} did not build (${build.outcome}), so it cannot go live. build_log shows why.`,
      );
    const { commit: proposed } = await git.readCommit({ ...co, oid: proposalHead });
    const changes = await diff(co, proposed.parent[0]!, proposalHead);
    if (!changes.length) throw new SiteError(`${input.proposal} has no changes to publish.`);
    await applyDiff(
      co,
      changes,
      `The live site changed since ${input.proposal} was made. Revise the proposal so it starts from the current site.`,
    );
    if (await nothingStaged(co)) {
      await remote.deleteBranch(input.proposal).catch(() => {});
      throw new SiteError(`${input.proposal} is already live.`);
    }
    const liveVersion = await settledLiveVersion(co, platform, mainHead);
    const summary = subject(proposed.message);
    const sha = await commit(
      co,
      [
        `Publish: ${summary}`,
        "",
        `${TRAILER.publish}: ${input.proposal}`,
        `${TRAILER.proposalCommit}: ${proposalHead}`,
        ...(liveVersion ? [`${TRAILER.liveVersion}: ${liveVersion}`] : []),
      ].join("\n"),
    );
    await remote.push(co, sha, MAIN);
    let branchDeleted = true;
    await remote.deleteBranch(input.proposal).catch((err) => {
      branchDeleted = false;
      console.error(JSON.stringify({ msg: "delete proposal branch failed", error: String(err) }));
    });
    return {
      commit: sha,
      summary,
      files: changes.map((c) => c.path),
      liveVersionBefore: liveVersion,
      branchDeleted,
    };
  });
}

/** Undo the newest publish that has not been undone yet. */
export async function undoPublish(remote: GitRemote, platform: Platform) {
  return withPushRetry(async () => {
    const co = await requireClone(remote, MAIN);
    const log = await git.log({ ...co, ref: MAIN });
    const undone = new Set<string>();
    const target = log.find((entry) => {
      const t = trailers(entry.commit.message);
      if (t[TRAILER.undoOf]) undone.add(t[TRAILER.undoOf]!);
      return Boolean(t[TRAILER.publish]) && !undone.has(entry.oid);
    });
    if (!target) throw new SiteError("There is no publish left to undo.");
    const parent = target.commit.parent[0];
    if (!parent) throw new SiteError("That publish has no earlier version to go back to.");
    const what = subject(target.commit.message).replace(/^Publish: /, "");
    await applyDiff(
      co,
      await diff(co, target.oid, parent),
      `The site was edited after "${what}" was published, so it cannot be undone automatically.`,
    );
    const sha = await commit(co, `Undo: ${what}\n\n${TRAILER.undoOf}: ${target.oid}`);
    // Only the newest publish can be undone instantly: rolling the Worker back past a later
    // publish would hide that one too. Otherwise the rebuild of `sha` restores the site.
    const version = trailers(target.commit.message)[TRAILER.liveVersion];
    const instant = log[0]?.oid === target.oid && Boolean(version);
    const liveBeforePush = instant ? await platform.liveVersion() : null;
    await remote.push(co, sha, MAIN);
    let rolledBack = false;
    let rollbackError: string | null = null;
    if (instant) {
      try {
        // Skip when anything deployed since the push: a newer deployment wins.
        if ((await platform.liveVersion()) === liveBeforePush) {
          await platform.cancelBuildFor(target.oid);
          await platform.rollback(version!, `Undo: ${what}`);
          rolledBack = (await platform.liveVersion()) === version;
        }
      } catch (err) {
        rollbackError = String(err);
      }
    }
    return { undone: what, publishCommit: target.oid, commit: sha, rolledBack, rollbackError };
  });
}

export async function history(remote: GitRemote, limit?: number) {
  const co = await requireClone(remote, MAIN, { depth: limit, checkout: false });
  const log = await git.log({ ...co, ref: MAIN, depth: limit });
  return log.map((entry) => {
    const t = trailers(entry.commit.message);
    return {
      commit: entry.oid,
      when: new Date(entry.commit.author.timestamp * 1000).toISOString(),
      what: subject(entry.commit.message),
      kind: t[TRAILER.publish] ? "publish" : t[TRAILER.undoOf] ? "undo" : "edit",
    };
  });
}

export async function openProposals(remote: GitRemote) {
  return (await remote.listBranches()).filter((b) => isProposal(b.name));
}
