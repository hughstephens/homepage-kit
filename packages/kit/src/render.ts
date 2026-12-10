import { esc } from "./escape";
import { markdown } from "./markdown";
import type { PageEntry, Post, Section, SiteContent } from "./schema";
import { headTags, type Seo } from "./seo";

const md = (s: string | undefined) => (s ? markdown(s) : "");

/** Images above the fold load at once; the rest wait until they are scrolled near. */
function img(src: string, alt: string, eager = false) {
  const loading = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  return `<img src="${esc(src)}" alt="${esc(alt)}" ${loading} decoding="async">`;
}

function button(b: { label: string; href: string } | undefined) {
  return b ? `<p><a class="button" href="${esc(b.href)}">${esc(b.label)}</a></p>` : "";
}

const heading = (h: string | undefined) => (h ? `<h2>${esc(h)}</h2>` : "");

export function formatDate(iso: string, language: string) {
  return new Date(iso).toLocaleDateString(language, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function postList(content: SiteContent, posts: Post[]) {
  if (!posts.length) return `<p class="muted">No posts yet.</p>`;
  return `<ul class="posts">${posts
    .map(
      (p) => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a>
<span class="muted"><time datetime="${p.date.slice(0, 10)}">${formatDate(p.date, content.site.language)}</time>${p.draft ? " · draft" : ""}</span>
${p.description ? `<p>${esc(p.description)}</p>` : ""}</li>`,
    )
    .join("")}</ul>`;
}

export function renderSection(content: SiteContent, s: Section) {
  switch (s.type) {
    case "hero":
      return `<section class="hero${s.image ? " has-image" : ""}"><div>
<h1>${esc(s.heading)}</h1>${md(s.text)}${button(s.button)}</div>
${s.image ? img(s.image.src, s.image.alt, true) : ""}</section>`;
    case "text":
      return `<section class="text">${heading(s.heading)}${md(s.body)}</section>`;
    case "image_text":
      return `<section class="image-text image-${s.image_side}">
<div>${heading(s.heading)}${md(s.body)}</div>${img(s.image.src, s.image.alt)}</section>`;
    case "gallery":
      return `<section class="gallery">${heading(s.heading)}<div class="grid">${s.images
        .map(
          (i) =>
            `<figure>${img(i.src, i.alt)}${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ""}</figure>`,
        )
        .join("")}</div></section>`;
    case "quote":
      return `<section class="quote"><figure><blockquote><p>${esc(s.quote)}</p></blockquote>${
        s.author
          ? `<figcaption>${esc(s.author)}${s.role ? `, <span class="muted">${esc(s.role)}</span>` : ""}</figcaption>`
          : ""
      }</figure></section>`;
    case "call_to_action":
      return `<section class="cta"><h2>${esc(s.heading)}</h2>${md(s.text)}${button(s.button)}</section>`;
    case "post_list": {
      const posts = content.posts.filter((p) => !s.tag || p.tags.includes(s.tag));
      return `<section class="post-list">${heading(s.heading)}${postList(content, s.count ? posts.slice(0, s.count) : posts)}</section>`;
    }
  }
}

const BASE_CSS = `*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:1.125rem/1.65 var(--font-body)}
h1,h2,h3{font-family:var(--font-heading);line-height:1.15;letter-spacing:-.01em}
h1{font-size:clamp(2.2rem,5vw,3.4rem);margin:0 0 .5em}h2{font-size:clamp(1.5rem,3vw,2rem);margin:0 0 .6em}
a{color:var(--accent)}img{max-width:100%;height:auto;display:block;border-radius:6px}
.wrap{max-width:68rem;margin:0 auto;padding:0 1.25rem}
header.site{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;padding:1.25rem 0}
header.site a.name{font-family:var(--font-heading);font-weight:700;font-size:1.2rem;color:var(--text);text-decoration:none}
header.site a.name img{height:2.75rem;width:auto;border-radius:0}
nav ul{display:flex;flex-wrap:wrap;gap:1.25rem;list-style:none;margin:0;padding:0}
nav a{color:var(--text);text-decoration:none;font-family:var(--font-heading);font-size:1rem}
nav a[aria-current]{color:var(--accent);text-decoration:underline;text-underline-offset:.3em}
main section{padding:clamp(2rem,6vw,4.5rem) 0;border-top:1px solid color-mix(in srgb,var(--text) 10%,transparent)}
main section:first-child{border-top:0}
.hero{display:grid;gap:2rem;align-items:center}.hero.has-image{grid-template-columns:repeat(auto-fit,minmax(18rem,1fr))}
.hero p{font-size:1.25rem}
.text,.cta,.quote,.post-list,article{max-width:42rem}
.image-text{display:grid;gap:2rem;align-items:center;grid-template-columns:repeat(auto-fit,minmax(17rem,1fr))}
.image-left img{order:-1}
.gallery .grid{display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))}
figure{margin:0}figcaption{font-size:.95rem;margin-top:.4rem}
blockquote{margin:0;font-size:1.5rem;line-height:1.4;font-style:italic}
.button{display:inline-block;background:var(--accent);color:var(--button-text);padding:.7rem 1.3rem;border-radius:999px;text-decoration:none;font-family:var(--font-heading);font-weight:600}
.muted{opacity:.7;font-size:.95rem}
.posts{list-style:none;padding:0}.posts li{margin:0 0 1.5rem}.posts a{font-family:var(--font-heading);font-size:1.25rem;font-weight:600}
.posts p{margin:.3rem 0 0}.tags{display:flex;gap:.5rem;flex-wrap:wrap;list-style:none;padding:0}
footer.site{padding:2.5rem 0;font-size:.95rem;border-top:1px solid color-mix(in srgb,var(--text) 10%,transparent)}
.preview-banner{background:#ffe58a;color:#1d1c1a;text-align:center;padding:.4rem;font:600 .9rem system-ui,sans-serif}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}`;

/** Font stylesheets, with an early connection to each font server so text paints sooner. */
function fontLinks(fonts: string[]) {
  const origins = new Set<string>();
  for (const f of fonts) {
    if (!/^https?:/i.test(f)) continue;
    const origin = new URL(f).origin;
    origins.add(origin);
    if (origin === "https://fonts.googleapis.com") origins.add("https://fonts.gstatic.com");
  }
  return [
    ...[...origins].map((o) => `<link rel="preconnect" href="${esc(o)}" crossorigin>`),
    ...fonts.map((f) => `<link rel="stylesheet" href="${esc(f)}">`),
  ].join("\n");
}

export function layout(
  content: SiteContent,
  opts: { path: string; seo: Seo; body: string; jsonLd?: object[] },
) {
  const { site } = content;
  const t = site.theme;
  const nav = site.nav
    .map(
      (n) =>
        `<li><a href="${esc(n.href)}"${n.href === opts.path ? ' aria-current="page"' : ""}>${esc(n.label)}</a></li>`,
    )
    .join("");
  return `<!doctype html>
<html lang="${esc(site.language)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${headTags(content, opts.path, opts.seo)}
${(opts.jsonLd ?? []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n")}
<link rel="icon" href="/favicon.svg">
${fontLinks(t.fonts)}
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="/rss.xml">
<style>:root{--bg:${t.background};--text:${t.text};--accent:${t.accent};--font-body:${t.font_body};--font-heading:${t.font_heading};--button-text:${t.button_text ?? t.background}}
${BASE_CSS}</style>
${content.themeCss ? '<link rel="stylesheet" href="/theme.css">' : ""}
</head><body>
${content.preview ? '<div class="preview-banner">Preview: not live yet</div>' : ""}
<div class="wrap"><header class="site"><a class="name" href="/">${site.logo ? img(site.logo.src, site.logo.alt, true) : esc(site.name)}</a>${nav ? `<nav aria-label="Main"><ul>${nav}</ul></nav>` : ""}</header>
<main>${opts.body}</main>
<footer class="site">${md(site.footer)}</footer></div>
</body></html>`;
}

export function renderPage(content: SiteContent, page: PageEntry) {
  return page.sections.map((s) => renderSection(content, s)).join("\n");
}

export function renderPost(content: SiteContent, post: Post) {
  return `<article><section>
<h1>${esc(post.title)}</h1>
<p class="muted"><time datetime="${post.date.slice(0, 10)}">${formatDate(post.date, content.site.language)}</time>${post.draft ? " · draft" : ""}</p>
${post.image ? img(post.image, post.image_alt ?? "", true) : ""}
${post.html}
${post.tags.length ? `<ul class="tags">${post.tags.map((t) => `<li><a href="/blog/tag/${encodeURIComponent(t)}">#${esc(t)}</a></li>`).join("")}</ul>` : ""}
</section></article>`;
}

export function renderBlogIndex(
  content: SiteContent,
  posts: Post[],
  heading: string,
  intro?: string,
) {
  return `<section class="post-list"><h1>${esc(heading)}</h1>${intro ? `<p>${esc(intro)}</p>` : ""}${postList(content, posts)}</section>`;
}

export function renderNotFound() {
  return `<section class="text"><h1>Page not found</h1><p>That page does not exist. <a href="/">Go to the home page</a>.</p></section>`;
}
