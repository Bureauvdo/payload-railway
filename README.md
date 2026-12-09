# Payload CMS + Next.js starter for Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/payload)

A starter for marketing and company websites where **developers build the pages** in
Next.js and **editors change the text and images** in Payload (`/admin`). Built for
agencies that run many client sites, but just as usable for a single site.

Content is **field-level, ACF-style**: you define named fields, then pull them into your
own hand-built pages by key — you decide where each field goes, not Payload. No
block/page-builder.

> **This repo is the template.** For your own site, don't develop in it — make your own copy
> and point Railway at it. Start at **[docs/NEW-SITE.md](docs/NEW-SITE.md)**. Building/editing
> the template itself? Read **[CLAUDE.md](CLAUDE.md)** first.

Runs on **Railway**: a **Postgres** service (database) + a **Bucket** (media). One click on
the button above provisions both, wired to the app, with `PAYLOAD_SECRET` generated.

## Quick start

1. Click **Deploy on Railway** above. Railway creates the app, Postgres and a Bucket.
2. Open `https://<your-app>.up.railway.app/admin` and create the first user.
3. Make it yours: create a repo from this template (**Use this template** on GitHub), then
   in Railway point the app service at your copy (**Settings → Source**). Every push deploys.
4. Set `SITE_URL` to your live domain once you go live. Until then every host is `noindex`.

Step by step, with the start command and migrations: **[docs/NEW-SITE.md](docs/NEW-SITE.md)**.

## What's included

- **Field-level content** (ACF-style): typed fields per page, placed anywhere in your own layout.
- **SEO**: per-page title/description, canonical URLs, `sitemap.xml`, `robots.txt`,
  `redirects.json` for 301s, `noindex` on every host except `SITE_URL`.
- **SEO landing pages** and **redirects** that editors manage in the admin.
- **Consent Mode v2 + Google Tag Manager**, only on the live domain.
- **MCP endpoint** (`/api/mcp`): edit copy from Claude or other AI tools with per-person API keys.
- **Email** via SMTP or Microsoft 365, chosen with environment variables.
- **Migrations on every deploy** (`npm run migrate && npm start`), CI with a schema check.

## Run it locally

After you have your own copy (see [docs/NEW-SITE.md](docs/NEW-SITE.md)):

```bash
npm install
npm run setup        # creates .env with a unique PAYLOAD_SECRET
# then set DATABASE_URI in .env → a Postgres (Railway public URL, or a local Postgres)
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin → **create the first user** (or `npm run seed` for a fresh DB)

Locally, image uploads fall back to `./media` when the `S3_*` vars are unset. Full local
workflow (which database, adding fields, migrations): **[docs/DEVELOPING.md](docs/DEVELOPING.md)**.

## The idea

You build a normal Next.js page and drop in content fields wherever you want:

```tsx
// src/app/(frontend)/page.tsx — you own the layout
import { getContent, Img, Rich } from '@/content'

export default async function HomePage() {
  const c = await getContent('home') // typed: c.heroTitle, c.heroImage, …
  return (
    <>
      <h1>{c.heroTitle}</h1>
      <Img field={c.heroImage} />
      <MyOwnComponent />
      <Rich field={c.intro} />
    </>
  )
}
```

Your non-dev colleagues fill in the fields at **/admin → Content**. The field order in
Payload only affects the admin form — on the site you place fields anywhere.

## Add a page

```bash
npm run new:page      # interactive wizard — does all 4 steps
```

Or by hand (define fields → register in `globals.ts` → `generate:types` → build the route).
Full guide with examples: **[docs/content-fields.md](docs/content-fields.md)**.

## Helpers (`@/content`, server-only)

| Helper | Use for |
|--------|---------|
| `getContent('home')` | fetch a page's values, fully typed |
| `<Img field={c.x} />` | an `upload` (image) field → `next/image` |
| `<Rich field={c.x} />` | a `richText` field |
| `{c.x}` | plain `text` / `textarea` / `number` / … fields |

## Commands

| Command | Does |
|---------|------|
| `npm run setup` | create `.env` with a unique secret (new site) |
| `npm run seed` | first admin user + home content |
| `npm run dev` | dev server |
| `npm run new:page` | add a page (wizard) |
| `npm run generate:types` | regenerate types (after a content field change) |
| `npm run migrate:create -- <name>` / `npm run migrate` | create / apply a database migration |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` / `npm start` | production |

## Docs (read in this order)

The guides in `docs/` are written in Dutch; [CLAUDE.md](CLAUDE.md) is in English.

1. **[docs/NEW-SITE.md](docs/NEW-SITE.md)** — start a site: copy the template, deploy on Railway, point Railway at your copy.
2. **[docs/DEVELOPING.md](docs/DEVELOPING.md)** — day-to-day local development.
3. **[docs/content-fields.md](docs/content-fields.md)** — add pages & fields (with examples).
4. **[docs/CONTENT.md](docs/CONTENT.md)** — content model + promoting content staging → prod.
5. **[docs/DEPLOY-RAILWAY.md](docs/DEPLOY-RAILWAY.md)** — the Railway setup (Postgres + Bucket + vars) and deploys.
6. **[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)** — concrete build/deploy failures and their fixes.
7. **[docs/MAINTAINING.md](docs/MAINTAINING.md)** — optional: many sites from one template + pushing template fixes to them.
8. **[docs/MCP.md](docs/MCP.md)** — let editors change copy via Claude (MCP).
9. **[docs/SEO.md](docs/SEO.md)** and **[docs/EMAIL.md](docs/EMAIL.md)** — SEO, tracking, go-live checklist; outgoing mail.
10. **[CLAUDE.md](CLAUDE.md)** — full working guide for building in the template (also for AI agents).

## Stack

Next.js 16 (App Router) · Payload CMS 3 · Postgres · React 19 · TypeScript. Hosted on
Railway (Postgres service + Bucket for media).
