# Build the first site from a brand kit

This guide is for Claude. Follow it when the owner gives you a brand kit and the site still has its sample content. A brand kit is a folder named `brand/` that the owner made in Claude Design. It holds the words, colours, fonts, logo, images and page outlines for the first version of the site.

Read `SITE_GUIDE.md` first. It lists every field and section type the site accepts.

## Before you write anything

1. Read every text file in the brand kit: `brand.md`, `tokens.yaml`, `site.yaml`, each file in `pages/`, `images/images.yaml`, and `theme.css` when there is one.
2. Check that the brand kit is complete. It needs `brand.md`, `tokens.yaml`, `site.yaml`, `pages/index.yaml` and `favicon.svg`. Every `/images/` image a page names needs an entry in `images/images.yaml` and a file. An image at a full `https://` address has no file.
3. Sort the files into text files and other files. Text files are Markdown, YAML, CSS and SVG. Photos (JPG, PNG, WebP) and font files (WOFF2) are not text.
4. If you work through the site connector, you can write text files only. Tell the owner which photos and font files are waiting, and ask the person who set up the site to add them to `public/images/` and `public/fonts/`. The build fails while the site names a file that is not there. Until the files arrive, leave out each section that needs a waiting photo. Also leave out each share image (`image` in `content/site.yaml` and at the top of a page file) that names a waiting file. Tell the owner what you left out.
5. Ask the owner how wide each photo is. A photo wider than 1600 pixels is slow to load, because the site serves each file as it is. Ask the owner to export a smaller copy before the file is added.
6. If anything is missing or breaks a rule below, ask the owner. Do not invent a colour, a font, a price, a date or a quotation.

## Files to write

Write all of these in one proposal.

| Site file                             | Source                                    | How                                                                        |
| ------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------- |
| `content/site.yaml`                   | `brand/site.yaml` and `brand/tokens.yaml` | Copy `site.yaml`, then add the `theme` group from `tokens.yaml` as written |
| `content/pages/<name>.yaml`           | `brand/pages/<name>.yaml`                 | Copy each file unchanged                                                   |
| `public/favicon.svg`                  | `brand/favicon.svg`                       | Replace the sample file                                                    |
| `public/logo.svg`                     | `brand/logo.svg`                          | Copy, when the kit has a logo                                              |
| `public/images/<file>`                | `brand/images/<file>`                     | Copy each image. `images.yaml` is not copied                               |
| `public/fonts/<file>`                 | `brand/fonts/<file>`                      | Copy, when the kit has a `fonts/` folder                                   |
| `public/theme.css`                    | `brand/theme.css`                         | Copy, when the kit has one, then check it against the rules below          |
| `brand/brand.md`, `brand/tokens.yaml` | The same files                            | Keep a copy in the site, so that later changes stay on brand               |

Delete the sample files the brand kit does not replace: `content/pages/about.yaml` when the kit has no `about` page, and `content/posts/hello.md`.

## Theme values

The keys under `theme` in `tokens.yaml` are the keys under `theme` in `content/site.yaml`. Copy them as written, each value in quotation marks.

| `tokens.yaml`                  | `content/site.yaml`  | In the page                                                                     |
| ------------------------------ | -------------------- | ------------------------------------------------------------------------------- |
| `theme.background`             | `theme.background`   | `--bg`                                                                          |
| `theme.text`                   | `theme.text`         | `--text`                                                                        |
| `theme.accent`                 | `theme.accent`       | `--accent`                                                                      |
| `theme.font_body`              | `theme.font_body`    | `--font-body`                                                                   |
| `theme.font_heading`           | `theme.font_heading` | `--font-heading`                                                                |
| `theme.button_text` (optional) | `theme.button_text`  | `--button-text`. Without it, button labels are the background colour            |
| `theme.fonts` (optional)       | `theme.fonts`        | One stylesheet link for each entry, with an early connection to the font server |
| `extras.<key>`                 | Not in `site.yaml`   | `--<key>` in `public/theme.css`, with underscores written as dashes             |

An unquoted hex colour fails the build with `content/site.yaml: theme.background: missing`, because YAML reads `#` as the start of a comment. A bare "missing" on a colour usually means an unquoted `#`.

## Logo and fonts

- **Logo.** When the kit has `logo.svg`, `brand/site.yaml` has a `logo` group with `src: /logo.svg` and `alt`. Keep it in `content/site.yaml`. The header then shows the logo in place of the site name. If the kit has `logo.svg` and no `logo` group, add the group, with the site name as `alt`.
- **Web fonts.** `theme.fonts` lists the stylesheets that load the fonts. For Google Fonts it holds one `https://fonts.googleapis.com/css2?` address. For fonts the site serves itself it holds `/fonts/fonts.css`, and the kit's `fonts/` folder holds that file and the WOFF2 files it names. The build refuses any other address. If the kit names a font stylesheet from anywhere else, ask the owner to choose a Google Font or to supply the font files.
- **System fonts.** `theme.fonts` is absent. Write nothing.

Do not place the logo or load fonts in `theme.css`.

## `public/theme.css`

The site needs `public/theme.css` only when the brand kit has `extras`. It has one `:root` rule with a variable for each key in `extras`, then the rules that use those variables.

Check the file:

- It does not set `--bg`, `--text`, `--accent`, `--font-body`, `--font-heading` or `--button-text`.
- It has no `@import` and no `@font-face`.
- Every colour is a variable.
- Every selector is one the site renders. Remove a rule for anything else and tell the owner what you removed. The site renders these:
  - Page frame: `body`, `.wrap`, `header.site`, `header.site a.name`, `header.site a.name img`, `nav ul`, `nav a`, `nav a[aria-current]`, `main section`, `footer.site`.
  - Words: `h1`, `h2`, `h3`, `a`, `.button`, `.muted`, `blockquote`, `figure`, `figcaption`, `img`.
  - Sections: `.hero`, `.hero.has-image`, `.text`, `.image-text`, `.image-left`, `.image-right`, `.gallery`, `.gallery .grid`, `.quote`, `.cta`, `.post-list`.
  - Blog: `article`, `.posts`, `.tags`.
- It does not hide content, add words with `content:`, remove the `:focus-visible` outline, or load anything from another site.

## Pages

A file in `brand/pages/` is already in the site's page format. Copy it, then check these points.

- Every `type` is one of `hero`, `text`, `image_text`, `gallery`, `quote`, `call_to_action` and `post_list`.
- Every page starts with a `hero`, and no later section is a `hero`. Only a hero gives a page its main heading. The hero image is optional. If a page starts with another type, ask the owner for a heading and add a hero.
- Every image `src` is `/images/<file>` for a file you are writing to `public/images/`, or a full `https://` address.
- Every image has `alt` text, and the text matches `images/images.yaml`. An empty `alt` is right only for an image that is pure decoration. The logo `alt` and a post's `image_alt` must not be blank.
- Every button and menu link goes to a page in `content/pages/`, to `/blog`, or to a `mailto:`, `tel:` or `https://` address. The build does not check links, so check each one yourself.
- Every page has a `title` and a `description`.
- A page has a `post_list` section, or the menu links `/blog`, only when the kit includes a first post. A post with an `image` also needs `image_alt`.

When the mock in `brand/mock/` and a page file disagree, the page file wins. Tell the owner about the difference.

Keep the owner's words. Fix a spelling mistake, and ask before you change anything else.

## Checks before you show the owner

1. The preview build passes. Use `site_status`, and `build_log` when the build fails. On a computer, run `pnpm build` in the site folder. The build checks the image fields: the image of a `hero`, `image_text` and `gallery` section, the share images in `content/site.yaml`, pages and posts, the logo, and a local font stylesheet. It names each of those that is missing from `public/`. It does not check an image written inside Markdown words, a link, a full `https://` address, or the font files that `fonts.css` names. Check those yourself.
2. Contrast. Work out the WCAG 2 contrast ratio for each pair below. Do not trust the ratios written in `tokens.yaml`. Each ratio must be 4.5 or more.
   - `text` on `background`.
   - `text` blended at 70% with `background`, on `background`. The site shows dates and other small grey words this way.
   - `accent` on `background`. This pair is links and the current menu item.
   - The button label on `accent`. The label is `button_text`, or `background` when `button_text` is absent.
   - Each pair that `theme.css` creates, such as `text` on `--surface`.
3. If a pair fails, stop and ask the owner. Offer the nearest darker or lighter colour that passes, and say what changes. When only the button label fails, offer a `button_text` that passes.
4. Every image has alt text that says what the image shows.
5. Open the preview and read every page. Check that the logo and the favicon show, the fonts are the brand fonts, each image loads, each menu link and button works, and no sample words remain ("Your Name", "Hello, and welcome").
6. Read the words against the voice rules in `brand.md`.

## Show the owner

Send the owner the preview link. Preview links are not secret, so say that anyone who has the link can open it. Tell the owner:

- which pages you built,
- anything you changed from the brand kit, and why,
- which photos or font files are still waiting for the person who set up the site, and which sections wait on them.

Before you publish, check `url` in `content/site.yaml`. If it is `https://example.com` or another placeholder, ask the owner for the real address and propose that change first. Search results, the sitemap and the RSS feed all use `url`.

Publish only when the owner has looked at that exact preview and said yes.
