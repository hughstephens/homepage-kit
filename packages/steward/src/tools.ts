import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { StewardEnv } from "./auth";
import { ArtifactsRemote, type GitRemote } from "./git/remote";
import { CloudflarePlatform, type Platform } from "./platform";
import {
  SiteError,
  history,
  listFiles,
  openProposals,
  proposeChange,
  publishChange,
  readFile,
  undoPublish,
} from "./site";

const INSTRUCTIONS = `This connector looks after one person's website. Call site_guide before anything else in a conversation: it explains how this site is built and how to make changes safely.`;

const HOW_TO_WORK = `How to change this site:
- Never change the live site directly. Every change starts with propose_change, which builds a private preview.
- Give the owner the preview link and ask them to look. Publish with publish_change only after they say yes.
- A preview takes about a minute to build. Use site_status to see when it is ready, and build_log if a build failed.
- To change a proposal, call propose_change again with the same proposal name.
- undo_publish takes back the newest publish. Use it straight away if the owner is unhappy with what went live.
- Explain things in plain words. The owner is not technical: do not mention branches, commits or Git.`;

async function artifactsToken(env: StewardEnv) {
  using repo = await env.ARTIFACTS.get(env.SITE_REPO);
  const token: unknown = await repo.createToken("write", 900);
  const value =
    typeof token === "string"
      ? token
      : ((token as { plaintext?: string; token?: string }).plaintext ??
        (token as { token?: string }).token);
  if (!value) throw new Error("Artifacts did not return a repo token.");
  return value.split("?expires=")[0]!;
}

function makeRemote(env: StewardEnv): GitRemote {
  let token: Promise<string> | null = null;
  return new ArtifactsRemote(
    `https://${env.ACCOUNT_ID}.artifacts.cloudflare.net/git/default/${env.SITE_REPO}.git`,
    () => (token ??= artifactsToken(env)),
  );
}

function makePlatform(env: StewardEnv): Platform {
  return new CloudflarePlatform(
    env.ACCOUNT_ID,
    env.CF_API_TOKEN,
    env.SITE_WORKER,
    env.SITE_WORKER_TAG,
  );
}

function previewUrl(env: StewardEnv, proposal: string) {
  return `https://${proposal}-${env.SITE_WORKER}.${env.WORKERS_DEV_SUBDOMAIN}.workers.dev`;
}

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

async function run(name: string, fn: () => Promise<unknown>): Promise<ToolResult> {
  try {
    const result = await fn();
    const text = typeof result === "string" ? result : JSON.stringify(result, null, 1);
    return { content: [{ type: "text", text }] };
  } catch (err) {
    if (err instanceof SiteError)
      return { content: [{ type: "text", text: err.message }], isError: true };
    console.error(
      JSON.stringify({
        msg: "tool failed",
        tool: name,
        error: String(err),
        stack: (err as Error)?.stack,
      }),
    );
    return {
      content: [{ type: "text", text: `Something went wrong in ${name}: ${String(err)}` }],
      isError: true,
    };
  }
}

const proposalName = z
  .string()
  .regex(/^change-[0-9a-f]{6}$/)
  .describe("A proposal name such as change-1a2b3c");

export function createServer(env: StewardEnv) {
  const remote = makeRemote(env);
  const platform = makePlatform(env);
  const server = new McpServer(
    { name: "site-steward", version: "0.1.0" },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "site_guide",
    {
      description:
        "Read first. How this website is built, where things live and how to change it safely.",
      annotations: { readOnlyHint: true },
    },
    () =>
      run("site_guide", async () => {
        const guide = await readFile(remote, "SITE_GUIDE.md").catch((err) => {
          if (err instanceof SiteError) return "This site has no SITE_GUIDE.md yet.";
          throw err;
        });
        return `${HOW_TO_WORK}\n\nLive site: ${env.SITE_URL}\n\n${guide}`;
      }),
  );

  server.registerTool(
    "site_status",
    {
      description:
        "What is live now, whether the latest publish has finished building, and the open proposals with their preview links and build state.",
      annotations: { readOnlyHint: true },
    },
    () =>
      run("site_status", async () => {
        const branches = await remote.listBranches();
        const main = branches.find((b) => b.name === "main");
        const describe = async (commit: string) => {
          const build = await platform.buildFor(commit);
          if (!build) return "no build found yet";
          return build.outcome ?? build.status;
        };
        return {
          liveSite: env.SITE_URL,
          latestPublishBuild: main ? await describe(main.commit) : "no main branch",
          proposals: await Promise.all(
            (await openProposals(remote)).map(async (p) => ({
              proposal: p.name,
              preview: previewUrl(env, p.name),
              build: await describe(p.commit),
            })),
          ),
        };
      }),
  );

  server.registerTool(
    "list_files",
    {
      description: "List the site's files, live or in a proposal.",
      inputSchema: z.object({
        folder: z
          .string()
          .optional()
          .describe("Only list files under this folder, such as content/"),
        proposal: proposalName.optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ folder, proposal }) =>
      run("list_files", async () => {
        const all = await listFiles(remote, proposal ?? "main");
        const prefix = folder?.replace(/^\/+/, "");
        return (prefix ? all.filter((f) => f.startsWith(prefix)) : all).join("\n");
      }),
  );

  server.registerTool(
    "read_file",
    {
      description: "Read one file of the site, live or in a proposal.",
      inputSchema: z.object({ path: z.string(), proposal: proposalName.optional() }),
      annotations: { readOnlyHint: true },
    },
    ({ path, proposal }) => run("read_file", () => readFile(remote, path, proposal ?? "main")),
  );

  server.registerTool(
    "propose_change",
    {
      description:
        "Make a change as a private preview. Nothing goes live. Returns the preview link to show the owner. Pass an existing proposal name to add to that proposal instead of starting a new one.",
      inputSchema: z.object({
        summary: z.string().min(3).describe("One plain sentence saying what the change does"),
        changes: z
          .array(
            z.object({
              path: z.string(),
              content: z.string().optional().describe("The whole new file content"),
              delete: z.boolean().optional().describe("True to delete the file"),
            }),
          )
          .min(1),
        proposal: proposalName.optional(),
      }),
    },
    (input) =>
      run("propose_change", async () => {
        const result = await proposeChange(remote, input);
        return {
          proposal: result.proposal,
          preview: previewUrl(env, result.proposal),
          note: "The preview is building and is usually ready in about a minute. Check with site_status.",
        };
      }),
  );

  server.registerTool(
    "build_log",
    {
      description:
        "The build output for a proposal, or for the latest publish when no proposal is given. Use it when a build failed.",
      inputSchema: z.object({ proposal: proposalName.optional() }),
      annotations: { readOnlyHint: true },
    },
    ({ proposal }) =>
      run("build_log", async () => {
        const branch = (await remote.listBranches()).find((b) => b.name === (proposal ?? "main"));
        if (!branch) throw new SiteError(`There is no ${proposal ?? "live"} version to look at.`);
        const build = await platform.buildFor(branch.commit);
        if (!build)
          throw new SiteError("No build has started for it yet. Try again in a few seconds.");
        return `Build ${build.outcome ?? build.status}\n\n${await platform.buildLog(build.id)}`;
      }),
  );

  server.registerTool(
    "publish_change",
    {
      description:
        "Put a proposal live. Only after the owner has looked at the preview and said yes.",
      inputSchema: z.object({ proposal: proposalName }),
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    ({ proposal }) =>
      run("publish_change", async () => {
        const result = await publishChange(remote, platform, { proposal });
        return {
          published: result.summary,
          files: result.files,
          note: "The live site rebuilds now and shows the change in about a minute. site_status shows progress.",
          ...(result.liveVersionBefore
            ? {}
            : {
                warning:
                  "The current live version could not be recorded, so an undo will take about a minute instead of being instant.",
              }),
        };
      }),
  );

  server.registerTool(
    "undo_publish",
    {
      description: "Take back the newest publish. Call again to take back the one before it.",
      annotations: { destructiveHint: true },
    },
    () =>
      run("undo_publish", async () => {
        const result = await undoPublish(remote, platform);
        return {
          undone: result.undone,
          live: result.rolledBack
            ? "The live site is already back to how it was."
            : "The live site goes back once the rebuild finishes, in about a minute.",
          ...(result.rollbackError ? { rollbackError: result.rollbackError } : {}),
        };
      }),
  );

  server.registerTool(
    "history",
    {
      description: "Recent changes to the live site, newest first.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(100).optional() }),
      annotations: { readOnlyHint: true },
    },
    ({ limit }) => run("history", () => history(remote, limit ?? 20)),
  );

  return server;
}
