import { z } from "zod";
import { Page, PostMeta, Redirect, Section, SiteConfig } from "./schema";

type Json = {
  type?: string | string[];
  description?: string;
  properties?: Record<string, Json>;
  required?: string[];
  items?: Json;
  enum?: unknown[];
  const?: unknown;
  oneOf?: Json[];
  anyOf?: Json[];
  default?: unknown;
};

function fields(schema: Json, indent = ""): string[] {
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {})
    .filter(([name]) => name !== "type")
    .flatMap(([name, f]) => {
      const kind = f.enum
        ? f.enum.map((v) => JSON.stringify(v)).join(" or ")
        : f.type === "array"
          ? "list"
          : f.properties
            ? "group"
            : String(f.type ?? "value");
      const note = [
        required.has(name) && f.default === undefined ? "required" : "optional",
        f.default !== undefined && typeof f.default !== "object"
          ? `default ${JSON.stringify(f.default)}`
          : "",
      ]
        .filter(Boolean)
        .join(", ");
      const line = `${indent}- \`${name}\` (${kind}, ${note})${f.description ? `: ${f.description}` : ""}`;
      const inner = f.properties ? f : f.items?.properties ? f.items : null;
      return inner ? [line, ...fields(inner, `${indent}  `)] : [line];
    });
}

const json = (s: z.ZodType) => z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as Json;

/** The reference part of SITE_GUIDE.md, generated from the content schemas. */
export function contentReference() {
  const union = json(Section);
  const variants = union.oneOf ?? union.anyOf;
  if (!variants) throw new Error("The section schema no longer converts to a list of variants");
  const sections = variants.map((s) => {
    const type = s.properties?.type?.const as string;
    return [`### \`${type}\``, "", s.description ?? "", "", ...fields(s)].join("\n");
  });
  return [
    "## Content reference",
    "",
    "This part is generated from the kit's content rules. A build fails with a clear message when content breaks them.",
    "",
    "### `content/site.yaml`",
    "",
    ...fields(json(SiteConfig)),
    "",
    "### `content/pages/<name>.yaml`",
    "",
    "One file per page. `index.yaml` is the home page; `about.yaml` is served at `/about`. The blog at `/blog` is made automatically.",
    "",
    ...fields(json(Page)),
    "",
    "Each entry in `sections` has a `type`, one of the section types below.",
    "",
    "### `content/posts/<name>.md`",
    "",
    "One file per blog post, served at `/blog/<name>`. The top of the file is a block between `---` lines with:",
    "",
    ...fields(json(PostMeta)),
    "",
    "### `content/redirects.yaml`",
    "",
    "A list of redirects, each with:",
    "",
    ...fields(json(Redirect)),
    "",
    "## Section types",
    "",
    sections.join("\n\n"),
    "",
  ].join("\n");
}
