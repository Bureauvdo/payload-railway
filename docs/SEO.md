# SEO

Wat de template regelt, en wat je per site moet doen.

## Automatisch (core)

| Wat | Waar |
|---|---|
| **Noindex op alles behalve het echte domein.** Elke response krijgt `X-Robots-Tag: noindex, nofollow`, tenzij de host gelijk is aan `SITE_URL`. Dus `*.up.railway.app`, staging en een site zonder `SITE_URL` komen nooit in Google. | `next.config.ts` |
| `/robots.txt`: alles mag behalve `/admin`; met de sitemap-regel als `SITE_URL` gezet is | `src/app/robots.ts` |
| `/sitemap.xml`: alle vaste routes onder `(frontend)`, automatisch bij de build | `src/app/sitemap.ts` |
| **Redirects in de admin** (301, 302, 410, hele mappen, CSV-import/-export) en een **404-overzicht**, zie *Redirects en 404's* hieronder | `src/collections/Redirects.ts`, `src/proxy.ts` |
| 301-redirects in code (developer) | `redirects.json` |
| Velden voor SEO-titel, -omschrijving en social-afbeelding in de admin, plus een helper voor de metadata | `src/content/seo.ts` |
| **Cookiebanner (Usercentrics)** alleen op het echte domein, als `USERCENTRICS_ID` gezet is | `src/content/consent.tsx`, via `<SiteHead />` (`src/content/head.tsx`) |
| **Google Tag Manager + Consent Mode v2** (default `denied`) alleen op het echte domein, als `GTM_ID` gezet is | `src/content/head.tsx` (`<SiteHead />`) |
| Consent-facade voor embeds (Calendly, YouTube, kaarten): laadt pas met toestemming voor die dienst | `src/content/ConsentEmbed.tsx` |

## Per site

1. **Layout** (`src/app/(frontend)/layout.tsx`): `lang="nl"`, `metadataBase: siteUrl`, een
   echte `title: { default, template }`, `description` en `openGraph.siteName`.
2. **Elke pagina** heeft een eigen titel en omschrijving:
   ```ts
   import { seoMetadata } from '@/content/seo'
   export async function generateMetadata() {
     const c = await getContent('contact')
     return seoMetadata(c.seo, { title: 'Contact', description: '…', path: '/contact' })
   }
   ```
   Wil de klant of marketeer titel en omschrijving zelf aanpassen? Zet dan `seoFields`
   in de content-groep (de wizard `npm run new:page` doet dit al) en maak een migratie.
   Zonder admin-velden geef je `null` mee: `seoMetadata(null, { … })`.
3. **Eén `<h1>` per pagina** en een `alt`-tekst bij elke afbeelding.
4. **Dynamische routes** (`[slug]`) voeg je toe aan `extra` in `src/app/sitemap.ts`.

## Redirects en 404's

**Marketeer (admin → SEO & marketing):**

- **Redirects:** *Van* is het oude pad zonder domein (`/oude-pagina`), *Naar* een pad op de
  eigen site of een volledige URL. Soort **301** (permanent, standaard), **302** (tijdelijk)
  of **410 – bewust verwijderd** (geen doel; Google haalt de pagina sneller weg dan bij een 404).
  Binnen ± een minuut live. Een query-string (`?utm_source=…`) gaat mee naar het doel.
- **Hele map:** `/oud/*` → `/nieuw/*` stuurt `/oud/a/b` door naar `/nieuw/a/b`. Zonder `*` in
  het doel gaat alles naar die ene URL. Een exacte redirect gaat voor een map.
- **Importeren (bv. bij de overstap van een oude site):** zet in Excel de kolommen `from`,
  `to_url` en `type` (301, 302 of 410), sla op als CSV (komma's) en kies in de lijst Redirects
  rechtsboven **Import**. Voorbeeld:
  ```csv
  from,to_url,type
  /oude-pagina,/nieuwe-pagina,301
  /oud/*,/nieuw/*,301
  /actie-2023,,410
  ```
  **Export** (zelfde menu) geeft dezelfde kolommen terug.
- **404-meldingen:** URL's waarop bezoekers een 404 kregen, vaakst bovenaan (bots en bestanden
  zoals `.png` of `/wp-…` worden overgeslagen). Open er een, vul *Doorsturen naar* in en sla
  op: de 301 staat in Redirects en de melding verdwijnt.
- Wijzigt de URL van een pagina met een eigen URL-veld, dan maakt de site zelf een 301 van
  oud naar nieuw en past bestaande redirects naar de oude URL aan (geen ketens).

**Developer:** `src/proxy.ts` handelt de redirects af. Hij haalt de tabel ± elke minuut op via
`/next/redirects` (geen databasequery per request); lukt dat niet, dan werkt de site gewoon
zonder. De proxy slaat `/admin`, `/api`, `/_next`, `/next/` en bestanden over (oude
`.html`/`.php`/`.asp(x)`-URL's niet). `redirects.json` blijft voor redirects die in code horen
(bv. bij het hernoemen van een route-map); die gaan vóór de admin-redirects. Pagina's die een
404 geven loggen dat met `logNotFound(path)` uit `src/content/not-found-log.ts`.

## Cookiebanner (Usercentrics)

Elke klant heeft een eigen Usercentrics-configuratie (settings-ID) met eigen teksten,
styling en diensten. De template laadt alleen de banner; de inhoud regel je in
Usercentrics.

1. **Railway:** zet `USERCENTRICS_ID=<settings-ID>` op de **production**-omgeving. De
   banner laadt alleen als ook `SITE_URL` gezet is en het request op dat domein
   binnenkomt. Railway-previews, staging en localhost krijgen niets (geen banner, geen
   tracking). Testen kan dus alleen op het live domein.
2. **Layout:** de `<head>` van `src/app/(frontend)/layout.tsx` bevat alleen
   `<SiteHead />` (uit `@/content/head`). Die rendert de Consent Mode v2-default,
   `<Usercentrics />` en GTM (zie *Google Tag Manager* hieronder). Head-code komt altijd in
   `SiteHead`, nooit direct in de layout: de layout is site-specifiek.
   **Bestaande sites:** zet eenmalig `<head><SiteHead /></head>` in de layout van de site
   (en haal een losse `<Usercentrics />` weg). Vanaf dan komen head-wijzigingen zonder
   conflict via `fleet sync`.
3. **Embeds:** voeg elke dienst die je embedt (bv. Calendly, YouTube Video, Google Maps)
   toe in de Usercentrics-configuratie van de klant, en render de embed met
   `ConsentEmbed`. `service` moet gelijk zijn aan de dienstnaam in Usercentrics
   (hoofdletters maken niet uit):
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
   Al toestemming → de iframe laadt meteen. Anders een facade met knop; een klik accepteert
   alleen die dienst. Zonder Usercentrics (geen ID, ander domein) is het een gewone
   klik-facade. De facade is bewust kaal: geef `className` mee en style hem per site.
4. **Footer:** een link waarmee bezoekers hun keuze wijzigen, bv.
   `<button onClick={() => window.UC_UI?.showSecondLayer()}>Cookie-instellingen</button>`
   (in een client component), of de privacy-knop van Usercentrics zelf.

## Google Tag Manager + Consent Mode v2

De marketeers regelen tracking (GA4, Ads, Meta, …) in GTM; in de code komen geen losse
tracking-scripts. De template laadt alleen de GTM-container, met Google Consent Mode v2.

1. **Railway:** zet `GTM_ID=GTM-XXXXXXX` op de **production**-omgeving. Net als de banner
   laadt GTM alleen als `SITE_URL` gezet is en het request op dat domein binnenkomt; nooit
   op previews, staging of localhost. Een ongeldig ID (niet `GTM-` + hoofdletters/cijfers)
   wordt genegeerd.
2. **Volgorde in `<head>`** (`<SiteHead />`, `src/content/head.tsx`):
   1. Consent Mode v2-default: `ad_storage`, `ad_user_data`, `ad_personalization` en
      `analytics_storage` op `denied`, met `wait_for_update: 2000`. Staat erin zodra GTM
      of Usercentrics aan staat.
   2. Usercentrics (als `USERCENTRICS_ID` gezet is). Die stuurt na de keuze van de
      bezoeker (en bij elk bezoek met een bewaarde keuze) `gtag('consent','update',…)`.
   3. GTM.
3. **In Usercentrics** (Admin Interface, per klant):
   - *Configuration → CMP Settings → Google Consent Mode* aan (bij nieuwe accounts staat
     die al aan) en opslaan. Usercentrics pusht dan zelf de consent-update; de template
     bouwt daar geen eigen logica voor.
   - Gebruik voor Google-diensten de standaard-templates (Google Analytics, Google Ads,
     …), geen eigen (custom) diensten: alleen die zijn gekoppeld aan de consent-types
     (Analytics → `analytics_storage`, Ads → `ad_storage`, `ad_user_data`,
     `ad_personalization`).
   - Laat de *Smart Data Protector* GTM niet blokkeren (of zet hem uit): GTM moet laden,
     Consent Mode bepaalt wat de tags doen.
4. **In GTM:**
   - Gebruik tags met ingebouwde consent-checks (Google-tag/GA4, Google Ads, Floodlight,
     Conversion Linker): die lezen Consent Mode zelf, daar is geen extra trigger nodig.
   - Andere tags (Meta, LinkedIn, Hotjar, …): *Admin → Container settings → Enable consent
     overview* en geef zulke tags bij *Consent settings → Require additional consent* het
     juiste type (bv. `ad_storage`), of vuur ze op een Usercentrics-event.
   - Zet de Usercentrics-tag niet ook nog in GTM: de banner laadt al via de code.
   - Controle (Tag Assistant / preview op het live domein): eerst een `consent default`
     met alles `denied`, na de keuze een `consent update` die de keuze volgt.

## Livegang (checklist)

- [ ] Custom domein gekoppeld in Railway.
- [ ] **`SITE_URL=https://www.klant.nl`** gezet op de production-service (zonder `/` aan
      het eind, precies het domein dat in Google moet komen, met of zonder `www`).
      Railway deployt opnieuw. `SITE_URL` wordt bij de **build** ingelezen.
      Daarna werkt de admin op production alleen nog via dat domein, niet meer via
      `*.up.railway.app`: `payload.config.ts` zet `SITE_URL` in de `csrf`-lijst, dus
      inloggen met een cookie lukt alleen vanaf dat domein. Zet nooit `serverURL`, dat
      breekt media-afbeeldingen via next/image.
- [ ] Het andere domein (www tegenover zonder www) stuurt door naar `SITE_URL`, via DNS of
      de registrar. Doet het dat niet, dan krijgt het noindex en is er geen dubbele
      content, maar ook geen doorverwijzing.
- [ ] **Vervangt de site een bestaande website?** Zet alle oude URL's die anders worden
      in admin → Redirects (CSV-import, zie *Redirects en 404's*), anders verlies je hun
      ranking. Haal de oude URL's uit de oude `sitemap.xml` of uit Search Console → Pagina's.
      Kijk de eerste weken bij 404-meldingen wat er nog mist.
- [ ] Controle: `curl -sI https://www.klant.nl | grep -i robots`. Dit moet **leeg** zijn. En
      `https://www.klant.nl/sitemap.xml` moet alle pagina's tonen.
- [ ] Sitemap ingediend in Google Search Console.
- [ ] E-mailprovider gekozen (SMTP of Microsoft 365) en testmail via het live domein, zie
      [EMAIL.md](EMAIL.md).
- [ ] Cookiebanner: `USERCENTRICS_ID` gezet op production en de banner verschijnt op het
      live domein (zie *Cookiebanner* hierboven).
- [ ] GTM: `GTM_ID` gezet op production, Google Consent Mode aan in Usercentrics, en in
      Tag Assistant een `consent default` (`denied`) gevolgd door een `consent update`
      (zie *Google Tag Manager* hierboven).
