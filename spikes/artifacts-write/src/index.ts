import git from "isomorphic-git";
import http from "isomorphic-git/http/web";
import { MemoryFS } from "./memory-fs";

interface Env {
  ARTIFACTS: Artifacts;
  SPIKE_SECRET: string;
  ACCOUNT_ID: string;
}

const REPO = "spike-site";
const DIR = "/repo";
const AUTHOR = { name: "homepage-kit spike", email: "spike@homepage-kit.invalid" };

function remoteUrl(env: Env) {
  return `https://${env.ACCOUNT_ID}.artifacts.cloudflare.net/git/default/${REPO}.git`;
}

async function writeToken(env: Env) {
  using repo = await env.ARTIFACTS.get(REPO);
  const token = await repo.createToken("write", 600);
  const value =
    typeof token === "string"
      ? token
      : ((token as { plaintext?: string; token?: string }).plaintext ??
        (token as { token?: string }).token ??
        "");
  return value.split("?expires=")[0] ?? "";
}

function timer() {
  const start = Date.now();
  const marks: Record<string, number> = {};
  let last = start;
  return {
    mark(name: string) {
      const now = Date.now();
      marks[name] = now - last;
      last = now;
    },
    done() {
      return { ...marks, total: Date.now() - start };
    },
  };
}

async function setup(env: Env) {
  const t = timer();
  const existing = await env.ARTIFACTS.list({ limit: 100 });
  if (existing.repos.some((r) => r.name === REPO)) {
    return { created: false, note: "repo already exists" };
  }
  const created = await env.ARTIFACTS.create(REPO, { setDefaultBranch: "main" });
  t.mark("create");
  const fs = new MemoryFS();
  await git.init({ fs, dir: DIR, defaultBranch: "main" });
  // A site-sized tree: 60 source files of about 4 KB each.
  for (let i = 0; i < 60; i++) {
    const path = `src/content/page-${i}.md`;
    await fs.promises.writeFile(
      `${DIR}/${path}`,
      `# Page ${i}\n\n${"Lorem ipsum dolor sit amet. ".repeat(140)}\n`,
    );
    await git.add({ fs, dir: DIR, filepath: path });
  }
  t.mark("write");
  const sha = await git.commit({ fs, dir: DIR, message: "Initial site", author: AUTHOR });
  const secret = created.token.split("?expires=")[0] ?? "";
  await git.push({
    fs,
    http,
    dir: DIR,
    url: created.remote,
    ref: "main",
    onAuth: () => ({ username: "x", password: secret }),
  });
  t.mark("push");
  return { created: true, remote: created.remote, sha, ms: t.done() };
}

async function commitTo(env: Env, branch: string) {
  const t = timer();
  const password = await writeToken(env);
  const onAuth = () => ({ username: "x", password });
  t.mark("token");
  const fs = new MemoryFS();
  await git.clone({
    fs,
    http,
    dir: DIR,
    url: remoteUrl(env),
    ref: "main",
    singleBranch: true,
    depth: 1,
    onAuth,
  });
  t.mark("clone");
  if (branch !== "main") await git.branch({ fs, dir: DIR, ref: branch, checkout: true });
  const path = "src/content/page-3.md";
  const stamp = new Date().toISOString();
  await fs.promises.writeFile(`${DIR}/${path}`, `# Page 3 edited ${stamp}\n`);
  await git.add({ fs, dir: DIR, filepath: path });
  const sha = await git.commit({
    fs,
    dir: DIR,
    message: `Edit page 3 on ${branch} at ${stamp}`,
    author: AUTHOR,
  });
  t.mark("commit");
  const push = await git.push({
    fs,
    http,
    dir: DIR,
    url: remoteUrl(env),
    ref: branch,
    remoteRef: branch,
    onAuth,
  });
  t.mark("push");
  return { branch, sha, pushOk: push.ok, pushError: push.error ?? null, ms: t.done() };
}

export default {
  async fetch(request, env) {
    if (request.headers.get("authorization") !== `Bearer ${env.SPIKE_SECRET}`) {
      return new Response("Not found", { status: 404 });
    }
    const url = new URL(request.url);
    try {
      if (request.method === "POST" && url.pathname === "/setup")
        return Response.json(await setup(env));
      if (request.method === "POST" && url.pathname === "/read-token") {
        using repo = await env.ARTIFACTS.get(REPO);
        return Response.json({ token: await repo.createToken("read", 300) });
      }
      if (request.method === "POST" && url.pathname === "/commit") {
        return Response.json(await commitTo(env, url.searchParams.get("branch") ?? "main"));
      }
      return new Response("Not found", { status: 404 });
    } catch (err) {
      const e = err as Error;
      return Response.json(
        { error: e.message, stack: e.stack?.split("\n").slice(0, 6) },
        { status: 500 },
      );
    }
  },
} satisfies ExportedHandler<Env>;
