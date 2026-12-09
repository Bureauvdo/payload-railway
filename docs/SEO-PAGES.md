# SEO pages

With the **SEO pages** collection (admin → SEO & marketing) a marketer or
SEO specialist creates pages themselves, without a developer. Every site has it; the developer sets up the
layout once per site. This is not a block builder: every SEO page has the same fixed
fields and the same template.

## What the marketer can do

- **Create or duplicate a page** (Payload: ⋯ → Duplicate).
- **Content**: title, optional H1 (empty = title), *short answer* (40–60 words, with a
  word counter), the text in the WYSIWYG editor (H1–H4, quote, lists, tables, links,
  images inside the text) and frequently asked questions.
- **Images**: an optional gallery (several images) below the text.
- **SEO**: the same SEO fields as every page (meta title/description, noindex, canonical,
  sharing, JSON-LD, extra code). The Google preview and keyword check also read the title, H1 and URL.
- **URL**: slug (empty = from the title; follows the title until the page is first published) plus
  a *parent page*: under "Diensten" it becomes `/diensten/<slug>`.
- **Draft, preview, scheduling**: autosave as a draft, live preview next to the form,
  a shareable preview link (7 days, no login), publish or schedule, 50 versions back.
- **Automatically offline on** a date: after that a 404 and removed from the sitemap.
- **Display**: *Standard template* or *Custom HTML & CSS* (see below).
- **Via Claude Code (MCP)**: find, create and update are open by default (see
  [MCP.md](MCP.md)); delete is not. New pages are drafts until `_status: 'published'`.
- In the list: columns title, URL, status, meta title/description, noindex and date.

## How it works (developer)

| File | Type | What |
|---|---|---|
| `src/collections/SeoPages.ts` | core | the fields, access, versions |
| `src/content/seo-pages.ts` | core | path, offline filter, HTML sanitising |
| `src/app/(frontend)/[...slug]/page.tsx` | core | fetch by `path`, 404, metadata, custom HTML |
| `src/app/(frontend)/[...slug]/SeoPageTemplate.tsx` | **site** | the standard template in the site's house style |
| `src/content/Breadcrumbs.tsx` | core | visible breadcrumb + BreadcrumbList |

- **Template per site**: only edit `SeoPageTemplate.tsx` (classes, order, a fixed CTA).
  Keep the SEO requirements in it: one H1 (not if the text itself has an H1), breadcrumb, short
  answer at the top, "last updated", table of contents at ≥ 3 H2s, FAQ in `<details>` +
  FAQPage JSON-LD and `<SeoExtras />`. Need extra fields? Then in `SeoPages.ts` (core): preferably
  via the template upstream, otherwise a migration per site.
- **Fixed routes take precedence**: the catch-all `[...slug]` only catches what is not a fixed route.
  An SEO page at `/contact` next to a fixed `/contact` route is therefore invisible (and is
  not in the sitemap). Every other unknown URL gets the 404 page via this route and ends up in
  the 404 overview.
- **Sitemap**: published, online pages without noindex/"not in the sitemap", with
  `lastModified`.
- **Internal links** in every editor can point to an SEO page (`LINKABLE` in
  `src/content/editor.ts`); the link follows the URL when it changes.

## Custom HTML & CSS

For a page that the SEO specialist lays out themselves. Breadcrumb, metadata and SEO extras stay.

- The HTML is **sanitised server-side** (`sanitize-html`): no `<script>`, `<style>`,
  iframes, objects, forms, `on…` attributes or `javascript:` links. Allowed: headings, text,
  lists, tables, images, links, `<details>`, and `class`/`id`/`style`/`aria-*`/`data-*`
  (so `data-track` too). Reason: every admin user and every MCP key can fill this field and the
  site runs on the same domain as `/admin`.
- On publish the HTML must have **exactly one `<h1>`**.
- The CSS goes into a `<style>` on the page. There is no real scoping: start every selector with
  `.seo-custom` (the wrapper around the HTML), otherwise it affects the whole site.
- This field cannot do embeds (video, map); those belong in the template as a facade (CLAUDE.site.md).
