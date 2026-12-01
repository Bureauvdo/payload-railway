# Teksten aanpassen via Claude Code (MCP)

Elke site heeft een MCP-endpoint op `https://<site>/api/mcp` (plugin `@payloadcms/plugin-mcp`).
Daarmee kan een collega in Claude Code vragen: *"pas de intro op de homepage aan naar …"*.
De wijziging staat direct live: geen deploy, geen Git- of Railway-toegang nodig.

## Wat een key mag

Elke geldige key mag **alle content-pagina's (globals) lezen en bijwerken**. Een nieuwe pagina
(`npm run new:page`) komt er vanzelf bij.

**SEO-pagina's** (`seo-pages`, zie [SEO-PAGES.md](SEO-PAGES.md)) staan standaard open: zoeken,
aanmaken en bijwerken. Nieuwe pagina's zijn een concept; publiceren = `_status: 'published'`
meesturen.

**Redirects** (lezen, aanmaken, bijwerken) en **404-meldingen** (lezen, bijwerken) staan
standaard open, zodat de SEO-specialist ze ook via Claude beheert (zie [SEO.md](SEO.md)).

**Andere collections** (bv. losse projecten of producten) staan standaard dicht. Per site zet je ze
open in `src/content/mcp.ts` (dat overschrijft de standaard hierboven):

```ts
export const mcpCollections = {
  projects: { find: true, create: true, update: true },
  reviews: { find: true, update: true },
}
```

Verwijderen kan nooit via MCP. Zet nooit persoonsgegevens open (formulierinzendingen,
gebruikers). Geen migratie nodig: alleen de config verandert.

Bewust alles-of-niets per key: vinkjes per pagina of collection zouden per site andere
databasekolommen geven, dus een migratie per site. Zie `payload.config.ts`.

## Een collega toegang geven

1. Maak in `/admin` → **Users** een account voor de collega (eigen e-mail).
2. De collega logt in en maakt onder **MCP → API Keys** een key: label = eigen naam,
   **Enable API Key** aan, en kopieert de key.
   (Een key hoort altijd bij de gebruiker die hem maakt. Zo zie je wie wat deed.)
3. De collega koppelt de site eenmalig in Claude Code:

   ```bash
   claude mcp add --transport http <klantnaam> https://<site>/api/mcp --header "Authorization: Bearer <api-key>"
   ```

**Intrekken:** verwijder de key (of zet *Enable API Key* uit) onder MCP → API Keys.

## Een wijziging terugdraaien

Elke pagina, en elke collection die via MCP open staat, bewaart zijn laatste 50 versies
(behalve redirects en 404-meldingen).
Open de pagina in `/admin` → tab **Versions** → kies een versie → **Restore**. Dat werkt voor
wijzigingen van Claude en van mensen.

## Concepten

Pagina's hebben concepten (zie [CONTENT.md](CONTENT.md)). Een wijziging via Claude wordt
standaard **gepubliceerd** en staat dus direct live. Wil je eerst kijken? Vraag Claude
"sla op als concept" (de tool heeft `draft: true`); publiceer daarna in de admin.

Let op: staat er in de admin nog een niet-gepubliceerd concept van die pagina, dan publiceert
een wijziging via Claude dat concept mee (Payload bouwt elke versie op de laatste versie).

## Goed om te weten

- Keys horen bij één omgeving (staging of productie) en reizen niet mee met `npm run promote`.
- Een key verloopt niet. Trek hem in als iemand vertrekt of de key gelekt kan zijn.
- Tekst die in de code staat (niet in de admin), wijzig je via GitHub en een PR, niet via MCP.
