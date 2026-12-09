import { esc } from "./escape";
import type { Post, SiteContent } from "./schema";

export type Seo = {
  title: string;
  description?: string;
  image?: string;
  type?: "website" | "article";
};

export function absolute(content: SiteContent, pathOrUrl: string) {
  return new URL(pathOrUrl, content.site.url).toString();
}

export function headTags(content: SiteContent, path: string, seo: Seo) {
  const { site } = content;
  const title = path === "/" ? seo.title : `${seo.title} | ${site.name}`;
  const description = seo.description ?? site.description;
  const image = seo.image ?? site.image;
  const url = absolute(content, path);
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:site_name" content="${esc(site.name)}">`,
    `<meta property="og:type" content="${seo.type ?? "website"}">`,
    `<meta property="og:title" content="${esc(seo.title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
  ];
  if (image) tags.push(`<meta property="og:image" content="${esc(absolute(content, image))}">`);
  if (content.preview) tags.push(`<meta name="robots" content="noindex">`);
  return tags.join("\n");
}

export function websiteJsonLd(content: SiteContent) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: content.site.name,
    url: absolute(content, "/"),
    description: content.site.description,
    inLanguage: content.site.language,
  };
}

export function postJsonLd(content: SiteContent, post: Post) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.date,
    url: absolute(content, `/blog/${post.slug}`),
    author: { "@type": "Person", name: content.site.author },
    ...(post.description ? { description: post.description } : {}),
    ...(post.image ? { image: absolute(content, post.image) } : {}),
    ...(post.tags.length ? { keywords: post.tags.join(", ") } : {}),
  };
}

export function allTags(content: SiteContent) {
  return [...new Set(content.posts.flatMap((p) => p.tags))].sort();
}

export function sitemap(content: SiteContent) {
  // Only posts carry a date the owner set; a build time would mark every page changed.
  const urls: { path: string; lastmod?: string }[] = [
    ...content.pages.map((p) => ({ path: `/${p.slug}` })),
    { path: "/blog", lastmod: content.posts[0]?.date },
    ...content.posts.map((p) => ({ path: `/blog/${p.slug}`, lastmod: p.date })),
    ...allTags(content).map((t) => ({ path: `/blog/tag/${encodeURIComponent(t)}` })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(absolute(content, u.path))}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>`;
}

export function robots(content: SiteContent) {
  // Previews stay crawlable so crawlers can read their noindex header and tag.
  if (content.preview) return "User-agent: *\nAllow: /\n";
  return `User-agent: *\nAllow: /\n\nSitemap: ${absolute(content, "/sitemap.xml")}\n`;
}

export function rss(content: SiteContent) {
  const { site } = content;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(site.name)}</title>
<link>${esc(absolute(content, "/blog"))}</link>
<description>${esc(site.blog.description ?? site.description)}</description>
<language>${esc(site.language)}</language>
<atom:link href="${esc(absolute(content, "/rss.xml"))}" rel="self" type="application/rss+xml"/>
${content.posts
  .map(
    (p) => `<item><title>${esc(p.title)}</title>
<link>${esc(absolute(content, `/blog/${p.slug}`))}</link>
<guid>${esc(absolute(content, `/blog/${p.slug}`))}</guid>
<pubDate>${new Date(p.date).toUTCString()}</pubDate>
${p.description ? `<description>${esc(p.description)}</description>` : ""}
${p.tags.map((t) => `<category>${esc(t)}</category>`).join("")}</item>`,
  )
  .join("\n")}
</channel></rss>`;
}
