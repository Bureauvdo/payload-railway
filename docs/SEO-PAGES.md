# SEO-pagina's

Met de collection **SEO-pagina's** (admin → SEO & marketing) maakt een marketeer of
SEO-specialist zelf pagina's aan, zonder developer. Elke site heeft hem; de opmaak richt de
developer per site één keer in. Dit is géén blokkenbouwer: elke SEO-pagina heeft dezelfde vaste
velden en dezelfde template.

## Wat de marketeer kan

- **Pagina aanmaken of dupliceren** (Payload: ⋯ → Dupliceren).
- **Inhoud**: titel, optionele H1 (leeg = titel), *kort antwoord* (40–60 woorden, met
  woordenteller), de tekst in de WYSIWYG-editor (H1–H4, citaat, lijsten, tabellen, links,
  afbeeldingen ín de tekst) en veelgestelde vragen.
- **Afbeeldingen**: optioneel een galerij (meerdere afbeeldingen) onder de tekst.
- **SEO**: dezelfde SEO-velden als elke pagina (meta title/description, noindex, canonical,
  delen, JSON-LD, extra code). Google-voorbeeld en zoekwoord-check lezen titel, H1 en URL mee.
- **URL**: slug (leeg = uit de titel; volgt de titel tot de pagina ooit gepubliceerd is) plus
  een *bovenliggende pagina*: onder "Diensten" wordt het `/diensten/<slug>`.
- **Concept, voorbeeld, inplannen**: autosave als concept, live preview naast het formulier,
  een deelbare voorbeeldlink (7 dagen, zonder login), publiceren of inplannen, 50 versies terug.
- **Automatisch offline op** een datum: daarna een 404 en weg uit de sitemap.
- **Weergave**: *Standaard template* of *Eigen HTML & CSS* (zie hieronder).
- **Via Claude Code (MCP)**: zoeken, aanmaken en bijwerken staan standaard open (zie
  [MCP.md](MCP.md)); verwijderen niet. Nieuwe pagina's zijn een concept tot `_status: 'published'`.
- In de lijst: kolommen titel, URL, status, meta title/description, noindex en datum.

## Hoe het werkt (developer)

| Bestand | Soort | Wat |
|---|---|---|
| `src/collections/SeoPages.ts` | core | de velden, toegang, versies |
| `src/content/seo-pages.ts` | core | pad, offline-filter, HTML-sanering |
| `src/app/(frontend)/[...slug]/page.tsx` | core | ophalen op `path`, 404, metadata, eigen HTML |
| `src/app/(frontend)/[...slug]/SeoPageTemplate.tsx` | **site** | de standaard template in de huisstijl |
| `src/content/Breadcrumbs.tsx` | core | zichtbaar kruimelpad + BreadcrumbList |

- **Template per site**: pas alleen `SeoPageTemplate.tsx` aan (classes, volgorde, een vaste CTA).
  Houd de SEO-eisen erin: één H1 (niet als de tekst zelf een H1 heeft), kruimelpad, kort
  antwoord bovenaan, "laatst bijgewerkt", inhoudsopgave bij ≥ 3 H2's, FAQ in `<details>` +
  FAQPage-JSON-LD en `<SeoExtras />`. Extra velden nodig? Dan in `SeoPages.ts` (core): liever
  via de template upstream, anders een migratie per site.
- **Vaste routes gaan voor**: de catch-all `[...slug]` vangt alleen wat geen vaste route is.
  Een SEO-pagina op `/contact` naast een vaste `/contact`-route is dus onzichtbaar (en staat
  niet in de sitemap). Elke andere onbekende URL krijgt via deze route de 404-pagina en komt in
  het 404-overzicht.
- **Sitemap**: gepubliceerde, online pagina's zonder noindex/"niet in de sitemap", met
  `lastModified`.
- **Interne links** in elke editor kunnen naar een SEO-pagina wijzen (`LINKABLE` in
  `src/content/editor.ts`); de link volgt de URL als die verandert.

## Eigen HTML & CSS

Voor een pagina die de SEO-specialist zelf opmaakt. Kruimelpad, metadata en SEO-extra's blijven.

- De HTML wordt **server-side gesaneerd** (`sanitize-html`): geen `<script>`, `<style>`,
  iframes, objects, formulieren, `on…`-attributen of `javascript:`-links. Wel koppen, tekst,
  lijsten, tabellen, afbeeldingen, links, `<details>`, en `class`/`id`/`style`/`aria-*`/`data-*`
  (dus ook `data-track`). Reden: elke admin-gebruiker en elke MCP-key kan dit veld vullen en de
  site draait op hetzelfde domein als `/admin`.
- Bij publiceren moet de HTML **precies één `<h1>`** hebben.
- De CSS komt in een `<style>` op de pagina. Er is geen echte scoping: begin elke selector met
  `.seo-custom` (de wrapper om de HTML), anders raakt hij de hele site.
- Embeds (video, kaart) kan dit veld niet; die horen als facade in de template (CLAUDE.site.md).
