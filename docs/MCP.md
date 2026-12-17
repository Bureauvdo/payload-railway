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

Note: a change via Claude always builds on the **live** page, not on an unpublished draft in
the admin. That draft is not published along with it, but Claude's version does become the
newest one: the admin's draft stays under **Versions** (restore it from there).

## What is safe to send (partial updates)

A change via Claude only touches the fields it sends; everything else stays as it is live.
Payload itself merges an update onto the *latest version* rather than onto the live content.
So when that version was behind (content set by a migration or script), every field not sent
used to jump back to that old version or the code default: images empty, lists (arrays) gone,
placeholders back. `mcpPatchOnLive` (`src/content/versions.ts`) prevents this. On an MCP update it
first fills in the fields not sent from the live content. Not on admin or other API updates.

- **One field** (`heroTitle`, `intro`, an image id): safe, only that field changes.
- **Group** (e.g. `seo`): per sub-field. `{ seo: { title } }` leaves `seo.description` alone.
- **Array** (`producten`, `faq`, …): what you send is the **whole** list. Changing one row =
  first read it with find, then send the complete list back with the change. `[]` empties it.
- **richText**: always the complete text (the whole `root`); no partial paragraphs.
- **Collections** (seo pages, `mcpCollections`): the same, but only for an update by `id`.
  A bulk update with `where` gets no fill-in (each document has its own base).
- Unsure? Ask Claude to save it as a draft first and check it in the admin.

## Good to know

- Keys belong to one environment (staging or production) and don't travel with `npm run promote`.
- A key doesn't expire. Revoke it when someone leaves or the key may have leaked.
- Text that lives in the code (not in the admin) is changed via GitHub and a PR, not via MCP.
