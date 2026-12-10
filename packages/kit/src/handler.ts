import { layout, renderBlogIndex, renderNotFound, renderPage, renderPost } from "./render";
import type { SiteContent } from "./schema";
import { allTags, postJsonLd, robots, rss, sitemap, websiteJsonLd } from "./seo";

export type SiteEnv = { CF_VERSION_METADATA?: WorkerVersionMetadata };

type Rendered = { status: number; type: string; body: string };

const HTML = "text/html; charset=utf-8";
/** Browsers recheck often; the edge copy lasts until the next deploy changes the cache key. */
const BROWSER_CACHE = "public, max-age=60";
const EDGE_CACHE = "public, max-age=31536000";

function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function route(content: SiteContent, path: string): Rendered {
  const { site } = content;
  const html = (status: number, body: string) => ({ status, type: HTML, body });

  if (path === "/sitemap.xml")
    return { status: 200, type: "application/xml", body: sitemap(content) };
  if (path === "/robots.txt") return { status: 200, type: "text/plain", body: robots(content) };
  if (path === "/rss.xml")
    return { status: 200, type: "application/rss+xml; charset=utf-8", body: rss(content) };

  if (path === "/blog")
    return html(
      200,
      layout(content, {
        path,
        seo: { title: site.blog.title, description: site.blog.description },
        body: renderBlogIndex(content, content.posts, site.blog.title, site.blog.description),
      }),
    );
  const tagSegment = /^\/blog\/tag\/([^/]+)$/.exec(path)?.[1];
  const tag = tagSegment === undefined ? null : decodeSegment(tagSegment);
  if (tag !== null && allTags(content).includes(tag)) {
    const title = `Posts about ${tag}`;
    return html(
      200,
      layout(content, {
        path,
        seo: { title },
        body: renderBlogIndex(
          content,
          content.posts.filter((p) => p.tags.includes(tag)),
          title,
        ),
      }),
    );
  }
  const postSlug = /^\/blog\/([a-z0-9-]+)$/.exec(path)?.[1];
  const post = postSlug && content.posts.find((p) => p.slug === postSlug);
  if (post)
    return html(
      200,
      layout(content, {
        path,
        seo: {
          title: post.title,
          description: post.description,
          image: post.image,
          type: "article",
        },
        body: renderPost(content, post),
        jsonLd: [postJsonLd(content, post)],
      }),
    );

  const page = content.pages.find((p) => `/${p.slug}` === path);
  if (page)
    return html(
      200,
      layout(content, {
        path,
        seo: { title: page.title, description: page.description, image: page.image },
        body: renderPage(content, page),
        jsonLd: path === "/" ? [websiteJsonLd(content)] : [],
      }),
    );

  return html(
    404,
    layout(content, { path, seo: { title: "Page not found" }, body: renderNotFound() }),
  );
}

function redirectFor(content: SiteContent, url: URL) {
  const trimmed = url.pathname.replace(/\/+$/, "") || "/";
  const rule = content.redirects.find((r) => r.from === trimmed);
  if (rule) {
    // `to` is validated as a single-slash path or an http(s) address, so it cannot leave
    // the site by accident; carry the visitor's query string to a target without one.
    const target = new URL(rule.to, url.origin);
    if (!target.search) target.search = url.search;
    return Response.redirect(target.toString(), rule.permanent ? 301 : 302);
  }
  if (trimmed !== url.pathname) {
    // Change only the path on a copy of the request URL, so a path such as //host/ stays here.
    const target = new URL(url);
    target.pathname = `/${trimmed.replace(/^\/+/, "")}`;
    return Response.redirect(target.toString(), 301);
  }
  return null;
}

/**
 * The site Worker's fetch handler. Static files under public/ are served by Workers
 * static assets before this runs; everything else is rendered here and kept in the edge
 * cache under a key that includes the deployed version, so a publish shows at once.
 */
export function createSite(content: SiteContent): ExportedHandler<SiteEnv> {
  return {
    async fetch(request, env, ctx) {
      if (request.method !== "GET" && request.method !== "HEAD")
        return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
      const url = new URL(request.url);
      const redirect = redirectFor(content, url);
      if (redirect) return redirect;

      const version = env.CF_VERSION_METADATA?.id ?? content.builtAt;
      const key = new Request(`${url.origin}${url.pathname}?v=${encodeURIComponent(version)}`);
      const cache = caches.default;
      const hit = await cache.match(key);
      if (hit) return forBrowser(content, hit, "HIT");

      const r = route(content, url.pathname);
      const response = new Response(r.body, {
        status: r.status,
        headers: { "content-type": r.type, "cache-control": EDGE_CACHE },
      });
      // Only real pages are kept, so scans for random addresses do not fill the cache.
      if (r.status === 200) ctx.waitUntil(cache.put(key, response.clone()));
      return forBrowser(content, response, "MISS");
    },
  };
}

function forBrowser(content: SiteContent, response: Response, state: string) {
  const out = new Response(response.body, response);
  out.headers.set("cache-control", BROWSER_CACHE);
  out.headers.set("x-site-cache", state);
  if (content.preview) out.headers.set("x-robots-tag", "noindex");
  return out;
}
