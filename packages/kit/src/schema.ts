import { z } from "zod";

const text = (what: string) => z.string().min(1).describe(what);
const markdown = (what: string) => z.string().min(1).describe(`${what} (Markdown)`);
const link = z
  .object({
    label: text("Button text"),
    href: text("Where it goes: a page path such as /about, or a full web address"),
  })
  .describe("A button");
const image = z
  .object({
    src: text("Image path under public/, such as /images/garden.jpg, or a full web address"),
    alt: z.string().describe("What the image shows, for people who cannot see it"),
  })
  .describe("An image");

/** Every section a page can stack. The descriptions feed the site guide Claude reads. */
export const Section = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("hero"),
      heading: text("The big headline"),
      text: markdown("A line or two under the headline").optional(),
      image: image.optional(),
      button: link.optional(),
    })
    .describe("The large opening block at the top of a page"),
  z
    .object({
      type: z.literal("text"),
      heading: text("Section heading").optional(),
      body: markdown("The words"),
    })
    .describe("Plain words, with headings, lists and links"),
  z
    .object({
      type: z.literal("image_text"),
      heading: text("Section heading").optional(),
      body: markdown("The words beside the image"),
      image,
      image_side: z.enum(["left", "right"]).default("right").describe("Which side the image sits"),
    })
    .describe("An image beside some words"),
  z
    .object({
      type: z.literal("gallery"),
      heading: text("Section heading").optional(),
      images: z
        .array(image.extend({ caption: z.string().optional().describe("A caption") }))
        .min(1),
    })
    .describe("A grid of images"),
  z
    .object({
      type: z.literal("quote"),
      quote: text("The quoted words"),
      author: text("Who said it").optional(),
      role: text("Who they are, such as 'Client' or 'Neighbour'").optional(),
    })
    .describe("A quotation or testimonial"),
  z
    .object({
      type: z.literal("call_to_action"),
      heading: text("The ask"),
      text: markdown("A line of supporting words").optional(),
      button: link,
    })
    .describe("A short block asking the visitor to do one thing"),
  z
    .object({
      type: z.literal("post_list"),
      heading: text("Section heading").optional(),
      count: z.number().int().min(1).optional().describe("How many recent posts. Omit for all"),
      tag: text("Only posts with this tag").optional(),
    })
    .describe("A list of recent blog posts"),
]);
export type Section = z.infer<typeof Section>;

const seo = {
  title: text("The page title, shown in the browser tab and search results"),
  description: text("One or two sentences for search results and link previews").optional(),
  image: text("A share image path for link previews, such as /images/share.jpg").optional(),
};

export const Page = z.object({ ...seo, sections: z.array(Section).min(1) });
export type Page = z.infer<typeof Page>;

export const PostMeta = z.object({
  ...seo,
  date: z.coerce.date().describe("Publication date, such as 2026-12-09"),
  tags: z.array(z.string().min(1)).default([]).describe("Topics, such as [garden, recipes]"),
  draft: z
    .boolean()
    .default(false)
    .describe("True keeps the post out of the live site; it still shows in previews"),
});
export type PostMeta = z.infer<typeof PostMeta>;

export const SiteConfig = z.object({
  name: text("The site's name"),
  url: z.url().describe("The live address, such as https://example.com"),
  description: text("What the site is about, for search results"),
  language: z.string().default("en").describe("Language code, such as en or en-AU"),
  author: text("Whose site this is, for blog posts and structured data"),
  image: text("Default share image path").optional(),
  nav: z
    .array(z.object({ label: text("Menu text"), href: text("Page path") }))
    .default([])
    .describe("The menu links"),
  footer: markdown("Footer words").optional(),
  blog: z
    .object({
      title: text("Blog page title").default("Blog"),
      description: text("Blog page description").optional(),
    })
    .default({ title: "Blog" }),
  theme: z
    .object({
      background: z.string().default("#fbfaf7").describe("Page background colour"),
      text: z.string().default("#1d1c1a").describe("Text colour"),
      accent: z.string().default("#2f5d50").describe("Links and buttons colour"),
      font_body: z
        .string()
        .default("Georgia, 'Times New Roman', serif")
        .describe("Font for body text"),
      font_heading: z
        .string()
        .default("system-ui, -apple-system, sans-serif")
        .describe("Font for headings"),
    })
    .default({
      background: "#fbfaf7",
      text: "#1d1c1a",
      accent: "#2f5d50",
      font_body: "Georgia, 'Times New Roman', serif",
      font_heading: "system-ui, -apple-system, sans-serif",
    })
    .describe("Colours and fonts. A theme.css file in public/ can restyle anything else"),
});
export type SiteConfig = z.infer<typeof SiteConfig>;

export const Redirect = z.object({
  from: z.string().startsWith("/").describe("The old path, such as /old-page"),
  to: text("The new path or web address"),
  permanent: z.boolean().default(true).describe("False for a temporary redirect"),
});
export const Redirects = z.array(Redirect).default([]);
export type Redirect = z.infer<typeof Redirect>;

/** A post as served: the date is an ISO string so content survives a JSON round trip. */
export type Post = Omit<PostMeta, "date"> & { date: string; slug: string; html: string };
export type PageEntry = Page & { slug: string };

/** Everything the site Worker serves, as produced by the build. */
export type SiteContent = {
  site: SiteConfig;
  pages: PageEntry[];
  posts: Post[];
  redirects: Redirect[];
  builtAt: string;
  /** Built from a branch other than main: drafts show, and pages carry a preview banner. */
  preview: boolean;
  /** The repo has public/theme.css, so pages link it after the base styles. */
  themeCss: boolean;
};
