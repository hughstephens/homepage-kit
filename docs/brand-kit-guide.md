# Make your brand kit in Claude Design

Before your website is built, you decide how it looks and sounds. In this guide you make a brand kit: one folder that holds your words, colours, fonts, logo, pictures and a plan for each page. Claude then builds the first version of your site from that folder, without guessing.

You make the brand kit in Claude Design, the design tool inside the Claude app. You do not need to know anything about design or code. Each step gives you a prompt to copy and paste, a list of things to check, and a note on what to save.

Allow about two hours. You can stop after any step and come back.

## Before you start

Gather these things first.

- Your Claude account, open in a web browser on a computer. A phone works for small changes, but a computer is better for this job.
- Five to ten of your own photos, if your site will show photos. Use pictures you took or have permission to use.
- Your logo, if you have one. Any file type is fine.
- Two or three websites you like the look of, and one sentence on why.
- Something you have written in your own words, such as an email to a customer or a social media post.

Your site is built from a small set of building blocks. That keeps it fast and hard to break, and it also means some designs are not possible. Step 1 tells Claude Design the limits, so everything it makes for you can be built.

## Step 1. Start a design and give it the rules

1. Open Claude and start a new chat.
2. In the message box, choose **Output**, then **Design**. If you cannot see that choice, start your message with "Make a design".
3. Paste the prompt below and send it.

```text
I am making a brand kit for a small website. Please keep everything for this job in one design project, and treat the rules below as fixed for the whole project.

The website is built from a kit with fixed building blocks. Only design what the kit can build.

THEME. The kit takes these values:
- background: the page background colour
- text: the colour of all words
- accent: the colour of links and buttons. A button is filled with the accent colour.
- button_text (optional): the colour of button labels. Without it, button labels are the background colour.
- font_body: the font for body words
- font_heading: the font for headings, the menu and buttons
A few extra values are allowed, such as one second accent colour, one tinted background for a single block, and one corner radius.

HEADER. The top of every page shows one logo (an SVG image, 44 pixels tall) or the site name as words, never both.

PAGE LAYOUT. Every page is one column of sections, stacked, at most 1088 pixels wide, with the site name or logo and a short menu at the top and a footer at the bottom. There are seven section types and no others:
1. hero: a big heading, one or two lines of words, one optional image beside the words (never behind them), one optional button
2. text: an optional heading, then words, lists and links
3. image_text: one image beside some words, image on the left or the right
4. gallery: an optional heading and a grid of images with optional captions
5. quote: one quotation, with an optional name and role
6. call_to_action: a heading, one line of words, one button
7. post_list: a list of recent blog posts

NOT POSSIBLE. No words on top of images. No full-width colour bands. No forms, maps, videos, sliders, pricing tables or columns of cards. One button style. One light colour scheme, no dark mode.

For now, reply with a one-paragraph summary of these rules so I know you have them. Do not design anything yet.
```

**Check before you move on.** The summary names the theme values, the logo rule and seven section types.

**Save.** Nothing yet. Stay in this design for every step that follows.

## Step 2. Write the brief

The brief says what the site is for and who visits it. Fill in the square brackets before you send the prompt.

```text
Help me write a short brief for my website. Here is what I know:

- Who I am and what I do: [two or three sentences]
- Where I am: [town or region, or "online only"]
- Who I want to visit the site: [for example: local families, other gardeners, people hiring a photographer]
- The one thing I most want a visitor to do: [for example: email me, book a class, read my writing]
- What the site is not for: [for example: it is not a shop]
- Websites I like, and why: [addresses and one sentence each]

Ask me up to five questions about anything that is unclear, one at a time. Then write the brief as four short points: what the site is for, who visits, the one thing a visitor should do, and what the site is not. Use plain words. Show it on the canvas on a page titled "Brief".
```

**Check before you move on.**

- A stranger who reads the brief can say what you do and where.
- There is exactly one "thing a visitor should do".
- Nothing in the brief is untrue or exaggerated.

**Save.** The "Brief" page stays in your design. You collect everything at the end.

## Step 3. Find your voice

Your site should sound like you. Paste a real piece of your own writing into this prompt.

```text
Now the voice of the site. Here is something I wrote in my own words:

[paste an email, a post, or a paragraph you wrote]

From this sample and the brief, write:
1. Three to six rules for how I write. Make each rule something a writer can follow, such as "Say I, not we" or "Name the price".
2. Five example lines that sound like me. Write them for real places on my site: a home page headline, a line under it, a button label, a sentence about what I do, and a closing line that asks the visitor to act.
3. Three lines that do not sound like me, so that a writer knows what to avoid.
4. A short "do" list and a short "do not" list for words and pictures.

Use the spelling of [Australian, British or American] English. Do not use sales talk or exclamation marks unless my sample does. Add this to the canvas on a page titled "Voice".
```

**Check before you move on.**

- Read the five example lines aloud. Each one sounds like something you would say.
- The "do not sound like me" lines make you wince a little. If they sound fine to you, tell Claude Design, and ask for the rules again.
- The button label is two to four words.

**Save.** The "Voice" page.

## Step 4. Choose your colours

Your site uses three main colours: a background, a text colour, and an accent colour for links and buttons. Button labels are the background colour unless you choose a separate label colour. Colours must be easy to read for people with poor eyesight. "Contrast" is the measure of how much two colours differ, written as a ratio such as 7:1. A bigger first number is easier to read.

```text
Now the colours. Propose three different palettes that suit the brief and the voice. [Optional: I like these colours: ... I dislike these: ...] [Optional: match the colours of the logo I have attached.]

Each palette has:
- background: a light colour for the page
- text: a dark colour for all words
- accent: one colour for links and buttons
- button_text (optional): a colour for button labels, only if the background colour is hard to read on the accent
- accent_2 (optional): a second accent, for small touches only
- surface (optional): a soft tint for the background of one block

Rules, using WCAG 2 contrast ratios:
- text on background: 7:1 or more
- accent on background: 4.5:1 or more. This pair is links, and also buttons when the label is the background colour.
- If you include button_text: button_text on accent is 4.5:1 or more.
- If you include surface: text on surface and accent on surface are both 4.5:1 or more.
- If you include accent_2: accent_2 on background is 4.5:1 or more.

Show each palette on the canvas as swatches with six-digit hex values, a sample paragraph, a sample link and a sample button. Under each palette, list every pair with its contrast ratio. Title the page "Colours".
```

When you have picked one, send this.

```text
I choose palette [number]. [Optional: make the accent a little darker, warmer, cooler.] Remove the other two palettes and keep the chosen one on the "Colours" page, with its hex values and contrast ratios.
```

**Check before you move on.**

- Check the sums yourself, because a design tool can get contrast ratios wrong. Open the [WebAIM contrast checker](https://webaim.org/resources/contrastchecker/). Enter your text colour as the foreground and your background colour as the background. The ratio must be 7 or more. Then enter your accent colour as the foreground. The ratio must be 4.5 or more. If you chose a button label colour, enter it as the foreground and your accent colour as the background. That ratio must also be 4.5 or more.
- If a pair fails, tell Claude Design: "The accent is only [ratio] against the background. Darken it until it passes 4.5:1."
- Look at the sample button. You can read its label without effort.

**Save.** The "Colours" page. Write the three main hex values somewhere safe as well.

## Step 5. Choose your fonts

Your site uses two fonts at most: one for headings and one for body words. The site supports three kinds of font.

- **Fonts already on every phone and computer**, such as Georgia or the device's own font. These load fastest and cost nothing.
- **Google Fonts.** These are free. Your site loads them from Google, so a visitor's browser contacts Google when it opens your site.
- **A font you have bought.** This works only if your licence allows use on a website. The person who set up your site must add the font files for you.

```text
Now the fonts. Propose three pairings of a heading font and a body font that suit the brief and the voice.

Rules:
- Use fonts from Google Fonts, or fonts that are already on every phone and computer. No other sources.
- At most two font families per pairing. Using one family for both is fine.
- The body font must be easy to read in long paragraphs at 18 pixels.
- For each font, give a fallback list that ends in serif or sans-serif, for example: Fraunces, Georgia, serif.

The site sets the sizes itself: body words are 18 pixels, and the main heading is between 35 and 54 pixels depending on the screen. Show each pairing on the canvas at those sizes, in my chosen colours, with a heading, a paragraph of my real words, the menu and a button. Title the page "Type".
```

When you have picked one, send this.

```text
I choose pairing [number]. Remove the other two. On the "Type" page, write down for each font: its exact name on Google Fonts (or "system font"), the weights I need (regular and italic for body words, one bold weight for headings), and the fallback list.
```

**Check before you move on.**

- You can read the sample paragraph comfortably, on your phone as well.
- For a Google Font, search for the exact name at [fonts.google.com](https://fonts.google.com) and confirm it is there.
- The letters you use often look right. Check your own name, any accented letters, and numbers such as prices.

**Save.** The "Type" page.

## Step 6. Make your logo and browser icon

Your site shows either a logo or your site's name at the top left of every page. The logo is 44 pixels tall. It also needs a favicon, the tiny square picture in the browser tab. Both must be SVG files. SVG is a picture format that stays sharp at any size.

If you have a logo already, attach it to your message and use the first prompt. If you do not, use the second.

```text
I have attached my logo. Redraw it as a clean SVG for the top of my website. Keep it faithful to the original. Then make a favicon from its simplest part.
```

```text
Design a simple wordmark for the top of my website. The name is "[your site name]". Propose three options that use my heading font and my colours. Each option may have one small, simple mark beside the name. Then propose a favicon to match each option.
```

Add these rules to the end of whichever prompt you use.

```text
Rules for the logo:
- Wider than it is tall, and readable at 44 pixels tall on my background colour.
- Use only my brand colours.
- Convert the letters to shapes (outlines), so the logo does not depend on a font.
- Plain SVG with a viewBox. No photos inside it, no shadows, no gradients.

Rules for the favicon:
- Square, and readable at 16 pixels. Use one letter or one simple shape.
- Plain SVG with a viewBox of 0 0 32 32.

Show the logo at 44 pixels tall on my background colour, and show the favicon at 16, 32 and 64 pixels. Title the page "Logo".
```

**Check before you move on.**

- Shrink the browser window, or step back from the screen. You can still read the logo.
- At 16 pixels the favicon is a clear shape, not a smudge.
- The name is spelled correctly, with the capital letters you want.

**Save.** The "Logo" page, with one logo and one favicon chosen.

A plain name with no logo is also fine. If you prefer that, skip the logo and make only the favicon.

## Step 7. Choose your pictures

Your own photos are the best pictures for your site. Visitors want to see the real you, your real work and your real place. Do not count on Claude Design to make photos for you. If it offers made-up pictures, use them only to hold a place until you have real ones.

You need:

- one picture for the top of the home page,
- one or two pictures to sit beside words,
- three to six pictures for a gallery, all the same shape, if you want a gallery.

Attach your photos to this message.

```text
I have attached my photos. Now the pictures for the site.

1. Write three or four rules for my picture style, based on the brief and on the photos that work best. Cover light, background, how close the camera is, and what never to show.
2. Pick the best photo for the top of the home page, one or two to sit beside words, and three to six for a gallery. Say why for each. Tell me if any photo is too dark, too small or blurred to use.
3. For each photo you pick, write alt text: one plain sentence that says what the picture shows, for people who cannot see it. Do not start with "Image of".
4. Give each picked photo a short file name in lowercase with dashes, such as hero-studio.jpg.
5. If I am missing a picture, tell me what to photograph. Describe the shot in one sentence.

[Optional: I have no photos for the gallery. Draw three simple flat illustrations in my brand colours instead, as SVG.]

Show the picked pictures on the canvas with their file names, where each one goes and its alt text. Title the page "Pictures".
```

**Check before you move on.**

- You own every picture, or you have permission to use it. Every person who can be recognised in a photo has agreed.
- Each alt text is true. Read each one and look at its picture.
- The gallery pictures are all the same shape: all square, or all wide.

**Save.** The "Pictures" page. Then put the photo files you picked in one folder on your computer and rename each file to the name on the page. Export each photo at most 1600 pixels wide, as a JPG. A larger photo makes your site slow to open. You send this folder with your brand kit.

## Step 8. Design the home page look

Now you see it all together. This step makes one picture of your home page, built only from the building blocks your site has.

```text
Now design the home page look: one artboard, 1280 pixels wide, that shows the whole home page from top to bottom. Use my colours, fonts, logo, pictures and voice.

Build it only from the seven section types in the rules I gave you at the start: hero, text, image_text, gallery, quote, call_to_action and post_list. Start with a hero. Use between four and seven sections. Follow every rule in the "NOT POSSIBLE" list.

At the top put my logo on the left and a menu on the right with these pages: [for example: Home, Classes, About]. At the bottom put a one-line footer.

Write real words in my voice, using facts from the brief. Where you do not know a fact, such as a price, a date or a customer's quotation, write it in [square brackets] so I can fill it in. Do not make facts up.

Beside each section, add a small label with its section type. Then show the same page at 390 pixels wide, as on a phone. Title the page "Home page look".
```

**Check before you move on.**

- Every section has a label, and every label is one of the seven types.
- No words sit on top of a picture. No block has two buttons.
- Every fact is true. Replace each line in square brackets with the real fact, or ask Claude Design to remove the line. Never publish a quotation that nobody said.
- The page makes clear, without scrolling, what you do and what the visitor should do next.
- The phone version is readable.

To change one part, click it on the canvas and leave a comment, or describe the change in the chat.

**Save.** The "Home page look" page.

## Step 9. Plan the other pages

Most small sites need two to four pages. List yours in the prompt.

```text
Now the other pages. I want these pages: [for example: Classes, About]. For each page, write an outline as a list of sections, using only the seven section types. For each section give the type and the real words in my voice. Put any fact you do not know in [square brackets].

Keep each page short. Start each page with a hero section. The hero gives the page its main heading, and its image is optional. End each page with a way to contact me or a call_to_action.

My contact details for buttons and links: [email address, and phone number if you want it on the site].

Show each outline on the canvas on a page titled "Pages". You do not need to draw these pages.
```

**Check before you move on.**

- Every page in your menu has an outline, and every outline starts with a hero.
- Every fact is true, and no square brackets remain.
- Each page ends with a way to reach you.

**Save.** The "Pages" page.

## Step 10. Put the brand kit together

This last prompt asks Claude Design to turn everything into the files Claude needs to build your site. It is long because the file layout must be exact. Fill in the four square brackets at the top.

```text
Now assemble everything in this project into a brand kit: a folder named "brand" with the files below. Use exactly these file names and exactly these field names. Use only decisions we made in this project. If something is missing, ask me. Do not invent it.

My details:
- Site name: [name]
- Web address: [https://your-address, or "not chosen yet"]
- My name, as the author: [name]
- Language code: [en-AU, en-GB, en-US or another]

FILES

1. brand/brand.md
A Markdown file with these headings in this order:
"## Brief" (what the site is for, who visits, the one thing a visitor should do, what the site is not)
"## Voice" (the voice rules), with "### Lines that sound like [my first name]" and "### Lines that do not" under it
"## Do and do not"
"## Look" (one line each for colours, type, logo and pictures)

2. brand/tokens.yaml
A YAML file with exactly this shape. Put every value in double quotation marks. Colours are six-digit hex values.

theme:
  background: "#......"
  text: "#......"
  accent: "#......"
  font_body: "a CSS font list that ends in serif or sans-serif"
  font_heading: "a CSS font list that ends in serif or sans-serif"
  button_text: "#......"
  fonts:
    - "https://fonts.googleapis.com/css2?family=...&display=swap"
extras:
  accent_2: "#......"
  surface: "#......"
  radius: "4px"
contrast:
  - foreground: "text"
    background: "background"
    ratio: 0.00
    use: "Body words and headings"

Notes for tokens.yaml:
- Leave out any line under extras that we did not choose. Leave out extras if there are none.
- Leave out button_text unless we chose a separate colour for button labels.
- fonts holds one Google Fonts address that names both fonts. It requests only regular, italic and one bold weight of the body font and one bold weight of the heading font. Leave out fonts if both fonts are system fonts.
- In a font list, put single quotation marks around a font name that contains a space or a digit.
- No colour or font list may contain any of these characters: < > { } ; \
- Under contrast, list these pairs with their WCAG 2 ratios: text on background, "text at 70%" on background, accent on background, button_text on accent (if we chose button_text), and one entry for every other pair of colours that puts words on a background.

3. brand/site.yaml
name: the site name
url: the web address (use https://example.com if not chosen yet)
description: one sentence about the site, for search results
language: the language code
author: my name
logo: a group with src: "/logo.svg" and alt: the site name. Leave logo out if I chose to show the site name as words.
nav: a list of the menu items, each with label and href. Home is "/". Other pages are "/" plus the page file name.
footer: one line for the bottom of every page

4. brand/pages/index.yaml, and one file for each other page, such as brand/pages/about.yaml
File names are lowercase words joined by dashes. Each file has:
title: the page title for the browser tab and search results
description: one or two sentences for search results
sections: the list of sections, in order. The first section of every page is a hero, and no later section is a hero.

Each section has a type and only the fields listed for that type:
- type: hero. Fields: heading, text (optional), image (optional), button (optional)
- type: text. Fields: heading (optional), body
- type: image_text. Fields: heading (optional), body, image, image_side ("left" or "right")
- type: gallery. Fields: heading (optional), images (a list; each has src, alt and an optional caption)
- type: quote. Fields: quote, author (optional), role (optional)
- type: call_to_action. Fields: heading, text (optional), button
- type: post_list. Fields: heading (optional), count (optional)
An image has src and alt. src is "/images/" plus the file name. A button has label and href. An href starts with "/", "https://", "mailto:" or "tel:".
body and text may use Markdown for bold, lists and links. Use a YAML block (a line ending in |) for a body with more than one paragraph.
Use the final words from the "Home page look" and "Pages" pages. No square brackets may remain.

5. brand/images/images.yaml
A list with one entry for each picture on the "Pictures" page:
- file: the file name
  kind: "photo" or "illustration"
  alt: the alt text, the same words as in the page files
  used_in:
    - page: the page file name without ".yaml"
      section: the section type

6. brand/logo.svg and brand/favicon.svg
The chosen logo and favicon as plain SVG files. Leave out logo.svg if I chose to show the site name as words.

7. brand/images/
Any illustrations you drew, as SVG files. I will add my own photo files myself.

8. brand/theme.css (only if needed)
Leave this file out unless we chose a corner radius, a second accent or a tinted block. If it is needed, it contains one ":root" rule that sets a variable for each value under extras (accent_2 becomes --accent-2), followed by short rules that use those variables. Use only these selectors: h1, h2, h3, a, img, blockquote, figcaption, .button, .hero, .text, .image-text, .gallery, .quote, .cta, .post-list, header.site, footer.site, nav a. Every colour in it must be a variable. Do not set --bg, --text, --accent, --font-body, --font-heading or --button-text. Do not load fonts or place the logo in it.

WHEN YOU HAVE MADE THE FILES
1. Show me the full contents of every text file in the chat, each in its own code block, with its path above it. Include the SVG files.
2. Check your own work and tell me the result of each check: every section type is one of the seven, every page starts with a hero, every picture in the page files has an entry in images.yaml, every menu item has a page file, no square brackets remain, and every contrast ratio is 4.5 or more.
3. Also export the "Home page look" page so I can keep it for reference.
```

**Check before you move on.**

- Claude Design reports that every check passed. If one failed, ask it to fix that item and run the checks again.
- The chat shows the contents of `brand.md`, `tokens.yaml`, `site.yaml`, each page file, `images.yaml`, `favicon.svg`, and `logo.svg` if you have a logo.
- The three main colours in `tokens.yaml` match the hex values you wrote down in step 4.

**Save.** Follow these steps.

1. Click **Export** at the top right of the design, and choose the download as a .zip file.
2. Open the downloaded file and look for the `brand` folder with the files listed above.
3. If the folder or any file is missing, make the folder yourself. Create a folder named `brand` on your computer. For each file shown in the chat, copy the contents of its code block into a plain text file with the same name. Use TextEdit on a Mac (choose **Format**, then **Make Plain Text**) or Notepad on Windows.
4. Put your photo folder from step 7 inside `brand`, and name it `images`. If `brand/images` exists already, move your photos into it.
5. Export the "Home page look" page as a PDF, and put the PDF in a folder named `mock` inside `brand`.

## Step 11. Hand over your brand kit

Send the whole `brand` folder to the person who set up your site. Compress it into one .zip file first: on a Mac, right-click the folder and choose **Compress**. On Windows, right-click it and choose **Send to**, then **Compressed (zipped) folder**.

That person, or Claude working for you, builds the first version of the site from your brand kit. You then get a preview link. A preview is a draft of your site at a temporary address. Anyone who has the link can open the draft, so share the link with care. Your real address shows nothing new until you say yes.

When you open the preview, check these things.

- The colours, fonts and logo match your brand kit.
- Every picture is yours and is in the right place.
- Every word is true and sounds like you.
- The menu and every button go where you expect.

If you had not chosen a web address when you made the brand kit, give the real address now. The site cannot go live without it.

Say what you want changed in plain words, such as "make the headline shorter" or "swap the second picture". When you are happy, say so, and the site goes live.

## If something goes wrong

- **Claude Design drew something the rules do not allow**, such as words on a photo. Tell it: "This breaks the rules from the start of the project. Rebuild it using only the seven section types."
- **Claude Design seems to have forgotten the rules.** Paste the step 1 prompt again in the same design.
- **Your comment on the canvas did not register.** Paste the same feedback into the chat.
- **The chat shows an error.** Start a new chat inside the same design project and carry on from the step you were on.
- **You changed your mind about a colour or a font after step 10.** Change it in the design, then send the step 10 prompt again. Replace the old `brand` folder with the new one.
