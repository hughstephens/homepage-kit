import { marked } from "marked";
import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import {
  Page,
  type PageEntry,
  type Post,
  PostMeta,
  Redirects,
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

function issues(file: string, error: z.ZodError) {
  return error.issues.map((i) => {
    const what = /received undefined/.test(i.message) ? "missing" : i.message;
    return `${file}: ${i.path.join(".") || "(top)"}: ${what}`;
  });
}

function yaml(file: string, text: string, problems: string[]): unknown {
  try {
    return parseYaml(text);
  } catch (err) {
    problems.push(`${file}: not valid YAML: ${(err as Error).message.split("\n")[0]}`);
    return undefined;
  }
}

function frontmatter(text: string) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { head: m[1]!, body: m[2]! } : null;
}

export function markdown(text: string) {
  return marked.parse(text, { async: false });
}

/**
 * Turn the repo's content files into what the site serves. `files` maps repo paths
 * (content/site.yaml, content/pages/about.yaml, content/posts/hello.md,
 * content/redirects.yaml) to their text. Drafts are kept only when includeDrafts is set.
 */
export function loadContent(
  files: Map<string, string>,
  opts: { includeDrafts: boolean; themeCss?: boolean; builtAt?: string },
): SiteContent {
  const problems: string[] = [];

  const siteFile = "content/site.yaml";
  const siteText = files.get(siteFile);
  let site: SiteConfig | undefined;
  if (siteText === undefined) problems.push(`${siteFile}: missing`);
  else {
    const parsed = SiteConfig.safeParse(yaml(siteFile, siteText, problems));
    if (parsed.success) site = parsed.data;
    else problems.push(...issues(siteFile, parsed.error));
  }

  const pages: PageEntry[] = [];
  const posts: Post[] = [];
  for (const [file, text] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const page = /^content\/pages\/([^/]+)\.ya?ml$/.exec(file);
    if (page) {
      const name = page[1]!;
      if (name !== "index" && !SLUG.test(name)) {
        problems.push(`${file}: page file names use lowercase words joined by dashes`);
        continue;
      }
      const parsed = Page.safeParse(yaml(file, text, problems));
      if (parsed.success) pages.push({ ...parsed.data, slug: name === "index" ? "" : name });
      else problems.push(...issues(file, parsed.error));
      continue;
    }
    const post = /^content\/posts\/([^/]+)\.md$/.exec(file);
    if (post) {
      const slug = post[1]!;
      if (!SLUG.test(slug)) {
        problems.push(`${file}: post file names use lowercase words joined by dashes`);
        continue;
      }
      const fm = frontmatter(text);
      if (!fm) {
        problems.push(`${file}: needs a --- block at the top with title and date`);
        continue;
      }
      const parsed = PostMeta.safeParse(yaml(file, fm.head, problems));
      if (!parsed.success) problems.push(...issues(file, parsed.error));
      else if (!parsed.data.draft || opts.includeDrafts)
        posts.push({
          ...parsed.data,
          date: parsed.data.date.toISOString(),
          slug,
          html: markdown(fm.body),
        });
    }
  }
  if (!pages.some((p) => p.slug === ""))
    problems.push("content/pages/index.yaml: missing (the home page)");
  if (pages.some((p) => p.slug === "blog"))
    problems.push("content/pages/blog.yaml: the blog page is made automatically; use another name");

  const redirectsFile = "content/redirects.yaml";
  const redirectsText = files.get(redirectsFile);
  let redirects: SiteContent["redirects"] = [];
  if (redirectsText !== undefined) {
    const parsed = Redirects.safeParse(yaml(redirectsFile, redirectsText, problems) ?? []);
    if (parsed.success) redirects = parsed.data;
    else problems.push(...issues(redirectsFile, parsed.error));
  }

  if (problems.length || !site) throw new ContentError(problems);
  posts.sort((a, b) => b.date.localeCompare(a.date));
  return {
    site,
    pages,
    posts,
    redirects,
    builtAt: opts.builtAt ?? new Date().toISOString(),
    preview: opts.includeDrafts,
    themeCss: opts.themeCss ?? false,
  };
}
