import git from "isomorphic-git";
import http from "isomorphic-git/http/web";
import { MemoryFS } from "./memory-fs";

export const DIR = "/repo";

export type Checkout = { fs: MemoryFS; dir: string };

/** The push lost a race: the branch moved on the server. Start again from a fresh clone. */
export class PushRejected extends Error {}

export interface GitRemote {
  /**
   * Clone one branch. Omit depth for full history. Pass checkout false when only Git
   * objects are read. Returns null when the branch does not exist.
   */
  clone(branch: string, opts?: { depth?: number; checkout?: boolean }): Promise<Checkout | null>;
  /** Fetch a branch into the checkout and return its head commit, or null when it does not exist. */
  fetch(co: Checkout, branch: string, depth?: number): Promise<string | null>;
  /** Push a local commit to a branch. Throws PushRejected when the server refuses a non fast-forward. */
  push(co: Checkout, commit: string, branch: string, opts?: { force?: boolean }): Promise<void>;
  deleteBranch(branch: string): Promise<void>;
  listBranches(): Promise<{ name: string; commit: string }[]>;
}

type Auth = () => Promise<string>;

/** A Cloudflare Artifacts repo, reached over Git HTTP with a short-lived repo token. */
export class ArtifactsRemote implements GitRemote {
  constructor(
    private url: string,
    private token: Auth,
  ) {}

  private async onAuth() {
    const password = await this.token();
    return () => ({ username: "x", password });
  }

  async clone(branch: string, opts: { depth?: number; checkout?: boolean } = {}) {
    const fs = new MemoryFS();
    try {
      await git.clone({
        fs,
        http,
        dir: DIR,
        url: this.url,
        ref: branch,
        singleBranch: true,
        depth: opts.depth,
        noCheckout: opts.checkout === false,
        onAuth: await this.onAuth(),
      });
    } catch (err) {
      if (isMissingRef(err)) return null;
      throw err;
    }
    return { fs, dir: DIR };
  }

  async fetch(co: Checkout, branch: string, depth?: number) {
    try {
      const res = await git.fetch({
        ...co,
        http,
        url: this.url,
        ref: branch,
        singleBranch: true,
        depth,
        tags: false,
        onAuth: await this.onAuth(),
      });
      return res.fetchHead ?? null;
    } catch (err) {
      if (isMissingRef(err)) return null;
      throw err;
    }
  }

  async push(co: Checkout, commit: string, branch: string, opts: { force?: boolean } = {}) {
    const local = `refs/heads/steward-push-${branch}`;
    await git.writeRef({ ...co, ref: local, value: commit, force: true });
    let res;
    try {
      res = await git.push({
        ...co,
        http,
        url: this.url,
        ref: local,
        remoteRef: `refs/heads/${branch}`,
        force: opts.force,
        onAuth: await this.onAuth(),
      });
    } catch (err) {
      // Artifacts can report a lost race as a thrown error, not only as ok=false.
      if (isRejection(err)) throw new PushRejected(String(err));
      throw err;
    }
    if (!res.ok) {
      const detail = JSON.stringify(res.refs);
      if (/non-fast-forward|fetch first/i.test(detail)) throw new PushRejected(detail);
      throw new Error(`Push to ${branch} failed: ${res.error ?? detail}`);
    }
  }

  async deleteBranch(branch: string) {
    const fs = new MemoryFS();
    await git.init({ fs, dir: DIR });
    // push() resolves a local ref name even when deleting, so give it one.
    const local = `refs/heads/${branch}`;
    await git.writeRef({ fs, dir: DIR, ref: local, value: "0".repeat(40), force: true });
    await git.push({
      fs,
      dir: DIR,
      http,
      url: this.url,
      ref: local,
      remoteRef: local,
      delete: true,
      onAuth: await this.onAuth(),
    });
  }

  async listBranches() {
    const refs = await git.listServerRefs({
      http,
      url: this.url,
      prefix: "refs/heads/",
      onAuth: await this.onAuth(),
    });
    return refs.map((r) => ({ name: r.ref.replace(/^refs\/heads\//, ""), commit: r.oid }));
  }
}

function isMissingRef(err: unknown) {
  return (err as { code?: string })?.code === "NotFoundError";
}

function isRejection(err: unknown) {
  const e = err as { code?: string; message?: string };
  return (
    e?.code === "PushRejectedError" ||
    /non-fast-forward|fetch first|failed to update ref/i.test(e?.message ?? "")
  );
}
