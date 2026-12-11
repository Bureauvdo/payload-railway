# SEO

What the template handles, and what you need to do per site.

## Automatic (core)

| What | Where |
|---|---|
| **Noindex on everything except the real domain.** Every response gets `X-Robots-Tag: noindex, nofollow`, unless the host equals `SITE_URL`. So `*.up.railway.app`, staging and a site without `SITE_URL` never end up in Google. | `next.config.ts` |
| `/robots.txt`: everything allowed except `/admin`; with the sitemap line when `SITE_URL` is set | `src/app/robots.ts` |
| `/sitemap.xml`: all fixed routes under `(frontend)`, automatically at build time | `src/app/sitemap.ts` |
| **Redirects in the admin** (301, 302, 410, whole folders, CSV import/export) and a **404 overview**, see *Redirects and 404s* below | `src/collections/Redirects.ts`, `src/proxy.ts` |
| 301 redirects in code (developer) | `redirects.json` |
| Fields for SEO title, description and social image in the admin, plus a helper for the metadata | `src/content/seo.ts` |
| **Cookie banner (Usercentrics)** only on the real domain, when `USERCENTRICS_ID` is set | `src/content/consent.tsx`, via `<SiteHead />` (`src/content/head.tsx`) |
| **Google Tag Manager + Consent Mode v2** (default `denied`) only on the real domain, when `GTM_ID` is set | `src/content/head.tsx` (`<SiteHead />`) |
| Consent facade for embeds (Calendly, YouTube, maps): only loads with consent for that service | `src/content/ConsentEmbed.tsx` |
| `og:url` on every page: the clean path on the real domain, like the canonical | `src/content/head.tsx` (path from `src/proxy.ts`) |
| Organization/LocalBusiness JSON-LD from *Bedrijfsgegevens*: business type (e.g. `HomeAndConstructionBusiness`), description, coordinates (`geo`), socials (`sameAs`) | `src/globals/Company.ts` |
| **IndexNow**: on publishing a page (global or SEO page) the URL is reported to Bing. Only on production (`SITE_URL`), no setup: the key follows from `PAYLOAD_SECRET` and is served at `/next/indexnow` | `src/content/indexnow.ts` |
| 404 page with its own title (*Pagina niet gevonden*), so broken URLs stand out in Analytics | `src/app/(frontend)/not-found.tsx` |

## Per site

1. **Layout** (`src/app/(frontend)/layout.tsx`): `lang="nl"`, `metadataBase: siteUrl`, a
   real `title: { default, template }`, `description` and `openGraph.siteName`.
2. **Every page** has its own title and description:
   ```ts
   import { seoMetadata } from '@/content/seo'
   export async function generateMetadata() {
     const c = await getContent('contact')
     return seoMetadata(c.seo, { title: 'Contact', description: '…', path: '/contact' })
   }
   ```
   Every content group gets the **SEO tab** (`seoFields`) automatically (`payload.config.ts`), so
   the marketer can always edit title and description. The route must read it: pass `c.seo`, never
   `null`, or the admin values are ignored. `null` is only for routes without a content group.
3. **One `<h1>` per page** and `alt` text on every image.
4. **Dynamic routes** (`[slug]`): add them to `extra` in `src/app/sitemap.ts`.

## Redirects and 404s

**Marketer (admin → SEO & marketing):**

- **Redirects:** *From* is the old path without the domain (`/oude-pagina`), *To* is a path on the
  site itself or a full URL. Type **301** (permanent, default), **302** (temporary)
  or **410 – deliberately removed** (no target; Google drops the page faster than with a 404).
  Live within about a minute. A query string (`?utm_source=…`) is passed on to the target.
- **Whole folder:** `/oud/*` → `/nieuw/*` redirects `/oud/a/b` to `/nieuw/a/b`. Without `*` in
  the target, everything goes to that single URL. An exact redirect takes precedence over a folder.
- **Import (e.g. when migrating from an old site):** in Excel, set up the columns `from`,
  `to_url` and `type` (301, 302 or 410), save as CSV (commas) and in the Redirects list choose
  **Import** at the top right. Example:
  ```csv
  from,to_url,type
  /oude-pagina,/nieuwe-pagina,301
  /oud/*,/nieuw/*,301
  /actie-2023,,410
  ```
  **Export** (same menu) returns the same columns.
- **404 reports:** URLs where visitors got a 404, most frequent first (bots and files
  such as `.png` or `/wp-…` are skipped). Open one, fill in *Redirect to* and save:
  the 301 is added to Redirects and the report disappears.
- When the URL of a page with its own URL field changes, the site creates a 301 from
  old to new itself and updates existing redirects to the old URL (no chains).

**Developer:** `src/proxy.ts` handles the redirects. It fetches the table about once a minute via
`/next/redirects` (no database query per request); if that fails, the site simply works
without them. The proxy sees every URL except `/_next`, files
included, so old file URLs (`/files/brochure.pdf`) can be redirected too; `/admin`, `/api` and `/next/`
pass straight through. A trailing slash is handled there as well (`skipTrailingSlashRedirect` in
`next.config.ts`): an old URL like `/old/page/` goes to its target in one 301, other URLs with a
trailing slash get a 308 to the URL without it. `redirects.json` remains for redirects that belong in code
(e.g. when renaming a route folder); those take precedence over the admin redirects. Pages that return a
404 log it with `logNotFound(path)` from `src/content/not-found-log.ts`.

## Cookie banner (Usercentrics)

Every client has its own Usercentrics configuration (settings ID) with its own texts,
styling and services. The template only loads the banner; you manage the content in
Usercentrics.

1. **Railway:** set `USERCENTRICS_ID=<settings-ID>` on the **production** environment. The
   banner only loads if `SITE_URL` is also set and the request comes in on that
   domain. Railway previews, staging and localhost get nothing (no banner, no
   tracking). So you can only test on the live domain.
2. **Layout:** the `<head>` of `src/app/(frontend)/layout.tsx` contains only
   `<SiteHead />` (from `@/content/head`). It renders the Consent Mode v2 default,
   `<Usercentrics />` and GTM (see *Google Tag Manager* below). Head code always goes in
   `SiteHead`, never directly in the layout: the layout is site-specific.
   **Existing sites:** add `<head><SiteHead /></head>` to the site's layout once
   (and remove a standalone `<Usercentrics />`). From then on head changes arrive without
   conflicts via `fleet sync`.
3. **Embeds:** add every service you embed (e.g. Calendly, YouTube Video, Google Maps)
   to the client's Usercentrics configuration, and render the embed with
   `ConsentEmbed`. `service` must equal the service name in Usercentrics
   (case-insensitive):
   ```tsx
   import { ConsentEmbed } from '@/content/ConsentEmbed'

   <ConsentEmbed
     service="Calendly"
     src="https://calendly.com/klant/kennismaking?hide_gdpr_banner=1"
     title="Plan een afspraak"
     height={700}
     buttonLabel="Agenda laden"
     track="afspraak-calendly-laden"
   />
   ```
   Consent already given → the iframe loads immediately. Otherwise a facade with a button; a click accepts
   only that service. Without Usercentrics (no ID, different domain) it is a plain
   click facade. The facade is deliberately bare: pass `className` and style it per site.
4. **Footer:** a link that lets visitors change their choice, e.g.
   `<button onClick={() => window.UC_UI?.showSecondLayer()}>Cookie-instellingen</button>`
   (in a client component), or Usercentrics' own privacy button.

## Google Tag Manager + Consent Mode v2

The marketers manage tracking (GA4, Ads, Meta, …) in GTM; no standalone
tracking scripts go into the code. The template only loads the GTM container, with Google Consent Mode v2.

1. **Railway:** set `GTM_ID=GTM-XXXXXXX` on the **production** environment. Like the banner,
   GTM only loads if `SITE_URL` is set and the request comes in on that domain; never
   on previews, staging or localhost. An invalid ID (not `GTM-` + uppercase letters/digits)
   is ignored.
2. **Order in `<head>`** (`<SiteHead />`, `src/content/head.tsx`):
   1. Consent Mode v2 default: `ad_storage`, `ad_user_data`, `ad_personalization` and
      `analytics_storage` set to `denied`, with `wait_for_update: 2000`. Present as soon as GTM
      or Usercentrics is enabled.
   2. Usercentrics (when `USERCENTRICS_ID` is set). After the visitor's choice (and on every
      visit with a stored choice) it sends `gtag('consent','update',…)`.
   3. GTM.
3. **In Usercentrics** (Admin Interface, per client):
   - Turn on *Configuration → CMP Settings → Google Consent Mode* (on new accounts it is
     already on) and save. Usercentrics then pushes the consent update itself; the template
     builds no logic of its own for this.
   - For Google services use the standard templates (Google Analytics, Google Ads,
     …), not your own (custom) services: only those are linked to the consent types
     (Analytics → `analytics_storage`, Ads → `ad_storage`, `ad_user_data`,
     `ad_personalization`).
   - Do not let the *Smart Data Protector* block GTM (or turn it off): GTM must load,
     Consent Mode decides what the tags do.
4. **In GTM:**
   - Use tags with built-in consent checks (Google tag/GA4, Google Ads, Floodlight,
     Conversion Linker): they read Consent Mode themselves, no extra trigger is needed.
   - Other tags (Meta, LinkedIn, Hotjar, …): *Admin → Container settings → Enable consent
     overview* and give those tags the right type under *Consent settings → Require additional consent*
     (e.g. `ad_storage`), or fire them on a Usercentrics event.
   - Do not also add the Usercentrics tag in GTM: the banner already loads via the code.
   - Check (Tag Assistant / preview on the live domain): first a `consent default`
     with everything `denied`, after the choice a `consent update` that follows the choice.

## Go-live (checklist)

- [ ] Custom domain connected in Railway.
- [ ] **`SITE_URL=https://www.klant.nl`** set on the production service (without a trailing `/`,
      exactly the domain that should be in Google, with or without `www`).
      Railway redeploys. `SITE_URL` is read at **build** time.
      After that the admin on production only works via that domain, no longer via
      `*.up.railway.app`: `payload.config.ts` puts `SITE_URL` in the `csrf` list, so
      logging in with a cookie only works from that domain. Never set `serverURL`; that
      breaks media images via next/image.
- [ ] The other domain (www versus non-www) redirects to `SITE_URL`, via DNS or
      the registrar. If it does not, it gets noindex and there is no duplicate
      content, but no redirect either.
- [ ] **Does the site replace an existing website?** Add all old URLs that change
      to admin → Redirects (CSV import, see *Redirects and 404s*), or you lose their
      ranking. Get the old URLs from the old `sitemap.xml` or from Search Console → Pages.
      Check the 404 reports in the first few weeks for anything still missing.
- [ ] Check: `curl -sI https://www.klant.nl | grep -i robots`. This must be **empty**. And
      `https://www.klant.nl/sitemap.xml` must list all pages.
- [ ] Sitemap submitted in Google Search Console.
- [ ] Email provider chosen (SMTP or Microsoft 365) and a test email sent via the live domain, see
      [EMAIL.md](EMAIL.md).
- [ ] Cookie banner: `USERCENTRICS_ID` set on production and the banner appears on the
      live domain (see *Cookie banner* above).
- [ ] GTM: `GTM_ID` set on production, Google Consent Mode on in Usercentrics, and in
      Tag Assistant a `consent default` (`denied`) followed by a `consent update`
      (see *Google Tag Manager* above).
