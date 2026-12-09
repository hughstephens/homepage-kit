import type { Post, SiteContent } from "./schema";

export type Seo = {
  title: string;
  description?: string;
  image?: string;
  type?: "website" | "article";
};

const escAttr = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const escXml = escAttr;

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
    `<title>${escAttr(title)}</title>`,
    `<meta name="description" content="${escAttr(description)}">`,
    `<link rel="canonical" href="${escAttr(url)}">`,
    `<meta property="og:site_name" content="${escAttr(site.name)}">`,
    `<meta property="og:type" content="${seo.type ?? "website"}">`,
    `<meta property="og:title" content="${escAttr(seo.title)}">`,
    `<meta property="og:description" content="${escAttr(description)}">`,
    `<meta property="og:url" content="${escAttr(url)}">`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
  ];
  if (image) tags.push(`<meta property="og:image" content="${escAttr(absolute(content, image))}">`);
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
  const urls = [
    ...content.pages.map((p) => ({ path: `/${p.slug}`, lastmod: content.builtAt })),
    { path: "/blog", lastmod: content.posts[0]?.date ?? content.builtAt },
    ...content.posts.map((p) => ({ path: `/blog/${p.slug}`, lastmod: p.date })),
    ...allTags(content).map((t) => ({
      path: `/blog/tag/${encodeURIComponent(t)}`,
      lastmod: content.builtAt,
    })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${escXml(absolute(content, u.path))}</loc><lastmod>${u.lastmod.slice(0, 10)}</lastmod></url>`).join("\n")}
</urlset>`;
}

export function robots(content: SiteContent) {
  if (content.preview) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\n\nSitemap: ${absolute(content, "/sitemap.xml")}\n`;
}

export function rss(content: SiteContent) {
  const { site } = content;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${escXml(site.name)}</title>
<link>${escXml(absolute(content, "/blog"))}</link>
<description>${escXml(site.blog.description ?? site.description)}</description>
<language>${escXml(site.language)}</language>
<atom:link href="${escXml(absolute(content, "/rss.xml"))}" rel="self" type="application/rss+xml"/>
${content.posts
  .map(
    (p) => `<item><title>${escXml(p.title)}</title>
<link>${escXml(absolute(content, `/blog/${p.slug}`))}</link>
<guid>${escXml(absolute(content, `/blog/${p.slug}`))}</guid>
<pubDate>${new Date(p.date).toUTCString()}</pubDate>
${p.description ? `<description>${escXml(p.description)}</description>` : ""}
${p.tags.map((t) => `<category>${escXml(t)}</category>`).join("")}</item>`,
  )
  .join("\n")}
</channel></rss>`;
}
