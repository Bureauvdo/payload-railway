# Deploying to Railway (Postgres + dev/prod)

> **New client site?** Don't work in this template — first create your own
> copy repo. See [NEW-SITE.md](NEW-SITE.md). This guide describes the
> Railway setup itself (Postgres/Bucket/vars).

One shared Postgres per environment. No seed, no export/import, no
SQLite file. The model:

- **Database** = a Railway **Postgres service** (separate block, its own connection).
- **Environments** = Railway **environments** (`production`, optionally `staging`), each with
  its own Postgres. Every environment is **migration-only**: the deploy runs
  `payload migrate`.
- **Locally** you develop against **your own local Postgres** — also migration-only
  (`push: false`), just like Railway. See [DEVELOPING.md](DEVELOPING.md).
- **Media** = a **Bucket** (S3-compatible object storage). Photos uploaded in the
  admin land there → persistent, no volume needed. Locally
  (without `S3_BUCKET`) uploads fall back to `./media`.
- **Going live** = push → the deploy runs the migrations → schema + code are live.

> Why Postgres instead of SQLite on a volume? A separate database service is
> visible as its own block, supports multiple writers (scaling), and has proper
> backups. The price: one extra service.

> ℹ️ **Schema changes go through migrations everywhere** (`push: false`). If you change
> a field, it needs a migration (`npm run migrate:create`), locally and
> on Railway — never an auto-push. See [DEVELOPING.md](DEVELOPING.md).

---

## The Railway template (this *is* your "setup script")

You don't need to script anything: a Railway **template** sets up the
Postgres service + the app service in one click and links the database automatically.

**Creating the template (once, in the Railway dashboard):**

1. Push this repo to a **public** GitHub repo (Railway templates need
   a public source).
2. Railway → **Templates → New Template**.
3. Add three services to the canvas:
   - **Database → PostgreSQL** (Railway's ready-made Postgres).
   - **Bucket** (S3-compatible object storage for the media).
   - **GitHub Repo** → this repo. Railpack detects Next.js.
4. On the app service, under **Variables**, link the database + bucket:
   - `DATABASE_URI` = `${{Postgres.DATABASE_URL}}`  ← reference to the Postgres service
   - `PAYLOAD_SECRET` = generate one (see below). Set it as a template variable
     so every deploy gets its own secret.
   - `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` =
     references to the variables of the **Bucket** service (`${{Bucket.…}}`).
     The exact names are in the Bucket's Variables tab.
5. **Publish**. Anyone who deploys the template gets Postgres + Bucket + app,
   linked automatically.

### Start command and healthcheck

Both live per site in `.railway/railway.ts` (Railway Infrastructure as Code) and
on the app service in Railway:

- **Start command** `npm run migrate && npm start`: first the migrations, then the
  server.
- **Healthcheck** on `/`, timeout 600 s. Without a healthcheck Railway replaces the
  running version as soon as the new container starts; if the migration (or
  the start) then fails, the site is down. With a healthcheck the old version stays online until
  the new one returns a `200` on `/`; if the new one fails, the old one simply
  stays up. The 600 s give a slow migration room to finish.

`railway.json` (Config as Code) has been replaced: Railway no longer reads that file after
2026-12-01. Note the difference: Railway does **not** read `.railway/` during
a deploy. The file is the source; `railway config apply` sets the values on the
service. So don't change them only in the dashboard, or the next apply will
wipe them again.

To set up or update, in a site folder linked to its own project with `railway link`:

```bash
node scripts/railway-iac.mjs   # create .railway/railway.ts (railway config pull) or update it
railway config plan            # expected: only start/healthcheck, never a delete
railway config apply
```

If the file is missing, the script first pulls the current Railway state as code
(Postgres, Bucket, volume, variables as `preserve()`), then sets the start command
and healthcheck on the `payload-railway` service and removes an old
`railway.json`. The values are at the top of the script. The file describes the
*entire* project: whatever you remove from it, `apply` deletes in Railway. That is why the template
itself has no `.railway/railway.ts`; it is per site.

## A staging environment (optional)

A template deploy gives you one environment (`production`). If you want a test environment:

1. Project → **Environments → New Environment** → `staging`. Railway **forks** the
   services, so `staging` gets its **own** Postgres + Bucket + app.
2. This gives you two separate, migration-managed deploys: staging and prod data
   don't mix.

Both environments run `payload migrate` on deploy — so do **not** connect to them
locally (see the warning at the top).

## Developing locally

Run locally against **your own local Postgres**, not against Railway. The full
workflow (setting up the database, adding fields, migrations) is in
**[DEVELOPING.md](DEVELOPING.md)**.

## Migrations (required for production)

Schema changes go through migrations **everywhere** (`push: false`) — no auto-push,
neither locally nor on Railway. After every content field change:

```bash
npm run migrate:create -- <name>   # generates src/migrations/ against your Postgres schema
npm run migrate                    # applies it to your local database
git add src/migrations && git commit -m "chore: migration" && git push
```

Railway runs `npm run migrate` on every deploy (it is in the start command),
so prod gets the migration automatically.

> The template repo already contains an initial migration. Generate a new one with
> `npm run migrate:create` (against your local Postgres) every time you
> change content fields, and commit it.

## Environment variables (per app service)

| Variable | Value |
|----------|--------|
| `DATABASE_URI` | `${{Postgres.DATABASE_URL}}` (reference to the Postgres service) |
| `PAYLOAD_SECRET` | unique secret (`node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`) |
| `S3_BUCKET` / `S3_ENDPOINT` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | references to the **Bucket** service (`${{Bucket.…}}`) |
| `S3_REGION` | `auto` (optional; default is `auto`) |
| `USERCENTRICS_ID` | production only: settings ID of the client's cookie banner (see [SEO.md](SEO.md#cookie-banner-usercentrics)) |
| `GTM_ID` | production only: the client's container ID `GTM-XXXXXXX` (see [SEO.md](SEO.md#google-tag-manager--consent-mode-v2)) |
| `SMTP_*` or `MS_*` + `EMAIL_FROM` | production only, at go-live: the email provider (SMTP or Microsoft 365), see [EMAIL.md](EMAIL.md) |

## Media (and why database and storage are separate)

Three kinds of data, three places — deliberately separated:

- **Text / content** (pages, fields, relations) → the **Postgres service**. Its own
  persistent storage; content changes in the admin survive every redeploy.
- **Images** → the **Bucket** (S3-compatible). Uploads via the admin land
  there and are shared across dev and prod. The `s3Storage` plugin in
  `payload.config.ts` handles this; it is active as soon as `S3_BUCKET` is set.
- **Locally** (without `S3_BUCKET`) → uploads fall back to `./media` on disk,
  handy for quick local testing.

Why not on a volume or in the repo? A volume is per environment (not
shared), and repo media clashes with the folder Payload serves from. A bucket
doesn't have that problem: one storage, the same URLs everywhere, nothing lost on redeploy.

> **Is it running? Then keep developing:** how to work on the site locally is
> in [DEVELOPING.md](DEVELOPING.md).

## For later changes

- **Content fields changed** (`src/content/*`)? → `npm run generate:types`,
  `npm run migrate:create -- <name>`, `npm run migrate` (locally), commit the
  migration, push. Railway applies it.
- **Content/images**? → just enter them in the admin; they go straight into the
  shared database. No seed, no push.
- **Only styling/routes**? → just push.

## Scaling

Postgres supports multiple writers, so you can scale the app service horizontally
without SQLite's single-writer problem. You scale the Postgres service itself
in Railway (plan/resources).
