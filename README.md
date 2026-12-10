# homepage-kit

A way to build a simple website for a friend, run it in their own Cloudflare
account, and hand it over so they manage it by chatting with Claude.

The friend holds two accounts: Cloudflare (Workers Paid, with their domain)
and Claude Pro. Nothing is hosted by the author.

## Layout

- `packages/kit`: section components, blog, SEO helpers and redirects for the site.
- `packages/steward`: the Worker that acts as the friend's Claude connector. It
  proposes, publishes and undoes changes, and runs updates and backups.
- `templates/site-files`: a site whose content lives as files.
- `templates/site-emdash`: a site whose content lives in EmDash.
- `scripts/create-site`: sets up a new friend's site in their account.
- `spikes/`: throwaway experiments that settle open technical questions.
- `docs/`: notes and results.

## Licence

All rights reserved. See `LICENSE`. Each friend receives a written grant.
