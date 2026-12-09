import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { ContentError, loadContent } from "./content";

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Build step for a site repo: validate content/ and write it as JSON for the Worker.
 * On Workers Builds, any branch other than main is a preview and keeps drafts.
 */
export function buildSite(root: string, out = join(root, "src/generated/content.json")) {
  const files = new Map(
    walk(join(root, "content")).map((path) => [
      relative(root, path).split("\\").join("/"),
      readFileSync(path, "utf8"),
    ]),
  );
  const branch = process.env.WORKERS_CI_BRANCH;
  const includeDrafts = branch ? branch !== "main" : process.env.SITE_PREVIEW === "1";
  try {
    const content = loadContent(files, {
      includeDrafts,
      themeCss: existsSync(join(root, "public/theme.css")),
    });
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(content));
    console.log(
      `Built ${content.pages.length} page(s) and ${content.posts.length} post(s)${includeDrafts ? " with drafts (preview)" : ""}.`,
    );
  } catch (err) {
    if (err instanceof ContentError) {
      console.error(err.message);
      process.exit(1);
    }
    throw err;
  }
}
