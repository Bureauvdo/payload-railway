# Starting a new site (without changing the template)

**Read this first.** This repo is the **template** (blueprint) for your
sites. You **never** develop in it directly. For each site you create
**your own copy repo** once, and you work in that. In the examples below,
`<org>` is your GitHub account or organization and `my-site` is the name of the site.

## The model

| | |
|---|---|
| **Template repo** (this one) | the blueprint. Never change it per site. → `Bureauvdo/payload-railway` |
| **Site repo** | a copy you create once. **This is where you develop.** → e.g. `<org>/my-site` |
| **Railway project** | deploys the **site repo** (not the template) |
| **fleet** (optional) | registry of all sites + template updates in bulk; only if you manage many sites |

Why? The template is the upstream for *all* your sites. If you change it per site,
bug fixes and updates get mixed up. One blueprint, many separate copies.

---

## Step 1 — Create a copy repo from the template

Pick one:

- **GitHub UI:** open `github.com/Bureauvdo/payload-railway` → button
  **Use this template → Create a new repository** → name e.g. `my-site`.
- **CLI:**
  ```bash
  gh repo create <org>/my-site --private --template Bureauvdo/payload-railway --clone
  ```

You now have a standalone repo with all the template code. The template stays
untouched.

## Step 2 — Put it on Railway

Fastest route (keeps the automatic linking of Postgres + Bucket + vars):

1. **Deploy the template** once via
   [railway.com/deploy/payload](https://railway.com/deploy/payload) (or
   `railway deploy --template payload` in a linked project). Railway sets up
   Postgres + Bucket + app, already linked.
2. In the project, go to the app service → **Settings → Source**:
   - Click **Eject** (under *Upstream Repo*) → detaches the service from the template;
     you no longer get "template update" notifications and the service is yours.
   - Under **Source Repo**: **Disconnect** the template repo and connect **`my-site`**.
3. From now on: every push to `my-site` → Railway deploys. You never touch the
   template again.

> Auto-deploy on push only works once the Railway GitHub app has access to
> `my-site`. Grant that access when connecting; otherwise trigger a deploy via
> **Settings → Check for updates → Update**.

4. **Start command and healthcheck** (start `npm run migrate && npm start`,
   healthcheck on `/`, timeout 600 s). The Railway template doesn't set these; they come from
   `.railway/railway.ts` in the site repo. After switching the source, in `my-site`
   linked with `railway link`:

   ```bash
   node scripts/railway-iac.mjs && railway config plan && railway config apply
   ```

   Then commit `.railway/`. Without this step the site starts without migrations. See
   [DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md#start-command-and-healthcheck).

## Step 3 — Develop locally in the site repo

```bash
git clone https://github.com/<org>/my-site.git
cd my-site
npm install
npm run setup      # creates .env + PAYLOAD_SECRET
# DATABASE_URI = the public Postgres URL from Railway (see DEVELOPING.md)
npm run migrate
npm run seed
npm run dev        # → localhost:3000, admin at /admin
```

Full day-to-day workflow (choosing a database, adding fields, migrations,
going to production): **[DEVELOPING.md](DEVELOPING.md)**.

## Step 4 (optional) — Register the site in fleet

Only for agencies with many sites built from this template.
[Bureauvdo/fleet](https://github.com/Bureauvdo/fleet) is our registry of all sites:
without this entry a site gets no template updates (`fleet sync`) and does
not appear in the weekly status. Just one site? Skip this step and pull in
template fixes yourself with `git cherry-pick` (see [MAINTAINING.md](MAINTAINING.md)).
Add to `sites.json`:

```json
{
  "name": "my-site",
  "repo": "<org>/my-site",
  "url": "https://<service>.up.railway.app",
  "railway": { "project": "<id>", "service": "<id>", "environment": "<id>" },
  "templateBase": "<sha>",
  "since": "2026-10-15"
}
```

- `railway`: the IDs of the project, app service and environment (Railway dashboard →
  Settings, or via the Railway MCP).
- `templateBase`: the template commit the site was created from. Fetch it right when
  creating the site, before the template changes again:
  ```bash
  gh api repos/Bureauvdo/payload-railway/commits/main -q .sha
  ```

Commit + push in the fleet repo. The first `./fleet sync` then sets `.template-sha`
in the site repo.

---

## Applying template updates later

Fixed something in the **template** that existing sites need too? With fleet,
`./fleet sync` in the fleet repo does it: it cherry-picks the new template commits into
every registered site and opens a PR per site, which CI merges itself when green.
Without fleet, you pull them into your site repo yourself:

```bash
git remote add template https://github.com/Bureauvdo/payload-railway.git   # once
git fetch template && git cherry-pick <commit-sha>
```

Never the other way around (site work doesn't belong in the template). See
[MAINTAINING.md](MAINTAINING.md).
