# Editing copy via Claude Code (MCP)

Every site has an MCP endpoint at `https://<site>/api/mcp` (plugin `@payloadcms/plugin-mcp`).
With it, a colleague can ask in Claude Code: *"change the intro on the homepage to …"*.
The change is live immediately: no deploy, no Git or Railway access needed.

## What a key can do

Every valid key can **read and update all content pages (globals)**. A new page
(`npm run new:page`) is included automatically.

**SEO pages** (`seo-pages`, see [SEO-PAGES.md](SEO-PAGES.md)) are open by default: find,
create and update. New pages are a draft; publishing = sending
`_status: 'published'` along.

**Redirects** (read, create, update) and **404 reports** (read, update) are open
by default, so the SEO specialist can manage them via Claude as well (see [SEO.md](SEO.md)).

**Other collections** (e.g. separate projects or products) are closed by default. Per site you open
them in `src/content/mcp.ts` (this overrides the default above):

```ts
export const mcpCollections = {
  projects: { find: true, create: true, update: true },
  reviews: { find: true, update: true },
}
```

Deleting is never possible via MCP. Never open up personal data (form submissions,
users). No migration needed: only the config changes.

Deliberately all-or-nothing per key: checkboxes per page or collection would give different
database columns per site, and so a migration per site. See `payload.config.ts`.

## Giving a colleague access

1. In `/admin` → **Users**, create an account for the colleague (their own email).
2. The colleague logs in and creates a key under **MCP → API Keys**: label = their own name,
   **Enable API Key** on, and copies the key.
   (A key always belongs to the user who creates it. That way you can see who did what.)
3. The colleague connects the site once in Claude Code:

   ```bash
   claude mcp add --transport http <clientname> https://<site>/api/mcp --header "Authorization: Bearer <api-key>"
   ```

**Revoking:** delete the key (or turn off *Enable API Key*) under MCP → API Keys.

## Reverting a change

Every page, and every collection that is open via MCP, keeps its last 50 versions
(except redirects and 404 reports).
Open the page in `/admin` → **Versions** tab → pick a version → **Restore**. This works for
changes made by Claude and by people.

## Drafts

Pages have drafts (see [CONTENT.md](CONTENT.md)). A change via Claude is
**published** by default and so is live immediately. Want to check first? Ask Claude to
"save as draft" (the tool has `draft: true`); then publish in the admin.

Note: if the admin still has an unpublished draft of that page, a change via Claude
publishes that draft along with it (Payload builds each version on top of the latest version).

## Good to know

- Keys belong to one environment (staging or production) and don't travel with `npm run promote`.
- A key doesn't expire. Revoke it when someone leaves or the key may have leaked.
- Text that lives in the code (not in the admin) is changed via GitHub and a PR, not via MCP.
