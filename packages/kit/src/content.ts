import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import { markdown } from "./markdown";
import {
  Page,
  type PageEntry,
  type Post,
  PostMeta,
  type Redirect,
  Redirects,
  type Section,
  SiteConfig,
  type SiteContent,
} from "./schema";

/** Every problem found in the content, each naming its file, so the owner can fix it. */
export class ContentError extends Error {
  constructor(readonly problems: string[]) {
    super(`The site content has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SITE_FILE = "content/site.yaml";
const REDIRECTS_FILE = "content/redirects.yaml";
const PAGE_FILE = /^content\/pages\/([^/]+)\.ya?ml$/;
const POST_FILE = /^content\/posts\/([^/]+)\.md$/;

function issues(file: string, error: z.ZodError) {
  return error.issues.map((i) => {
    const missing = i.code === "invalid_type" && /received (undefined|null)/.test(i.message);
    return `${file}: ${i.path.join(".") || "(top)"}: ${missing ? "missing" : i.message}`;
  });
}

/** Parse then validate one file; on failure record the problems and return undefined. */
function parse<T>(schema: z.ZodType<T>, file: string, text: string, problems: string[]) {
  let value: unknown;
  try {
    value = parseYaml(text);
  } catch (err) {
    problems.push(`${file}: not valid YAML: ${(err as Error).message.split("\n")[0]}`);
    return undefined;
  }
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  problems.push(...issues(file, parsed.error));
  return undefined;
}

function frontmatter(text: string) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { head: m[1]!, body: m[2]! } : null;
}

const withoutTrailingSlash = (path: string) => path.replace(/\/+$/, "") || "/";

/** The same-site path a redirect sends to, as the handler will see it, or null if off-site. */
function internalTarget(to: string, siteUrl: string) {
  const target = new URL(to, siteUrl);
  return target.origin === new URL(siteUrl).origin ? withoutTrailingSlash(target.pathname) : null;
}

function redirectLoops(redirects: Redirect[], siteUrl: string) {
  const next = new Map(redirects.map((r) => [r.from, internalTarget(r.to, siteUrl)]));
  const loops: string[] = [];
  for (const start of next.keys()) {
    const seen = new Set<string>();
    let at: string | null | undefined = start;
    while (at && next.has(at)) {
      if (seen.has(at)) {
        loops.push(`${REDIRECTS_FILE}: the redirect from ${start} goes round in a loop`);
        break;
      }
      seen.add(at);
      at = next.get(at);
    }
  }
  return loops;
}

function sectionFiles(s: Section) {
  switch (s.type) {
    case "hero":
      return s.image ? [s.image.src] : [];
    case "image_text":
      return [s.image.src];
    case "gallery":
      return s.images.map((i) => i.src);
    default:
      return [];
  }
}

/** The file a site path names, as the browser will request it (dots resolved, escapes decoded). */
function servedPath(ref: string) {
  const path = new URL(ref, "https://site.invalid").pathname;
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Site paths (not web addresses) that name a file, which must then exist under public/. */
function missingFiles(file: string, refs: (string | undefined)[], publicFiles: Set<string>) {
  return refs
    .filter((r): r is string => !!r && r.startsWith("/"))
    .map((r) => [r, servedPath(r)] as const)
    .filter(([, path]) => !publicFiles.has(path))
    .map(
      ([r, path]) =>
        `${file}: ${r} is not in public/. Add the file at public${path} or fix the path`,
    );
}

/**
 * Turn the repo's content files into what the site serves. `files` maps repo paths
 * (content/site.yaml, content/pages/about.yaml, content/posts/hello.md,
 * content/redirects.yaml) to their text. Drafts are kept only when includeDrafts is set.
 * publicFiles lists the files under public/ as site paths (such as /images/a.jpg); every site
 * path an image, logo or font stylesheet names must be one of them.
 */
export function loadContent(
  files: Map<string, string>,
  opts: { includeDrafts: boolean; publicFiles: Set<string> },
): SiteContent {
  const problems: string[] = [];
  const checkFiles = (file: string, refs: (string | undefined)[]) =>
    problems.push(...missingFiles(file, refs, opts.publicFiles));

  const siteText = files.get(SITE_FILE);
  if (siteText === undefined) problems.push(`${SITE_FILE}: missing`);
  const site =
    siteText === undefined ? undefined : parse(SiteConfig, SITE_FILE, siteText, problems);
  if (site) checkFiles(SITE_FILE, [site.image, site.logo?.src, ...site.theme.fonts]);

  const pages: PageEntry[] = [];
  const pageFiles = new Map<string, string>();
  const posts: Post[] = [];
  for (const [file, text] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    if (file === SITE_FILE || file === REDIRECTS_FILE || file.split("/").pop()!.startsWith("."))
      continue;
    const pageName = PAGE_FILE.exec(file)?.[1];
    const postSlug = POST_FILE.exec(file)?.[1];
    if (pageName !== undefined) {
      if (pageName !== "index" && !SLUG.test(pageName)) {
        problems.push(`${file}: page file names use lowercase words joined by dashes`);
        continue;
      }
      const slug = pageName === "index" ? "" : pageName;
      const other = pageFiles.get(slug);
      if (other) {
        problems.push(`${file}: the same page as ${other}; keep one of them`);
        continue;
      }
      pageFiles.set(slug, file);
      const page = parse(Page, file, text, problems);
      if (page) {
        pages.push({ ...page, slug });
        checkFiles(file, [page.image, ...page.sections.flatMap(sectionFiles)]);
      }
    } else if (postSlug !== undefined) {
      if (!SLUG.test(postSlug)) {
        problems.push(`${file}: post file names use lowercase words joined by dashes`);
        continue;
      }
      const fm = frontmatter(text);
      if (!fm) {
        problems.push(`${file}: needs a --- block at the top with title and date`);
        continue;
      }
      const meta = parse(PostMeta, file, fm.head, problems);
      if (meta && (!meta.draft || opts.includeDrafts)) {
        if (meta.image && !meta.image_alt)
          problems.push(`${file}: image_alt: missing (say what the image shows)`);
        posts.push({ ...meta, slug: postSlug, html: markdown(fm.body) });
        checkFiles(file, [meta.image]);
      }
    } else {
      problems.push(
        `${file}: not a file the site uses. Pages are content/pages/<name>.yaml and posts are content/posts/<name>.md`,
      );
    }
  }
  if (!pageFiles.has("")) problems.push("content/pages/index.yaml: missing (the home page)");
  if (pageFiles.has("blog"))
    problems.push("content/pages/blog.yaml: the blog page is made automatically; use another name");

  const redirectsText = files.get(REDIRECTS_FILE);
  const redirects = (
    (redirectsText === undefined
      ? []
      : parse(Redirects.nullable(), REDIRECTS_FILE, redirectsText, problems)) ?? []
  ).map((r) => ({ ...r, from: withoutTrailingSlash(r.from) }));
  if (site) problems.push(...redirectLoops(redirects, site.url));

  if (problems.length || !site) throw new ContentError(problems);
  posts.sort((a, b) => b.date.localeCompare(a.date));
  return {
    site,
    pages,
    posts,
    redirects,
    builtAt: new Date().toISOString(),
    preview: opts.includeDrafts,
    themeCss: opts.publicFiles.has("/theme.css"),
  };
}
