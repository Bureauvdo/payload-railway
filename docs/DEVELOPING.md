# Developing locally (once the template runs on Railway)

This guide covers **day-to-day development**: you already have the template running on
Railway (Postgres + app + Bucket) and now want to work on the site locally.

> **Still working in the template itself?** Don't. First create your own
> copy repo per client — see [NEW-SITE.md](NEW-SITE.md). Below, "the repo" is your
> site repo, not the template.

## How it fits together

| What | Where |
|-----|------|
| **Code** (pages, layout, CSS, field definitions) | in the repo → push → Railway deploys |
| **Database** (text content, relations) | a **Postgres service** on Railway |
| **Media** (images) | the **Bucket** (S3) on Railway; locally → `./media` |

Locally you run exactly the same code, just against a database + storage of your
choice. You do **not** need to replicate Railway — you simply connect to it (or
use a local database).

---

## 1. Set up the repo locally (once)

```bash
git clone https://github.com/<org>/<your-repo>.git
cd <your-repo>
npm install
npm run setup      # creates .env with a unique PAYLOAD_SECRET
```

## 2. Set up a local database

You fill in `DATABASE_URI` in `.env` — it points to a **local** Postgres:

Use a **local Postgres**. The schema is **not** pushed automatically:
your database is brought up to date through migrations — the same ones as in production. So with an
empty database, run `npm run migrate` first (this also happens automatically on boot).

```bash
# with Docker:
docker run --name pg -e POSTGRES_PASSWORD=pw -p 5432:5432 -d postgres:16
```
```
DATABASE_URI=postgresql://postgres:pw@localhost:5432/postgres
```
(Or a Postgres installed via Homebrew:
`DATABASE_URI=postgresql://<your-user>@localhost:5432/<db>`.)

> ℹ️ **Local and production now work identically: schema changes always go through
> migrations** (`push: false` in `src/payload.config.ts`). This avoids the pitfall
> where dev added the column itself (*push*), so `migrate:create` wrote an
> **empty** migration, and production never got the column → 500s with
> *`column … does not exist`*.
>
> Want to see the same content as your team? View/edit it via the **deployed**
> admin on Railway. If you connect locally to a Railway database: run
> `npm run migrate` first, and never push unmigrated schema changes.

**Media locally:** leave the `S3_*` variables empty → uploads go to `./media`
on disk. Nothing to configure.

## 3. Start

```bash
npm run dev
```

- Site: <http://localhost:3000>
- Admin: <http://localhost:3000/admin>

First time on your empty local database: run `npm run migrate` (or start
`npm run dev` — pending migrations also run on boot). The admin then asks you for
a first user (*Create first user*). Want some quick test content? `npm run seed`
creates an admin (from `ADMIN_EMAIL`/`ADMIN_PASSWORD` in `.env`) + home content.

---

## The core idea: everything goes through migrations (local and production)

There is no more *push* (`push: false` in `src/payload.config.ts`). The schema
changes **only** through migration files in `src/migrations/`, the same everywhere:

- **Local and production** run pending migrations on boot (`prodMigrations`),
  and in production the deploy runs `payload migrate` anyway. If you change a
  field, you have to generate a migration yourself (`npm run migrate:create`) and
  apply it (`npm run migrate`) — otherwise your database doesn't change.
- **Why no more pushing?** With push, dev added the column itself, so
  `migrate:create` compared against an already-updated database and wrote an **empty**
  migration. Production then never got the column → 500s. Now
  `migrate:create` always compares against the last-migrated state → real change =
  real migration.

In short: **every field change = a migration**, locally too.

> **Pulling in your teammates' work (`git pull`)?** Run `npm run migrate` afterwards
> — new migrations are no longer pushed silently.

---

## Adding a page or field

Full explanation: [content-fields.md](content-fields.md). Fastest route:

```bash
npm run new:page        # wizard: fields + registration + route
```

The fixed order after every field change (also via the wizard, and also locally):

```bash
npm run generate:types            # update types (otherwise your fields won't match)
npm run migrate:create -- <name>  # generate a migration against your database
npm run migrate                   # apply the migration to your local database
```

Then commit and push:

```bash
git add src/migrations && git commit -m "chore: migration" && git push
```

> `migrate:create` needs a Postgres connection (it compares against a
> database). Your existing `DATABASE_URI` from `.env` is enough.
>
> Getting an **empty** migration even though you did change something? Then your database
> is already ahead of the last migration (e.g. pushed at some point). Reset the local
> database or use a clean database, and generate again.

## What goes where?

- **Code / styling / new fields** → commit and push → Railway deploys.
- **Text and images** → enter them in `/admin`. Locally they land in your
  local database (and `./media`); on the deployed site in the Railway Postgres +
  Bucket. You don't need to commit anything for that.

## To production

```bash
git push
```

If auto-deploy is on, Railway builds automatically. If not (see the
"GitHub Repo not found" note in [DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md)), trigger
it via **Settings → Check for updates → Update** in the Railway dashboard.
Don't forget the migration when changing fields (see above).

---

## Common problems

- **`relation "…" does not exist`** or **`column "…" does not exist`** → there is a
  migration your database is missing. Generate/apply it: `npm run migrate:create -- <name>`
  + `npm run migrate` (locally), or commit + push + redeploy (production).
- **New field doesn't show up** → forgot `npm run generate:types`, or the
  content group isn't registered in `src/content/globals.ts`.
- **Can't connect to the database** → `DATABASE_URI` is wrong. Use the
  **public** URL from Railway (not the internal `…railway.internal` one, which only works
  on Railway itself).
- **Images don't show up locally** → normal: locally (without `S3_*`) they go
  to `./media`. Images stored in the Bucket on Railway are not visible locally
  unless you set the same `S3_*` variables in `.env`.
