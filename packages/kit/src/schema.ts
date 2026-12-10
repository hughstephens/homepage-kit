import { z } from "zod";

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const plain = () =>
  z
    .string()
    .min(1)
    .refine((s) => s.trim() !== "", "is blank")
    .refine((s) => !CONTROL.test(s), "contains an invisible control character");
const text = (what: string) => plain().describe(what);
const markdown = (what: string) => plain().describe(`${what} (Markdown)`);
/** A link a visitor can click. Other schemes (javascript: and the like) are refused. */
const href = (what: string) =>
  plain()
    .regex(
      /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i,
      "must start with /, #, https://, mailto: or tel:",
    )
    .describe(what);
/** An image or other file: a site path or a web address. */
const fileRef = (what: string) =>
  plain()
    .regex(
      /^(\/(?!\/)|https?:\/\/)/i,
      "must be a path starting with / or a web address starting with https://",
    )
    .describe(what);
/** Brackets and quotes must close, or the rest of the inline stylesheet is swallowed. */
function balanced(s: string) {
  let depth = 0;
  let quote = "";
  for (const c of s) {
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth < 0) return false;
  }
  return depth === 0 && !quote;
}
/** A value placed inside the page's stylesheet. */
const css = () =>
  z
    .string()
    .regex(/^(?!.*\/\*)(?!.*\*\/)[^<>{};\\]*$/, "use a plain colour or a list of fonts")
    .refine(balanced, "has a bracket or quote that is not closed");
/** Font stylesheets come from Google Fonts or the site itself, nowhere else. */
const fontSheet = plain()
  .refine((s) => {
    if (/^\/(?!\/)/.test(s)) return true;
    if (!URL.canParse(s)) return false;
    const u = new URL(s);
    return u.protocol === "https:" && u.host === "fonts.googleapis.com";
  }, "use a Google Fonts address (https://fonts.googleapis.com/...) or a path such as /fonts/fonts.css")
  .describe("A stylesheet that loads fonts");
const cssValue = (fallback: string, what: string) => css().default(fallback).describe(what);

const link = z
  .strictObject({
    label: text("Button text"),
    href: href("Where it goes: a page path such as /about, or a full web address"),
  })
  .describe("A button");
const image = z
  .strictObject({
    src: fileRef("Image path under public/, such as /images/garden.jpg, or a full web address"),
    alt: z.string().describe("What the image shows, for people who cannot see it"),
  })
  .describe("An image");

export const Tag = z
  .string()
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u, "use letters, numbers, spaces, dashes or underscores");

/** Every section a page can stack. The descriptions feed the site guide Claude reads. */
export const Section = z.discriminatedUnion("type", [
  z
    .strictObject({
      type: z.literal("hero"),
      heading: text("The big headline"),
      text: markdown("A line or two under the headline").optional(),
      image: image.optional(),
      button: link.optional(),
    })
    .describe("The large opening block at the top of a page"),
  z
    .strictObject({
      type: z.literal("text"),
      heading: text("Section heading").optional(),
      body: markdown("The words"),
    })
    .describe("Plain words, with headings, lists and links"),
  z
    .strictObject({
      type: z.literal("image_text"),
      heading: text("Section heading").optional(),
      body: markdown("The words beside the image"),
      image,
      image_side: z.enum(["left", "right"]).default("right").describe("Which side the image sits"),
    })
    .describe("An image beside some words"),
  z
    .strictObject({
      type: z.literal("gallery"),
      heading: text("Section heading").optional(),
      images: z.array(image.extend({ caption: text("A caption").optional() })).min(1),
    })
    .describe("A grid of images"),
  z
    .strictObject({
      type: z.literal("quote"),
      quote: text("The quoted words"),
      author: text("Who said it").optional(),
      role: text("Who they are, such as 'Client' or 'Neighbour'").optional(),
    })
    .describe("A quotation or testimonial"),
  z
    .strictObject({
      type: z.literal("call_to_action"),
      heading: text("The ask"),
      text: markdown("A line of supporting words").optional(),
      button: link,
    })
    .describe("A short block asking the visitor to do one thing"),
  z
    .strictObject({
      type: z.literal("post_list"),
      heading: text("Section heading").optional(),
      count: z.number().int().min(1).optional().describe("How many recent posts. Omit for all"),
      tag: Tag.optional().describe("Only posts with this tag"),
    })
    .describe("A list of recent blog posts"),
]);
export type Section = z.infer<typeof Section>;

const seo = {
  title: text("The page title, shown in the browser tab and search results"),
  description: text("One or two sentences for search results and link previews").optional(),
  image: fileRef("A share image for link previews, such as /images/share.jpg").optional(),
};

export const Page = z.strictObject({ ...seo, sections: z.array(Section).min(1) });
export type Page = z.infer<typeof Page>;

export const PostMeta = z.strictObject({
  ...seo,
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "use a date such as 2026-12-09")
    .refine((d) => !Number.isNaN(Date.parse(d)), "is not a real date")
    .describe("Publication date, such as 2026-12-09"),
  image_alt: text(
    "What the post's image shows, for people who cannot see it. Needed when image is set",
  ).optional(),
  tags: z.array(Tag).default([]).describe("Topics, such as [garden, recipes]"),
  draft: z
    .boolean()
    .default(false)
    .describe("True keeps the post out of the live site; it still shows in previews"),
});
export type PostMeta = z.infer<typeof PostMeta>;

export const SiteConfig = z.strictObject({
  name: text("The site's name"),
  url: z.url({ protocol: /^https?$/ }).describe("The live address, such as https://example.com"),
  description: text("What the site is about, for search results"),
  language: z
    .string()
    .refine((l) => {
      try {
        return Intl.getCanonicalLocales(l).length === 1;
      } catch {
        return false;
      }
    }, "use a language code such as en or en-AU")
    .default("en")
    .describe("Language code, such as en or en-AU"),
  author: text("Whose site this is, for blog posts and structured data"),
  image: fileRef("Default share image path").optional(),
  logo: image
    .extend({ alt: text("The name the logo spells or stands for, usually the site's name") })
    .optional()
    .describe("A logo shown in the header in place of the site's name. SVG works best"),
  nav: z
    .array(z.strictObject({ label: text("Menu text"), href: href("Page path") }))
    .default([])
    .describe("The menu links"),
  footer: markdown("Footer words").optional(),
  blog: z
    .strictObject({
      title: text("Blog page title").default("Blog"),
      description: text("Blog page description").optional(),
    })
    .prefault({}),
  theme: z
    .strictObject({
      background: cssValue("#fbfaf7", "Page background colour"),
      text: cssValue("#1d1c1a", "Text colour"),
      accent: cssValue("#2f5d50", "Links and buttons colour"),
      font_body: cssValue("Georgia, 'Times New Roman', serif", "Font for body text"),
      font_heading: cssValue("system-ui, -apple-system, sans-serif", "Font for headings"),
      button_text: css()
        .optional()
        .describe("Text colour on buttons. Defaults to the page background colour"),
      fonts: z
        .array(fontSheet)
        .default([])
        .describe(
          "Stylesheets that load web fonts named in font_body and font_heading, such as https://fonts.googleapis.com/css2?family=Lora&display=swap",
        ),
    })
    .prefault({})
    .describe("Colours and fonts. A theme.css file in public/ can restyle anything else"),
});
export type SiteConfig = z.infer<typeof SiteConfig>;

export const Redirect = z.strictObject({
  from: z
    .string()
    .regex(/^\/[A-Za-z0-9\-._~/%]*$/, "use a path such as /old-page, with no spaces, ? or #")
    .describe("The old path, such as /old-page"),
  to: fileRef("The new path or web address"),
  permanent: z.boolean().default(true).describe("False for a temporary redirect"),
});
export const Redirects = z.array(Redirect);
export type Redirect = z.infer<typeof Redirect>;

export type Post = PostMeta & { slug: string; html: string };
export type PageEntry = Page & { slug: string };

/** Everything the site Worker serves, as produced by the build. */
export type SiteContent = {
  site: SiteConfig;
  pages: PageEntry[];
  posts: Post[];
  /** `from` is stored without a trailing slash, as the handler compares it. */
  redirects: Redirect[];
  builtAt: string;
  /** Built from a branch other than production: drafts show, pages carry a banner and noindex. */
  preview: boolean;
  /** The repo has public/theme.css, so pages link it after the base styles. */
  themeCss: boolean;
};
