# Build the first site from a brand kit

This guide is for Claude. Follow it when the owner gives you a brand kit and the site still has its sample content. A brand kit is a folder named `brand/` that the owner made in Claude Design. It holds the words, colours, fonts, logo, images and page outlines for the first version of the site.

Read `SITE_GUIDE.md` first. It lists every field and section type the site accepts.

## Before you write anything

1. Read every text file in the brand kit: `brand.md`, `tokens.yaml`, `site.yaml`, each file in `pages/`, `images/images.yaml`, and `theme.css` when there is one.
2. Check that the brand kit is complete. It needs `brand.md`, `tokens.yaml`, `site.yaml`, `pages/index.yaml` and `favicon.svg`. Every image a page names needs an entry in `images/images.yaml` and a file.
3. Sort the files into text files and other files. Text files are Markdown, YAML, CSS and SVG. Photos (JPG, PNG, WebP) and font files (WOFF2) are not text.
4. If you work through the site connector, you can write text files only. Tell the owner which photos and font files are waiting, and ask the person who set up the site to add them to `public/images/` and `public/fonts/`. Build the rest now. Do not point a page at an image file that is not in the site yet.
5. If anything is missing or breaks a rule below, ask the owner. Do not invent a colour, a font, a price, a date or a quotation.

## Files to write

Write all of these in one proposal.

| Site file                             | Source                                    | How                                                                                                |
| ------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `content/site.yaml`                   | `brand/site.yaml` and `brand/tokens.yaml` | Copy `site.yaml`, then add the `theme` group from `tokens.yaml` as written                         |
| `content/pages/<name>.yaml`           | `brand/pages/<name>.yaml`                 | Copy each file unchanged                                                                           |
| `public/favicon.svg`                  | `brand/favicon.svg`                       | Replace the sample file                                                                            |
| `public/logo.svg`                     | `brand/logo.svg`                          | Copy, when the kit has a logo                                                                      |
| `public/images/<file>`                | `brand/images/<file>`                     | Copy each image. `images.yaml` is not copied                                                       |
| `public/fonts/<file>`                 | `brand/fonts/<file>`                      | Copy, when `fonts.source` is `self_hosted`                                                         |
| `public/theme.css`                    | `brand/theme.css`, `tokens.yaml`          | Copy, then check it against the rules below. Write it yourself when the kit needs one and has none |
| `brand/brand.md`, `brand/tokens.yaml` | The same files                            | Keep a copy in the site, so that later changes stay on brand                                       |

Delete the sample files the brand kit does not replace: `content/pages/about.yaml` when the kit has no `about` page, and `content/posts/hello.md`.

## Theme values

The five keys under `theme` in `tokens.yaml` are the five keys under `theme` in `content/site.yaml`. Copy them as written, each in quotation marks.

| `tokens.yaml`        | `content/site.yaml`  | CSS variable                                                        |
| -------------------- | -------------------- | ------------------------------------------------------------------- |
| `theme.background`   | `theme.background`   | `--bg`                                                              |
| `theme.text`         | `theme.text`         | `--text`                                                            |
| `theme.accent`       | `theme.accent`       | `--accent`                                                          |
| `theme.font_body`    | `theme.font_body`    | `--font-body`                                                       |
| `theme.font_heading` | `theme.font_heading` | `--font-heading`                                                    |
| `extras.<key>`       | Not in `site.yaml`   | `--<key>` in `public/theme.css`, with underscores written as dashes |

An unquoted hex colour fails the build with "expected string, received null", because YAML reads `#` as the start of a comment.

## `public/theme.css`

The site needs `public/theme.css` when the brand kit has a logo, `extras`, or fonts that are not system fonts. Build it in this order.

1. Fonts. For `fonts.source: google`, the first line is `@import url("<import_url>");`. For `self_hosted`, write one `@font-face` rule for each file, with `src: url("/fonts/<file>") format("woff2")` and `font-display: swap`. For `system`, write nothing.
2. One `:root` rule with a variable for each key in `extras`.
3. The logo rule, when the kit has `logo.svg`. It shows the logo in place of the site name and keeps the name for screen readers. Set `width` from the shape of the logo: the height multiplied by the width of the `viewBox`, divided by its height.

   ```css
   header.site a.name {
     display: block;
     width: 11rem;
     height: 2.5rem;
     background: url("/logo.svg") left center / contain no-repeat;
     overflow: hidden;
     white-space: nowrap;
     text-indent: 100%;
   }
   ```

4. The rules from `brand/theme.css`.

When `brand/theme.css` already has the font lines, the `:root` rule or the logo rule, keep one copy of each.

Check the result:

- It does not set `--bg`, `--text`, `--accent`, `--font-body` or `--font-heading`.
- Every colour is a variable.
- Every selector is one the site renders. Remove a rule for anything else and tell the owner what you removed. The site renders these:
  - Page frame: `body`, `.wrap`, `header.site`, `header.site a.name`, `nav ul`, `nav a`, `nav a[aria-current]`, `main section`, `footer.site`.
  - Words: `h1`, `h2`, `h3`, `a`, `.button`, `.muted`, `blockquote`, `figure`, `figcaption`, `img`.
  - Sections: `.hero`, `.hero.has-image`, `.text`, `.image-text`, `.image-left`, `.image-right`, `.gallery`, `.gallery .grid`, `.quote`, `.cta`, `.post-list`.
  - Blog: `article`, `.posts`, `.tags`.
- It does not hide content, add words with `content:`, remove the `:focus-visible` outline, or load anything from another site apart from the Google Fonts `@import`.

## Pages

A file in `brand/pages/` is already in the site's page format. Copy it, then check these points.

- Every `type` is one of `hero`, `text`, `image_text`, `gallery`, `quote`, `call_to_action` and `post_list`.
- Only the first section of a page is a `hero`.
- Every image `src` is `/images/<file>` for a file you are writing to `public/images/`, or a full `https://` address. The build does not check that an image file exists, so check each one yourself with `list_files`.
- Every image has `alt` text, and the text matches `images/images.yaml`.
- Every button and menu link goes to a page in `content/pages/`, to `/blog`, or to a `mailto:`, `tel:` or `https://` address.
- Every page has a `title` and a `description`.
- A page has a `post_list` section, or the menu links `/blog`, only when the kit includes a first post.

When the mock in `brand/mock/` and a page file disagree, the page file wins. Tell the owner about the difference.

Keep the owner's words. Fix a spelling mistake, and ask before you change anything else.

## Checks before you show the owner

1. The preview build passes. Use `site_status`, and `build_log` when the build fails. On a computer, run `pnpm build` in the site folder.
2. Contrast. Work out the WCAG 2 contrast ratio for each pair below. Do not trust the ratios written in `tokens.yaml`. Each ratio must be 4.5 or more.
   - `text` on `background`.
   - `text` blended at 70% with `background`, on `background`. The site shows dates and other small grey words this way.
   - `accent` on `background`. This pair is links, and also buttons, because a button label is the background colour.
   - Each pair that `theme.css` creates, such as `text` on `--surface`.
3. If a pair fails, stop and ask the owner. Offer the nearest darker or lighter colour that passes, and say what changes.
4. Every image has alt text that says what the image shows.
5. Open the preview and read every page. Check that the logo and the favicon show, the fonts are the brand fonts, each image loads, each menu link and button works, and no sample words remain ("Your Name", "Hello, and welcome").
6. Read the words against the voice rules in `brand.md`.

## Show the owner

Send the owner the preview link. Preview links are not secret, so say that anyone who has the link can open it. Tell the owner:

- which pages you built,
- anything you changed from the brand kit, and why,
- which photos or font files are still waiting for the person who set up the site.

Publish only when the owner has looked at that exact preview and said yes. Do not publish while a page names an image file that is not in the site.
