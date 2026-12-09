# Maintenance across multiple client sites

This template is the **source** from which we build a site per client. This document describes
how to set up a new site and — importantly — how to get a bug fix or improvement to the
template into all existing sites.

## The model: template (upstream) + fork per client

```
        payload-template   ← this repo (the "core", our source)
        /      |       \
   client-a  client-b  client-c   ← each a copy with its own pages, own Postgres + Bucket
```

- **This repo** = the shared base: Payload config, the content helpers, scripts, docs.
- **Each client site** = a copy with its own content groups, routes, styling, database + Bucket.
- **[Bureauvdo/fleet](https://github.com/Bureauvdo/fleet)** = the layer above: `sites.json` as the
  registry of all sites, and the `fleet` script for status and bulk actions (`sync`, `run`).

The key to painless updates is the **core/site-specific split** (see the table in
[CLAUDE.md](../CLAUDE.md#core-vs-site-specific-important-for-updates)). Client work lives in
*different files* than the core, so a template fix rarely conflicts with client work.

## Setting up a new client site

See **[NEW-SITE.md](NEW-SITE.md)** — the full flow: make a copy of the template
(`Use this template`), put it on Railway, point Railway at the copy, register it in fleet's
`sites.json`, develop locally. In short: you **never work in this template**, but in a
separate copy repo per client.

## Getting a template fix to all sites

Each client repo is a **copy** of the template without shared git history, so fixes go
per commit (cherry-pick). `fleet sync` does that for all sites at once:

1. **Fix in the template** (this repo): PR, green CI, merge to `main`.
2. **In the fleet repo:**
   ```bash
   ./fleet sync                 # all sites, one PR per site
   ./fleet sync -o client-a     # only these site(s), comma-separated
   ```

Per site, `sync` reads `.template-sha` from the site repo (the last template commit the site
has; as long as that file doesn't exist yet, `templateBase` from `sites.json`), cherry-picks all
later template commits in a fresh checkout, updates `.template-sha` and opens a PR on a
`fleet/*` branch. The site's CI merges that PR itself as soon as build, migrations and smoke tests
are green. `sync` skips two kinds of commits:

- **Dependency bumps** (`chore(deps…` commits and everything from Dependabot). Dependabot already
  does those per site, and cherry-picking a lockfile always conflicts.
- **Merge commits.**

### Commit convention in the template

- Always commit a dependency bump as **`chore(deps): …`** (`package.json` + lockfile).
- A migration or code change that belongs with such a bump goes in a **separate `fix:`/`feat:` commit**.
  If it's inside the `chore(deps)` commit, `sync` won't carry it over.
- Squash merging is fine; the squash title follows the same rule.

**Template commits don't touch site-specific files** (`src/app/(frontend)/**`,
`home.ts`, `redirects.json`; see the table in `CLAUDE.md`). If a feature needs to put something
in the layout or a page, make a core component in `src/content/` and let the site
build it in once. Example: head code goes in `<SiteHead />` (`src/content/head.tsx`),
not in the layout.

### On a conflict

`sync` resolves a few conflicts itself: in site-specific files (`src/app/(frontend)/**`,
`src/content/home.ts`, `redirects.json`) the site version is kept, and the PR lists those
files so you can check whether the template change needs to go in by hand. In `docs/*`
the template wins; files the site has deleted stay deleted.

On any other conflict `sync` stops for that site, keeps what was already applied, sets `.template-sha` to the last
successful commit and reports in the PR which commit needs manual work. You bring in that one commit yourself,
in a **fresh clone** of the site:

```bash
git remote add template https://github.com/Bureauvdo/payload-railway.git   # once
git fetch template
git cherry-pick <commit-hash>     # resolve conflicts: keep the client version
npm install                       # if dependencies changed
npm run generate:types
npm run generate:importmap        # if plugins/Payload version changed
npm run migrate:create -- <name>  # if the fix touches content fields
npm run migrate
npm run typecheck && npm run build
echo <commit-hash> > .template-sha   # otherwise the next sync tries it again
git push
```

When in doubt, keep the client version. The next `./fleet sync` continues from `.template-sha`.

**Heavily diverged site?** If a client site is far from the template (its own content model,
localization, many custom pages), `sync` keeps running into conflicts. In that case apply only the single
infra change by hand and move `.template-sha` forward. If that happens often, see
[Future](#future-core-as-an-npm-package).

⚠️ **Watch out for stale local checkouts.** After a repo rename or a copy you can have multiple
folders pointing at the same URL, one of which still contains the **old history**. Don't push
from there — that resets the repo. That's why `fleet` always works in fresh checkouts under
`~/.cache/fleet/`; do the same for manual work. (This nearly went wrong in practice.)

### Payload upgrade with a migration: `fleet run`

Dependabot bumps Payload per site, but an upgrade that needs a **core migration** must get
version and migration in one PR. That's a `fleet run`: a shell command in each site,
a PR on change (also on a `fleet/*` branch, so merged automatically when green).

1. Upgrade in the template first: `chore(deps): …` with the versions, `fix: …` with the migration
   (see [core migrations](#migrations-in-the-template-core-migrations)).
2. Then fleet-wide, with the versions and the migration from step 1:
   ```bash
   ./fleet run -m "chore(deps): Payload 3.90.2 + migration" -- '
     npm i --save-exact payload@3.90.2 @payloadcms/db-postgres@3.90.2 @payloadcms/next@3.90.2 \
       @payloadcms/plugin-mcp@3.90.2 @payloadcms/richtext-lexical@3.90.2 @payloadcms/ui@3.90.2 \
       @payloadcms/storage-s3@3.90.2 &&
     cp "$FLEET_TEMPLATE"/src/migrations/20261006_141717_payload_3_90.ts src/migrations/ &&
     node "$FLEET_TEMPLATE"/scripts/migrations-index.mjs src/migrations
   '
   ```

`$FLEET_TEMPLATE` is a fresh checkout of the template, `$FLEET_SITE` the site name;
`scripts/migrations-index.mjs` rebuilds `src/migrations/index.ts` from the folder. The same
recipe works for a critical CVE that can't wait for Dependabot:
`./fleet run -m "fix(deps): next 16.4.1 (CVE-…)" -- 'npm i --save-exact next@16.4.1'`.

### Migrations in the template (core migrations)

Everything in the template's `src/migrations/` lands on **every** client site via `fleet sync`
(or a `fleet run`) and runs there on deploy. So a template migration must work on every
site database. Rules:

- **Core tables only** (`users`, `media`, `payload_*`). Never `home` or other
  content globals — those differ per site; an `ALTER TABLE "home"` breaks the deploy.
  So trim the generated migration by hand.
- **Idempotent**: `ADD COLUMN IF NOT EXISTS`, `DROP COLUMN IF EXISTS`, etc.
- **Do commit the `.json` snapshot.** `migrate:create` diffs against the newest `.json`
  in the folder. Without an up-to-date snapshot in the template, a new site regenerates all
  core migrations since the previous snapshot on its first `migrate:create`. `fleet sync` never
  carries over `.json` files from `src/migrations/` (a template snapshot doesn't know a site's
  own globals), so this is safe for existing sites. See Bureauvdo/fleet, README.

**Effect per site (once, after such an update):** the next `npm run migrate:create` picks up the
core change again (the snapshot didn't know it). Make those lines in the generated
migration idempotent (`IF NOT EXISTS`) — after that the snapshot is caught up again. Conflict in
`src/migrations/index.ts`? `node scripts/migrations-index.mjs src/migrations` rebuilds it.

## Changing CI: one place for all sites

CI doesn't live per site but centrally in the template: `.github/workflows/payload-ci.yml`
(a reusable workflow). Each site's `ci.yml` is a thin call to
`Bureauvdo/payload-railway/.github/workflows/payload-ci.yml@ci-v1`. So a CI change is not a
PR per site:

1. PR in the template that changes `payload-ci.yml`. `payload-ci-test.yml` runs the new version
   in that PR (without automerge); `ci.yml` still runs the current one from `ci-v1`.
2. Merge to `main` (squash).
3. Release: update the `ci-v1` branch, then it applies on the next run on every site:
   ```bash
   git fetch origin && git checkout ci-v1 && git merge origin/main && git push origin ci-v1
   ```
   Running one site first (e.g. bvdo-dev: Actions → CI → Run workflow) is wise.

A change that can break sites (a new required step, a different Node version) gets
a new branch `ci-v2`; sites then switch over via `fleet sync` of a new `ci.yml`.
`payload-ci.yml` and `payload-ci-test.yml` belong only in the template; `fleet sync` doesn't put them
on a site.

## ⚠️ NEVER do this on a client site

These two have already nearly cost data + code in practice:

- **Never `git reset --hard template/main`** (or the template's `origin/main`) in a
  client site. `reset --hard` throws away all site-specific work and replaces it with the
  bare template. Always use `fleet sync` or a single `cherry-pick`. `reset --hard` is
  only safe in an empty, fresh copy.
- **Never press `y` at the "You're about to delete … table / DATA LOSS WARNING" prompt**
  during `npm run dev`. It appears when the **code no longer matches the database** (usually
  because the code was reverted/changed while the database still has the old content).
  Press `N`, restore the matching code (`git reflog` → `git reset --hard <your-commit>`),
  and start again. `y` irreversibly deletes all content from those tables.

## Versioning

No tags or version numbers; the template commit is the version.

- **`.template-sha`** in each site repo = the last template commit the site has.
  `fleet sync` updates it; after manual cherry-picking you move it forward yourself.
- **[`sites.json`](https://github.com/Bureauvdo/fleet/blob/main/sites.json)** in fleet = the
  registry: repo, URL, Railway IDs and `templateBase` (the template commit the site was
  created from, the starting point as long as `.template-sha` doesn't exist yet).
- **`./fleet status`** shows per site the Payload/Next version, CI, open Dependabot PRs and
  how many template commits the site is behind. Runs every Monday and reports red in Teams.

## Production checklist (crucial with multiple sites)

These things MUST be right per site — they aren't part of the template itself because they
differ per deployment:

The full step-by-step plan is in [DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md) and
[NEW-SITE.md](NEW-SITE.md). In short, per site:

- [ ] **Registered in `sites.json`** of Bureauvdo/fleet. Otherwise the site gets no
      template updates and isn't in the weekly status.
- [ ] **Own Railway project per site.** Never share a database, Bucket or secret between clients.
- [ ] **Unique `PAYLOAD_SECRET` per site.** The template generates it automatically on a
      deploy (`${{secret(48)}}`); locally `npm run setup` takes care of it.
- [ ] **Database = the Railway Postgres service** (`DATABASE_URI = ${{Postgres.DATABASE_URL}}`).
      Own Postgres per site.
- [ ] **Media = the Railway Bucket** (S3), connected via the `S3_*` vars. Uploads in the admin
      are kept this way and shared between dev/prod.
- [ ] **Schema via migrations in production** (no dev push). `npm run migrate:create`
      locally, commit; the start command runs `payload migrate` on every deploy.
- [ ] **Start command and healthcheck on `/`** (600 s) in `.railway/railway.ts` and applied
      (`railway config plan` says "up to date"), so that a
      failed migration doesn't replace the running version. See [DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md#start-command-and-healthcheck).
- [ ] **Admin password changed** after the first login (don't leave the `.env` default).
- [ ] **Backups** of the Postgres database and the Bucket, per site (Railway offers DB backups).
- [ ] **Node version** per `.nvmrc` (`nvm use`).
- [ ] **At go-live: `SITE_URL`** on production plus redirects from the old site. Without
      `SITE_URL` the whole site is noindex. See [SEO.md](SEO.md).
- [ ] **At go-live: email provider** chosen (SMTP or Microsoft 365), the choice recorded
      in `CLAUDE.site.md` and a test mail sent via the live domain. See [EMAIL.md](EMAIL.md).

## Future: core as an npm package

If `fleet sync` keeps running into conflicts on many sites, the next step is: move the core
(`src/content/index.tsx`, shared config, scripts) into a private npm package
(e.g. `@web-bvdo/payload-core`). Sites then do `npm update @web-bvdo/payload-core` instead of
cherry-picking. More setup work, but much cleaner updates at scale. Do it when the number of
sites (or the conflict pain) justifies it — not needed yet.
