import git from "isomorphic-git";
import { MemoryFS } from "../src/git/memory-fs";
import { type Checkout, DIR, type GitRemote, PushRejected } from "../src/git/remote";
import type { Build, Platform } from "../src/platform";

const AUTHOR = { name: "test", email: "test@example.invalid" };

async function copyObjects(from: MemoryFS, to: MemoryFS, dir = `${DIR}/.git/objects`) {
  for (const name of await from.readdir(dir)) {
    const path = `${dir}/${name}`;
    if ((await from.stat(path)).isDirectory()) await copyObjects(from, to, path);
    else if (
      !(await to.stat(path).then(
        () => true,
        () => false,
      ))
    )
      await to.writeFile(path, (await from.readFile(path)) as Uint8Array);
  }
}

/** An in-memory Git server: real isomorphic-git repos, refs updated like a server would. */
export class FakeRemote implements GitRemote {
  origin = new MemoryFS();
  /** Runs once, just before the next push lands, to simulate another writer winning a race. */
  beforeNextPush: (() => Promise<void>) | null = null;

  private get repo() {
    return { fs: this.origin, dir: DIR };
  }

  static async create(files: Record<string, string>) {
    const remote = new FakeRemote();
    await git.init({ ...remote.repo, defaultBranch: "main" });
    for (const [path, content] of Object.entries(files)) {
      await remote.origin.writeFile(`${DIR}/${path}`, content);
      await git.add({ ...remote.repo, filepath: path });
    }
    await git.commit({ ...remote.repo, message: "Initial site", author: AUTHOR });
    return remote;
  }

  /** Commit straight onto a branch of the server, as another writer would. */
  async commitOnOrigin(branch: string, files: Record<string, string | null>, message: string) {
    const work = await this.clone(branch);
    if (!work) throw new Error(`no branch ${branch}`);
    for (const [path, content] of Object.entries(files)) {
      if (content === null) {
        await work.fs.unlink(`${DIR}/${path}`);
        await git.remove({ ...work, filepath: path });
      } else {
        await work.fs.writeFile(`${DIR}/${path}`, content);
        await git.add({ ...work, filepath: path });
      }
    }
    const sha = await git.commit({ ...work, message, author: AUTHOR });
    await copyObjects(work.fs, this.origin);
    await git.writeRef({ ...this.repo, ref: `refs/heads/${branch}`, value: sha, force: true });
    return sha;
  }

  async resolve(branch: string) {
    return git.resolveRef({ ...this.repo, ref: `refs/heads/${branch}` }).catch(() => null);
  }

  async fileAt(branch: string, path: string) {
    const oid = await this.resolve(branch);
    if (!oid) return null;
    return git
      .readBlob({ ...this.repo, oid, filepath: path })
      .then(({ blob }) => new TextDecoder().decode(blob))
      .catch(() => null);
  }

  async message(oid: string) {
    return (await git.readCommit({ ...this.repo, oid })).commit.message;
  }

  async clone(branch: string): Promise<Checkout | null> {
    // Always a full copy: depth and checkout options do not change what the code under test sees.
    if (!(await this.resolve(branch))) return null;
    const co = { fs: this.origin.copy(), dir: DIR };
    // Start from an empty working tree, as a real clone does.
    for (const name of await co.fs.readdir(DIR)) {
      if (name === ".git") continue;
      const path = `${DIR}/${name}`;
      if ((await co.fs.stat(path)).isDirectory()) await co.fs.rmdir(path, { recursive: true });
      else await co.fs.unlink(path);
    }
    await co.fs.unlink(`${DIR}/.git/index`).catch(() => {});
    await git.checkout({ ...co, ref: branch, force: true });
    return co;
  }

  async fetch(co: Checkout, branch: string) {
    const oid = await this.resolve(branch);
    if (oid) await copyObjects(this.origin, co.fs);
    return oid;
  }

  async push(co: Checkout, commit: string, branch: string, opts: { force?: boolean } = {}) {
    const hook = this.beforeNextPush;
    this.beforeNextPush = null;
    if (hook) await hook();
    const old = await this.resolve(branch);
    if (old && old !== commit && !opts.force) {
      await copyObjects(this.origin, co.fs);
      const ff = await git.isDescendent({ ...co, oid: commit, ancestor: old, depth: -1 });
      if (!ff) throw new PushRejected(`${branch} moved on`);
    }
    await copyObjects(co.fs, this.origin);
    await git.writeRef({ ...this.repo, ref: `refs/heads/${branch}`, value: commit, force: true });
  }

  async deleteBranch(branch: string) {
    await git.deleteRef({ ...this.repo, ref: `refs/heads/${branch}` });
  }

  async listBranches() {
    const names = await git.listBranches({ ...this.repo });
    return Promise.all(names.map(async (name) => ({ name, commit: (await this.resolve(name))! })));
  }
}

export class FakePlatform implements Platform {
  live: string | null = "version-1";
  builds = new Map<string, Build>();
  rollbacks: { versionId: string; message: string }[] = [];
  cancelled: string[] = [];

  /** Record a build of this commit; outcome null means it is still running. */
  built(commit: string, outcome: string | null = "success") {
    this.builds.set(commit, {
      id: `build-${commit.slice(0, 7)}`,
      branch: null,
      commit,
      status: outcome ? "stopped" : "running",
      outcome,
      createdOn: null,
    });
  }

  async liveVersion() {
    return this.live;
  }
  async rollback(versionId: string, message: string) {
    this.rollbacks.push({ versionId, message });
    this.live = versionId;
  }
  async recentBuilds() {
    return [...this.builds.values()];
  }
  async buildFor(commit: string): Promise<Build | null> {
    return this.builds.get(commit) ?? null;
  }
  async buildLog() {
    return "";
  }
  async cancelBuildFor(commit: string) {
    this.cancelled.push(commit);
  }
}
