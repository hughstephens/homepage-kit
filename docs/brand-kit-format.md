# Brand kit format

A brand kit is a folder named `brand/` that holds everything Claude needs to build the first version of a site. The site owner makes the brand kit in Claude Design by following `docs/brand-kit-guide.md`. Claude turns the brand kit into a site by following `templates/site-files/BRAND_KIT_BUILD.md`.

Every value in a brand kit must pass the kit's content rules in `packages/kit/src/schema.ts`. A filled-in brand kit for a made-up potter is in `templates/brand-kit-example/`.

## Files

| File                 | Required                       | What it holds                                                    | Where it goes in the site                                           |
| -------------------- | ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| `brand.md`           | Yes                            | The brief, the voice, example lines, and the do and do not lists | `brand/brand.md`, kept for later edits                              |
| `tokens.yaml`        | Yes                            | Colours, fonts, extra values and contrast ratios                 | `theme` in `content/site.yaml`, and variables in `public/theme.css` |
| `site.yaml`          | Yes                            | Site name, address, description, menu and footer                 | `content/site.yaml`                                                 |
| `pages/index.yaml`   | Yes                            | The home page, as a list of sections                             | `content/pages/index.yaml`                                          |
| `pages/<name>.yaml`  | No                             | One file for each other page                                     | `content/pages/<name>.yaml`                                         |
| `favicon.svg`        | Yes                            | The small icon in the browser tab                                | `public/favicon.svg`                                                |
| `logo.svg`           | No                             | The logo or wordmark for the header                              | `public/logo.svg`                                                   |
| `theme.css`          | No                             | Styles the five theme values cannot express                      | `public/theme.css`                                                  |
| `images/images.yaml` | Yes, when the pages use images | One entry for each image, with its alt text and placement        | Not copied. The builder checks the pages against it                 |
| `images/<file>`      | No                             | The image files                                                  | `public/images/<file>`                                              |
| `mock/`              | No                             | The home page look, exported from Claude Design as PDF or HTML   | Not copied. For reference only                                      |

## `brand.md`

`brand.md` is prose for a person and for Claude to read. It has these headings, in this order.

- `## Brief`. What the site is for, who visits, the one thing a visitor should do, and what the site is not.
- `## Voice`. Three to six rules for how the owner writes. Under it, `### Lines that sound like <name>` holds at least three example lines, and `### Lines that do not` holds at least three.
- `## Do and do not`. Two short lists.
- `## Look`. One line each for colours, type, logo and images. The values themselves are in `tokens.yaml`, not here.

## `tokens.yaml`

`tokens.yaml` has four groups.

### `theme`

The five keys of `theme` are the five theme fields of `content/site.yaml`. The builder copies the group as written. A brand kit states all five.

| Key            | CSS variable in `render.ts` | What the kit styles with it                                                                   |
| -------------- | --------------------------- | --------------------------------------------------------------------------------------------- |
| `background`   | `--bg`                      | The page background, and the label of every button                                            |
| `text`         | `--text`                    | Body words, headings, the site name, menu links, and the thin lines between sections (at 10%) |
| `accent`       | `--accent`                  | Links, the current menu item, the fill of every button, and the keyboard focus outline        |
| `font_body`    | `--font-body`               | Body words                                                                                    |
| `font_heading` | `--font-heading`            | Headings, the site name, menu links, buttons and post titles                                  |

Rules for the values:

- Put every value in quotation marks. YAML reads an unquoted `#f7f2ea` as a comment, and the build then reports the field as empty.
- A value must not contain `<`, `>`, `{`, `}`, `;`, `\`, `/*` or `*/`. The kit refuses those characters.
- Write a colour as a six-digit hex value such as `"#8a3b1f"`, so that the contrast can be checked.
- Write a font as a CSS font list that ends in a generic family, such as `"Fraunces, Georgia, serif"`. Put a font name that contains a space or a digit in single quotation marks inside the value: `"'Source Sans 3', system-ui, sans-serif"`.

### `extras`

`extras` is optional. It holds values the five theme fields cannot express, such as a second accent colour, a tinted background for one block, or a corner radius. Each key becomes a CSS variable in `theme.css`: underscores become dashes, so `accent_2` is `--accent-2`. The same character rules apply as for `theme`.

An extra does nothing until a rule in `theme.css` uses it. A brand kit with `extras` therefore has a `theme.css`.

### `fonts`

`fonts.source` says how the fonts in `theme` reach the visitor's browser. It has one of three values.

| `source`      | Other keys                                                                                   | What the builder does                                                                        |
| ------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `system`      | None                                                                                         | Nothing. The font lists name only fonts that are already on phones and computers             |
| `google`      | `import_url`, the Google Fonts address that starts with `https://fonts.googleapis.com/css2?` | Puts `@import url("<import_url>");` on the first line of `theme.css`                         |
| `self_hosted` | `files`, a list of WOFF2 file names in `brand/fonts/`                                        | Copies the files to `public/fonts/` and writes one `@font-face` rule for each in `theme.css` |

Request only the weights and styles the site uses. The base styles use regular and italic for body words, and bold (600 or 700) for headings and buttons.

### `contrast`

`contrast` lists every pair of colours that puts words on a background, with the WCAG 2 contrast ratio. Each entry has `foreground`, `background`, `ratio` and `use`. `foreground` and `background` are key names from `theme` or `extras`.

Every ratio must be 4.5 or more. These entries are required:

- `text` on `background`. Aim for 7 or more, because the kit shows dates and other small grey words in the text colour at 70% strength.
- `text at 70%` on `background`. The ratio of the blended colour.
- `accent` on `background`. One ratio covers links and buttons, because a button is the accent colour with its label in the background colour.
- One entry for each pair that `theme.css` creates, such as `text` on `surface`.

## `site.yaml`

`site.yaml` is a `content/site.yaml` without the `theme` group. The fields are `name`, `url`, `description`, `language`, `author`, `nav`, `footer`, and optionally `blog` and `image`. The site guide lists what each field means.

- A `nav` entry points at a page that has a file in `pages/`, or at `/blog`.
- Link `/blog` only when the owner has a first post ready. A blog with no posts shows "No posts yet."
- `image` is the picture that link previews show. It must be a JPG or PNG, because most apps do not show an SVG in a link preview.

## `pages/<name>.yaml`

Each file is a complete page file in the kit's own format: `title`, an optional `description`, and `sections`. The builder copies it to `content/pages/` unchanged. `index.yaml` is the home page. Other file names use lowercase words joined by dashes, and the name `blog` is taken.

A page uses only the seven section types the kit has.

| Type             | Use it for                                                          | Fields                                                                         |
| ---------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `hero`           | The opening block of a page. Its heading is the page's main heading | `heading`, optional `text`, optional `image`, optional `button`                |
| `text`           | Words, lists and links                                              | optional `heading`, `body`                                                     |
| `image_text`     | One image beside some words                                         | optional `heading`, `body`, `image`, optional `image_side` (`left` or `right`) |
| `gallery`        | A grid of images                                                    | optional `heading`, `images`, each with an optional `caption`                  |
| `quote`          | One quotation                                                       | `quote`, optional `author`, optional `role`                                    |
| `call_to_action` | One ask with one button                                             | `heading`, optional `text`, `button`                                           |
| `post_list`      | Recent blog posts                                                   | optional `heading`, optional `count`, optional `tag`                           |

The kit lays sections out in fixed ways. A page outline must not ask for anything else.

- Sections stack in one column, with a thin line between them. The column is at most 68rem wide (1088 pixels at the default text size).
- A hero image sits beside the heading, and under it on a phone. Words never sit on top of an image.
- A hero and a call to action have one button each. There is one button style.
- A gallery grid does not crop. Give every image in a gallery the same shape.
- There are no forms, maps, videos, sliders, pricing tables or columns of cards. A contact button uses a `mailto:` or `tel:` link.
- Only the first section of a page should be a `hero`, because each hero is a top-level heading.

A button or menu link starts with `/`, `#`, `https://`, `mailto:` or `tel:`. An image `src` is `/images/<file>` for a file in `images/`, or a full `https://` address.

The words in the page files are the first draft of the site. They follow the voice in `brand.md`.

## Images

`images/images.yaml` is a list with one entry for each image file.

| Key       | Required | Meaning                                                                              |
| --------- | -------- | ------------------------------------------------------------------------------------ |
| `file`    | Yes      | The file name in `images/`. Lowercase letters, digits and dashes                     |
| `kind`    | Yes      | `photo` or `illustration`                                                            |
| `alt`     | Yes      | What the image shows, in one sentence. The same words as the `alt` in the page files |
| `used_in` | Yes      | A list of `page` and `section` pairs, such as `page: index` and `section: hero`      |
| `credit`  | No       | Who made the image, when the owner did not                                           |

Rules for the files:

- The owner owns each image or has a licence to use it.
- Photos are JPG or WebP, at most 1600 pixels wide. The kit serves each file as it is and does not resize it.
- Illustrations are SVG where possible.
- Alt text describes the image. It does not start with "Image of".

## `logo.svg` and `favicon.svg`

The kit links `/favicon.svg` from every page. The kit shows the site name as words in the header and has no logo field, so the builder shows `logo.svg` with a rule in `theme.css`.

- Both files are plain SVG with a `viewBox`, no embedded photos and no scripts.
- `favicon.svg` is square and readable at 16 pixels.
- `logo.svg` is wider than it is tall and readable at 40 pixels tall on the `background` colour.
- Words in the logo are converted to shapes, or use only fonts that are already on phones and computers. An SVG shown as an image cannot load a web font.

## `theme.css`

`theme.css` is optional. The kit links it after its own styles on every page, so a rule in it wins over a base rule with the same selector.

`theme.css` may contain only these things, in this order:

1. The `@import` line for Google Fonts, or the `@font-face` rules for self-hosted fonts.
2. One `:root` rule that sets the variables from `extras`.
3. Rules for the selectors the kit renders, listed below.

Selectors the kit renders:

- Page frame: `body`, `.wrap`, `header.site`, `header.site a.name`, `nav ul`, `nav a`, `nav a[aria-current]`, `main section`, `footer.site`.
- Words: `h1`, `h2`, `h3`, `a`, `.button`, `.muted`, `blockquote`, `figure`, `figcaption`, `img`.
- Sections: `.hero`, `.hero.has-image`, `.text`, `.image-text`, `.image-left`, `.image-right`, `.gallery`, `.gallery .grid`, `.quote`, `.cta`, `.post-list`.
- Blog: `article`, `.posts`, `.tags`.

`theme.css` must not:

- Set `--bg`, `--text`, `--accent`, `--font-body` or `--font-heading`. Those five come from `tokens.yaml` through `content/site.yaml`.
- Use a colour that is not a variable.
- Hide content, add words with `content:`, or remove the `:focus-visible` outline.
- Style `.preview-banner`.
- Load anything from another site, apart from the Google Fonts `@import`.

A brand kit's `theme.css` may leave out the font lines and the logo rule. The builder adds whichever is missing. The logo rule is in `templates/site-files/BRAND_KIT_BUILD.md`.
