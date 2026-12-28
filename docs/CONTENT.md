# Content: structure, entering and promoting

Two kinds of "content", with a different lifecycle:

| | What | Where it lives | How it travels |
|---|---|---|---|
| **Structure** | pages, fields (code) | in the repo | via **migrations** → into *all* environments on every deploy |
| **Content** | text, images | in the database + Bucket per environment | via **promotion** (separate from the deploy) |

Core rule: **structure is code and goes everywhere automatically; content is data and
you move it deliberately.** You don't sync content continuously — that would overwrite what an
editor changes in production.

## Where do you enter content?

- **Build phase:** in the **staging admin** (`/admin` of your staging deploy). Images land
  in the Bucket right away — exactly where production expects them too.
- **After go-live:** the client manages **production** themselves via the admin. No more promotion.

> Locally you only enter throwaway test content (your local database) — you don't promote it.

## Drafts, publishing and previews

Every global (content pages and core globals) works with drafts (`payload.config.ts`,
`withDrafts`):

- **Saving a draft:** the admin automatically saves as a draft while you type
  (autosave). The live site only changes on **Publish changes**.
- **Scheduling:** next to Publish → **Schedule publish** with a date and time. The jobs runner
  (`jobs.autoRun`, every minute) then publishes the draft; live within about a minute.
- **Live preview:** the **Live preview** button on the page; the site next to the form, with
  mobile/tablet/desktop. It refreshes on every autosave.
- **Shareable preview link:** sidebar → **Maak voorbeeldlink**. Works without login, valid for 7 days,
  always `noindex`. Shows the last saved version, including a draft. Whoever opens the link
  sees all drafts in that browser until they close it or open `/next/exit-preview`.
- **Who did what when:** the sidebar shows *Laatst aangepast door*; every version stores it.

Which URL belongs to a global: `custom: { path: '/contact' }` on the global, otherwise `/<slug>`
(`home` → `/`). Set `custom.path` anyway when the route folder differs from the slug; the sitemap
only uses an explicit `custom.path` for noindex/exclude. A content group without its own page
(shared top bar, footer texts): `custom: { page: false }` hides the SEO tab and previews the home page.

How it works: the site always reads the published version. `/next/preview` (signed
link or logged-in admin) turns on Next draft mode; `getContent()` then reads the latest
version, even if it is a draft. Code: `src/content/preview.ts` and `src/content/versions.ts`.

**Drafts are not public.** Without a login, REST and GraphQL always return the live version of a
global, also with `?draft=true`; `/versions` answers 403. Never published yet? Then the default
copy from the code. `withDrafts` arranges this for every global (`hideDraft`), so
`access: { read: () => true }` on a content group is safe. This does not cover collections: one
with drafts limits its own `read` to `_status: published` for visitors, see
`src/collections/SeoPages.ts`.

## History (versions)

Every content page keeps its last 50 versions (`payload.config.ts`), just like every
collection that is open via MCP. To restore: open the page in `/admin` → **Versions** →
**Restore**.

Each page gets its own `_<slug>_v` table for this. So a new page needs,
as always, `npm run migrate:create`.

## Media: share one Bucket between staging and production

The simplest setup: give staging **and** production the same `S3_*` variables (the same
Bucket). Then images are already shared, and a content promotion needs **no
file copying** — only the database rows that reference them.

(If you do want to keep them separate, you have to copy the Bucket contents separately during a promotion,
e.g. with `aws s3 sync` or `rclone`. Usually unnecessary for a client site.)

## Promoting content: staging → production

Once at go-live (or whenever you want to lift a fresh staging version to prod):

```bash
npm run promote -- --from "<STAGING_DATABASE_PUBLIC_URL>" --to "<PROD_DATABASE_PUBLIC_URL>" --yes
```

- Copies **only content**; the `users`/auth and migration tables on prod are left alone
  (prod keeps its own admin + history).
- Promoting again while prod already has content? Add **`--reset`** — the
  content on prod is then emptied first and replaced:
  ```bash
  npm run promote -- --from "$STAGING_URL" --to "$PROD_URL" --reset --yes
  ```
- Get the public URLs from Railway → Postgres → **Variables → `DATABASE_PUBLIC_URL`**
  (per environment).

> The script uses `pg_dump | psql` (type-correct). The `pg_dump` version must match the
> server; the script looks for the right one or gives a `brew install postgresql@<major>` hint.

## Getting a new page with text online fast (also for AI agents)

Received a design with the copy in it? Then the pitfall is: text you type in the
**admin** lives in the database and does **not** travel with `git push`. So put the design copy
in **code** — then it travels along and is live right after the deploy. Two ways,
use them together (hybrid):

- **Editable by the client** → a field with `defaultValue` = the copy. Ships in code, renders
  right away, stays editable in the admin. For `richText`, the `rich()` helper:
  ```ts
  import { rich } from './rich'
  { name: 'heroTitle', type: 'text', defaultValue: 'The headline from the design' }
  { name: 'intro', type: 'richText', defaultValue: rich('Paragraph 1.', 'Paragraph 2.') }
  ```
- **Fixed layout copy** → hardcode it directly in the route (`page.tsx`).
- **Images** → put the design files in `public/images/`. Render an editable image
  as `<Img field={c.heroImage} fallback="/images/hero.jpg" width={1200} height={800} />`
  — the static file ships with the push and shows until someone uploads something in the admin.
  Purely fixed images: `<Img fallback="/images/x.jpg" … />` without `field`. (No `defaultValue`
  on an `upload` field: that references a Bucket file and doesn't travel with git.)

That way a new page needs **no content promotion**; everything goes along with the push.
The promote flow above is purely for content that editors enter in the admin themselves after go-live.
Full step-by-step recipe: **[CLAUDE.md](../CLAUDE.md)** ("Getting a page online fast").
