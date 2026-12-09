# Troubleshooting (deploy & local)

Concrete problems we have run into, with the fix.

## Build fails: `Module not found: @payloadcms/storage-*/client`

The generated admin import map (`src/app/(payload)/admin/importMap.js`) still refers to
a plugin you removed or swapped.

**Fix:** `npm run generate:importmap`, commit, push. **Always run this after adding,
removing or swapping a plugin** (storage adapter, UI plugin) — otherwise
`next build` breaks on a missing module.

## Deploy hangs on *"you've run Payload in dev mode … data loss? (y/N)"*

With `push: false` (since that setting in `payload.config.ts`) this **should no longer
happen** — nothing dev-pushes anymore. If you still run into it, it is a
**legacy** database that was once created with the old push mode: `payload migrate` sees
that the schema came from a dev push and asks for interactive confirmation — in a container
nobody can answer, so the deploy hangs.

**Fix (staging/throwaway data):**
1. Empty the database:
   ```bash
   psql "<DATABASE_PUBLIC_URL>" -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
   ```
2. Redeploy → `payload migrate` builds the schema cleanly from the migrations (no prompt on
   an empty DB).

**Prevention:** schema changes go through migrations everywhere (`push: false`) — generate
a migration for every field change. See [DEVELOPING.md](DEVELOPING.md).

## Runtime: `relation "..." does not exist`

There is no migration, so `payload migrate` created no schema → the table does not exist.

**Fix:** `npm run migrate:create` (against your local Postgres) → commit → redeploy. The
template should already contain an initial migration; generate a new one after every
content field change.

## Auto-deploy does not trigger / Settings shows "GitHub Repo not found"

The Railway GitHub app has no (ongoing) access to the repo or the org.

**Fix:** give the app access when connecting the repo (Settings → Source). You can trigger a deploy
manually via **Settings → Check for updates → Update**, or via the
deployment menu → **Redeploy**.

## `git push` rejected / wrong content after a rename or copy

If you have several local folders pointing at the same repo (e.g. after renaming a
repo or a `Use this template` copy), an **old folder may still contain the old history**.
Do not push from it — that rolls the repo back.

**Fix:** make a fresh clone (`git clone <url>`) and work in that. A `merge` between a
template copy and the template does not work (*unrelated histories*); use cherry-pick or the
sync method from [MAINTAINING.md](MAINTAINING.md).
