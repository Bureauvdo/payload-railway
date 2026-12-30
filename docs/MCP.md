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

Deleting documents is never possible via MCP. Never open up personal data (form submissions,
users).

**Opening a collection needs a migration.** A collection in `mcpCollections` automatically gets
version history (`withHistory` in `payload.config.ts`), so a new `_<slug>_v` table. After
changing `mcp.ts`: `npm run generate:types` → `npm run migrate:create -- mcp_<slug>` →
`npm run migrate`. Does an older migration fill that collection with `payload.create(...)`? Then
read [TROUBLESHOOTING.md](TROUBLESHOOTING.md) first (`relation "_<slug>_v" does not exist`).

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

What a change builds on:

- **Normal change**: the **live** page. An unpublished draft in the admin is not published along
  with it; the answer to Claude mentions that there is one.
- **`draft: true`** (or `_status: 'draft'`): the open draft if there is one, so several draft
  changes in a row add up.
- **Only `{ _status: 'published' }`**: publishes the open draft.

## The safety net (`src/content/mcp-guard.ts`)

**An update only changes what it sends, and never empties anything.** Models regularly send
`null`, `""` or half a list for fields they did not mean to touch. That used to be saved; now it
is an error, nothing is stored, and the message tells Claude what to do instead.

| Claude sends | Result |
|---|---|
| one field, or part of a group (`{ seo: { title } }`) | only that changes |
| an empty value over a filled field | error |
| a list without all existing rows (each with its `id`) | error, names the missing rows |
| a row with its `id` and some fields | the other fields of that row stay |
| a row without `id` | new row |
| an unknown field (`title` instead of `heroTitle`) | error with the field names (was: "success", nothing changed) |
| broken richText (text outside a text node, unknown type) | error (was: saved, empty on the site) |
| an update with `where` (several documents) | error; one by one, by `id` |
| a list that still shows the defaults from the code (never saved, or not in this language) | all rows, each one complete; after that the rows have a fixed `id` |
| `select` | ignored, the answer always holds the whole document (was: Payload stored an incomplete version) |
| several changes at the same time | handled one by one (was: the last one won) |

Really emptying a field or removing a row goes through the separate tool **`clearFields`**, e.g.
`{ slug: 'home', fields: ['heroSubtitle', 'faq.<row id>'] }`.

Every answer starts with what changed and whether it is live: `Gewijzigd: heroTitle. Staat live.`
A failed change is marked as an error (`isError`).

The base is the live content, not Payload's *latest version*: that one can be behind (content set
by a migration or script), and then fields jumped back to old values. On a site with several
languages a missing translation stays empty instead of being stored in the main language.

Payload takes the **other** languages of an update from the latest version. If that version differs
from the live content (incomplete, or someone's draft), the net first stores a version of the live
content. So a change in one language never empties or publishes another. The draft stays in the
history (admin → Versions).

The admin and other API routes are not affected. Tests: `tests/mcp-guard.test.mjs`.

## Good to know

- Keys belong to one environment (staging or production) and don't travel with `npm run promote`.
- A key doesn't expire. Revoke it when someone leaves or the key may have leaked.
- Text that lives in the code (not in the admin) is changed via GitHub and a PR, not via MCP.
