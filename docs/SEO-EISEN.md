<!-- seo-eisen v1 — managed by the skill nieuw-payload-project (scripts/seo_rules.mjs). Change the requirements in the skill and rerun the script, not by hand here. -->
# SEO and online-marketing requirements

What the online marketers must be able to do themselves, and what the site must get right on its own. Source:
*List of website requirements for online marketing* (SEO specialist). Where an SEO rule of thumb
applies, it is listed. The rules that apply to every build job are summarised in `CLAUDE.md`
(section *SEO & online marketing*); this document is the full list.

Check where a site stands: `node <skill>/scripts/seo_audit.mjs --dir .` (skill
`nieuw-payload-project`). It tests what can be tested automatically and lists the rest.

## Categories

| Category | Meaning | Who / where |
|---|---|---|
| **Core** | Generic feature every site needs | Belongs in the template `Bureauvdo/payload-railway`; sites get it via cherry-pick (`docs/MAINTAINING.md`) |
| **Build** | Rule that applies to every page or feature you build | Developer / agent, on every job |
| **Site** | Only if it applies to this client (blog, vacancies, languages, locations…) or at go-live | Per site |
| **Choice** | Clashes with the template's field-level model (devs build pages, no block builder — golden rule 5) | Needs an architecture decision first; do not build it on your own initiative |
| **Later** | Listed as "for later" | Do not build now, but keep it in mind |

---

## 1. Creating and managing pages

- **1.1 [Choice]** Create a new page and choose its type (service, landing page, blog, case, vacancy, location, contact), each with a suitable default structure, or have it generated. *How:* needs a `pages` collection with page types; in the template a developer creates pages (`npm run new:page`).
- **1.2 [Choice]** Duplicate an existing page as the basis for a new one. *How:* collections support this out of the box in Payload; globals do not.
- **1.3 [Choice]** Decide which page a page sits under, so the URL follows the structure (`/diensten/seo/`). *How:* `@payloadcms/plugin-nested-docs` on a pages collection. In the template: the folder structure under `(frontend)/` determines the URL (see 6 and the Build rules).
- **1.4 [Core]** Save a page as a draft, have it reviewed, then publish it. *How:* `versions: { drafts: true }` on the content globals/collections; the frontend reads the published version.
- **1.5 [Core]** Schedule publication for a date and time. *How:* `versions: { drafts: { schedulePublish: true } }` + the Payload jobs runner (`jobs.autoRun`).
- **1.6 [Core]** Take a page offline or archive it without deleting it. *How:* status field or unpublish; offline = 404/410 and removed from the sitemap.
- **1.7 [Core]** Preview on mobile and desktop before publishing. *How:* `admin.livePreview` with breakpoints + Next draft mode.
- **1.8 [Core]** Share a preview link with the client; that link does not appear in Google. *How:* preview route with a token, always `noindex`.
- **1.9 [Core]** Restore an earlier version of a page. *How:* versions (restore is built into the admin).
- **1.10 [Core]** See who changed what and when. *How:* versions + an `updatedBy` field via a `beforeChange` hook.
- **1.11 [Core]** Edit the main menu and footer menu yourself. *How:* a `navigatie` global (array with a link to a page/URL); header and footer read it.
- **1.12 [Build]** Changes are live within a minute of publishing. *How:* the `(frontend)` layout renders `force-dynamic`; do not add long caching/ISR without a revalidate hook on publish.
- **1.13 [Core]** Take a page offline automatically on a date (promotion page). *How:* field `offlineOp` (date) → after that 404/410 and removed from the sitemap.
- **1.14 [Choice]** Copy pages to another language or client site.
- **1.15 [Choice]** Give clients their own login that can only edit their own content. *How:* Payload access control per role/field.

## 2. Text and blocks

- **2.1 [Choice]** Build a page from blocks you can drag, hide, duplicate and delete. *Note:* the template deliberately has no block builder (golden rule 5). Only after an explicit decision.
- **2.2 [Choice]** At least these blocks: hero, text, text with image, USPs, CTA, FAQ, reviews, logos, team, pricing table, comparison table, video, form, contact, timeline, related pages. *In the template:* the same parts as fixed sections with editable fields in the page route.
- **2.3 [Build]** Exactly one H1 per page, with a warning if it is missing or there are two. *How:* the H1 is in the route JSX (once); richText fields must not contain an H1.
- **2.4 [Core]** Subheadings H2, H3, H4 in text, with a warning if a level is skipped (H2 → H4). *How:* `HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] })` in the Lexical editor + a `validate` that reports skips.
- **2.5 [Core]** Bulleted lists, numbered lists, tables and quotes. Tables are real tables, not an image. *How:* standard Lexical features + `EXPERIMENTAL_TableFeature()`; `<Rich>` renders `<table>`.
- **2.6 [Core]** Create an internal link by searching for and picking an existing page, so the link keeps working when the URL changes. *How:* `LinkFeature({ enabledCollections: [...] })`; requires pages as documents (see 1.1).
- **2.7 [Core]** For an external link, choose nofollow, sponsored and open in a new tab. *How:* `LinkFeature({ fields })` with a `rel` field (hasMany: nofollow, sponsored) + `newTab`.
- **2.8 [Build]** Buttons with their own text and link. *How:* a `knop` group (text + link) in the content group.
- **2.9 [Build]** Reuse a block on several pages and edit it in one place (fixed CTA). *How:* a dedicated global (e.g. `cta`) that several routes read.
- **2.10 [Build]** Questions and answers in an FAQ block. *How:* array `faq` (question, answer) + automatic FAQPage JSON-LD (7.4).
- **2.11 [Build]** A "related pages" block, filled by hand or automatically by category.
- **2.12 [Build]** A "short answer"/summary block at the top of a page. Rule of thumb: **40–60 words** (good for AI answers and featured snippets). *How:* textarea `kortAntwoord` with a word counter/validation.
- **2.13 [Core]** Automatic table of contents on long pages, built from the H2s. *How:* helper that extracts the H2s from richText + anchors.
- **2.14 [Build]** Per page, a sticky button bar at the bottom on mobile that can be switched on/off (call, WhatsApp, quote). *How:* checkbox in the content group; numbers from the company details (7.1).

## 3. Images and video

- **3.1 [Core]** Media library with folders and search. *How:* `folders: true` on the media collection.
- **3.2 [Core]** Alt text on every image, required on upload. Rule of thumb: describe what is shown, **max. ± 125 characters**; counter with a warning when it is longer. *How:* `alt` is already `required`; add `maxLength`/a counter.
- **3.3 [Core]** Mark an image as "decorative" (empty alt) for pure mood images. *How:* checkbox `decoratief`; alt only required when it is off; `<Img>` then renders `alt=""`.
- **3.4 [Build]** Be able to override the alt text per page when the same image means something different elsewhere. *How:* optional alt field next to the upload field, passed to `<Img alt>`.
- **3.5 [Core]** Edit the file name. Rule of thumb: **lowercase, hyphens, descriptive** (`led-verlichting-winkel-hedel.jpg`). *How:* `beforeOperation` hook that normalises the filename.
- **3.6 [Core]** Add a caption. *How:* field `bijschrift` → `<figcaption>`.
- **3.7 [Core]** Choose a focal point, so the crop stays right on mobile. *How:* `focalPoint` (on by default) + `imageSizes`.
- **3.8 [Core]** Images are resized and compressed automatically. *How:* `imageSizes` + `formatOptions` (webp/avif) and `next/image`.
- **3.9 [Build]** YouTube/Vimeo with title and description; the video only loads after a click. *How:* facade component (thumbnail + button) + VideoObject JSON-LD.
- **3.10 [Core]** Warning on upload when a file is **> ± 500 kB** or **wider than 2500 px**.
- **3.11 [Core]** Overview of all images without alt text. *How:* filter/column in the media list.
- **3.12 [Later]** AI suggestion for the alt text that the marketer can edit.

## 4. SEO settings per page

Every page, every blog article and every other item has its own **SEO** tab. In the template:
`seoFields` + `seoMetadata()` from `src/content/seo.ts`.

- **4.1 [Core]** Meta title with a character counter and a warning when it is too long. Rule of thumb: **50–60 characters, main keyword first, brand name last.** *How:* `MetaTitleField` from `@payloadcms/plugin-seo/fields` or a custom counter component.
- **4.2 [Core]** Meta description with a character counter and a warning when it is too long or too short. Rule of thumb: **120–155 characters, with a clear reason to click.** *How:* `MetaDescriptionField`.
- **4.3 [Core]** Empty title/description → the site generates a tidy version itself (title = page title + brand name, description = start of the first paragraph). **Never an empty or duplicate one.** *How:* `seoMetadata()` falls back to the code defaults; every route passes unique defaults.
- **4.4 [Choice]** Edit the URL (slug) in the admin, with an automatic 301 from old to new. Rule of thumb: **short, lowercase, hyphens, no stop words.** *In the template* the URL is the folder name; a developer who changes it adds the 301 to `redirects.json` (Build rule).
- **4.5 [Core]** Set the canonical URL; by default a page points to itself. *How:* `seoMetadata()` sets `alternates.canonical = path`; add an override field.
- **4.6 [Core]** Set a page to **noindex**; the page then also disappears from the sitemap. *How:* checkbox in `seoFields` → `robots: { index: false }` + filter in `sitemap.ts`.
- **4.7 [Core]** Set a page to **nofollow**.
- **4.8 [Core]** Exclude a page from the sitemap.
- **4.9 [Core]** Set per page how it looks when shared (LinkedIn, Facebook, WhatsApp): its own title, description and image (**1200 × 630**). Empty = meta title, description and featured image.
- **4.10 [Core]** Preview of how the page appears in Google (title, URL, description). *How:* `PreviewField` from `@payloadcms/plugin-seo/fields`.
- **4.11 [Core]** Field for the focus keyword, with a warning when it is not in the title, H1 or URL.
- **4.12 [Core]** Overview of all pages with title, description and noindex status, with export to Excel.
- **4.13 [Core]** Field to add extra structured data (JSON-LD) yourself.

## 5. Blog, knowledge base and authors

Only build this if the client needs it; and then according to these requirements.

- **5.1 [Site]** Blog articles with categories and tags.
- **5.2 [Site]** Authors with name, job title, photo, short bio, expertise and LinkedIn link; each author has their own page (important for **E-E-A-T**).
- **5.3 [Site]** Choose an author per article; name + link to the author page appear with the article.
- **5.4 [Site]** View and edit the publication date and "last updated" date; **both visible on the page.**
- **5.5 [Site]** Overview page per category with its own intro, meta title and description.
- **5.6 [Site]** Automatic related articles below an article.
- **5.7 [Site]** Cases with client, sector and results, linked to services.
- **5.8 [Site]** Offer a whitepaper/e-book after a form is filled in.
- **5.9 [Site]** Event and webinar pages with date and registration (Event markup).
- **5.10 [Site]** Vacancies that appear in **Google for Jobs** (JobPosting markup).

## 6. Redirects, 404s and indexing

- **6.1 [Core]** Add a 301 redirect from an old to a new URL yourself, without a developer. *Now:* `redirects.json` (developer). *How:* `@payloadcms/plugin-redirects` + lookup on a 404.
- **6.2 [Core]** Import a list of redirects in one go via Excel/CSV (needed for the migration from Mach3).
- **6.3 [Core]** Set a page to **410 – deliberately removed**.
- **6.4 [Core]** Fill the 404 page yourself (text, search field, popular links). *How:* `not-found.tsx` that reads a global.
- **6.5 [Core]** Edit `robots.txt`. *How:* `src/app/robots.ts` + extra rules from a global.
- **6.6 [Core]** The sitemap updates itself on publish, edit or delete. *Now:* `src/app/sitemap.ts` (fixed routes automatically; dynamic routes via `extra` or the database — Build rule).
- **6.7 [Core]** List of URLs that return a 404, with one-click redirect creation.
- **6.8 [Core]** Redirect a whole folder at once (everything under `/oud/` to `/nieuw/`). *Now:* `redirects.json` with `"/oud/:path*"`.
- **6.9 [Choice]** Warning when deleting a page that other pages still link to.

## 7. Company details and structured data

The marketer fills in plain fields; the site turns them into structured data for Google and AI.

- **7.1 [Core]** Company details in one place: name, logo, address, phone, email, KvK (Chamber of Commerce number), opening hours, links to LinkedIn, Instagram, Facebook, TikTok and YouTube. *How:* a `bedrijf` global.
- **7.2 [Build]** Those details appear the same everywhere: footer, contact page and structured data (local SEO and AI). Never hardcoded in several places.
- **7.3 [Build]** Articles automatically get Article markup with author and dates.
- **7.4 [Build]** FAQ blocks automatically get FAQPage markup.
- **7.5 [Core]** Every page automatically gets a breadcrumb, **visible and as BreadcrumbList markup**.
- **7.6 [Build]** Locations, services, vacancies, events, videos and products automatically get the matching markup (LocalBusiness, Service, JobPosting, Event, VideoObject, Product).
- **7.7 [Build]** All markup passes the [Rich Results Test](https://search.google.com/test/rich-results) without errors.

## 8. Visible in ChatGPT and other AI

ChatGPT, Perplexity, Claude, Copilot and Google AI Overviews only cite what they can read directly.

- **8.1 [Core]** Set per AI bot whether it may read the site. **Default: search bots allowed** (OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User, Bingbot for Copilot); **training bots on/off per client** (GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended). *How:* rules in `src/app/robots.ts`, configurable via a global.
- **8.2 [Build]** All text in blocks, including FAQs, tabs and collapsible sections, is readable without clicking: the content is in the server-side HTML.
- **8.3 [Build]** Tables are real tables, not an image.
- **8.4 [Build]** The "last updated" date is visible on the page.
- **8.5 [Core]** An `llms.txt` that the site generates itself and the marketer can add to. *How:* `src/app/llms.txt/route.ts` (pages + summaries) + a free-text field in a global.
- **8.6 [Build]** A "short answer" block at the top of pages (see 2.12).

## 9. Codes and tracking

Most tools (GA4, Meta Pixel, LinkedIn, Hotjar, Clarity) are set up by the marketers themselves in
Google Tag Manager. The site mainly needs to hold a few codes and pass on the right events.

- **9.1 [Core]** Enter the GTM code (`GTM-XXXXXXX`) in the settings; it goes on every page. *How:* field in an `instellingen` global → `GoogleTagManager` from `@next/third-parties/google`.
- **9.2 [Core]** Enter the cookie banner code (Cookiebot, CookieYes…), working with **Google Consent Mode v2** (consent default `denied` before GTM loads).
- **9.3 [Core]** Google Search Console verification code. *How:* `metadata.verification.google`.
- **9.4 [Core]** Meta domain verification. *How:* `metadata.other['facebook-domain-verification']`.
- **9.5 [Core]** Place an extra code on a single page (e.g. only the thank-you page).
- **9.6 [Core]** Site-wide extra code in head and body, for tools that cannot go through GTM.
- **9.7 [Build]** A link in the footer that lets visitors change their cookie choice.
- **9.8 [Core]** **No tracking on test and preview environments.** *How:* only render GTM/the cookie banner when the host equals `SITE_URL` (same logic as the noindex in `next.config.ts`).

What the site itself must send to the `dataLayer`:

- **9.9 [Core]** A `page_view` on every page change, including client-side navigation. *How:* client component on `usePathname()`.
- **9.10 [Build]** `form_submit` with `form_name` after a form has been sent successfully.
- **9.11 [Build]** Event on a click on a phone number, email, WhatsApp, CTA button or download (e.g. `click_phone`, `click_email`, `click_whatsapp`, `click_cta`, `file_download`).
- **9.12 [Build]** A fixed name on buttons and blocks (`data-track="hero-cta"`), so measurements do not break when the design changes.
- **9.13 [Core]** Remember campaign data from the URL (UTMs, `gclid`, `gbraid`, `wbraid`, `fbclid`) and send it with every form.
- **9.14 [Later]** Custom domain for GTM (server-side tagging, e.g. `meten.klantnaam.nl`).
- **9.15 [Later]** Events on scrolling, watching video and on-site search.

## 10. Forms and landing pages

- **10.1 [Core]** Build forms yourself: add fields, make them required, dropdowns, checkboxes, file upload. *How:* `@payloadcms/plugin-form-builder`.
- **10.2 [Core]** Set per form who receives the submission, which confirmation email the submitter gets and which thank-you page/message appears.
- **10.3 [Build]** Be able to place a form as a section on any page.
- **10.4 [Core]** View submissions in the CMS and export them.
- **10.5 [Core]** Connect a form to a CRM/mailing tool (HubSpot, ActiveCampaign, Mailchimp…).
- **10.6 [Core]** Spam protection without puzzles for the visitor (honeypot + time check, or invisible Turnstile).
- **10.7 [Build]** Campaign landing page without the main menu, not in Google by default (noindex, not in the sitemap).
- **10.8 [Later]** Multi-step forms.
- **10.9 [Later]** Fields that only appear for a particular answer.
- **10.10 [Later]** Test a page in two variants (A/B test).
- **10.11 [Later]** Appointment scheduler (Calendly etc.) as a section — load after a click (12.2).
- **10.12 [Later]** Pop-up or slide-in with a form.

## 11. Languages and locations

Only needed for clients where this applies.

- **11.1 [Site]** Page in several languages, each language with its own URL, meta title, description and alt texts. *How:* Payload `localization` + a language prefix in the routes.
- **11.2 [Site]** The site links language versions for Google itself (**hreflang**, incl. `x-default`). *How:* `alternates.languages` in the metadata.
- **11.3 [Site]** The language switcher goes to the same page in the other language, not to the home page.
- **11.4 [Site]** Locations with address, opening hours (including public holidays), phone, photos and directions; each location has its own page (LocalBusiness markup).
- **11.5 [Site]** For a web shop: decide per filter/category whether it may be in Google, with its own title and text.

## 12. What the site must do on its own

The marketer configures nothing here, but it has to be right.

- **12.1 [Build]** All pages fast on mobile and green on the Core Web Vitals: **LCP < 2.5 s, INP < 200 ms, CLS < 0.1**, also with the cookie banner and tracking enabled.
- **12.2 [Build]** Videos, maps and chat widgets only load when they are needed.
- **12.3 [Build]** The page does not shift while loading, not even because of the cookie banner.
- **12.4 [Build]** All text is directly in the HTML (server components), so Google and AI bots can read everything.
- **12.5 [Site]** One address per page: with/without www and with/without a trailing `/` redirect to one version. *Now:* Next redirects the trailing slash; www ↔ non-www at go-live (`docs/SEO.md`).
- **12.6 [Build]** Links with UTMs or ad IDs do not create duplicate pages. *How:* canonical to the clean path (always pass `path` to `seoMetadata`).
- **12.7 [Core]** Test and preview environments do not appear in Google. *Now:* `X-Robots-Tag: noindex` on everything except `SITE_URL`.
- **12.8 [Core]** The sitemap is at `/sitemap.xml` and is always up to date.
- **12.9 [Build]** The 404 page really returns a 404. *How:* `notFound()` from `next/navigation`, never a 200 with "not found".
- **12.10 [Core]** When a page without its own share image is shared, the site automatically generates a tidy image (title + logo). *How:* `opengraph-image.tsx` with `ImageResponse` from `next/og`.
- **12.11 [Build]** Every part works well on mobile: readable text (≥ 16 px), buttons large enough to tap (≥ 44 × 44 px).
