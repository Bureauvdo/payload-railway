# Een nieuwe site starten (zónder de template te wijzigen)

**Lees dit eerst.** Deze repo is de **template** (blauwdruk) voor je
sites. Je ontwikkelt hier **nooit** rechtstreeks in. Per site maak je één
keer een **eigen kopie-repo** en daarin werk je. In de voorbeelden hieronder is
`<org>` je GitHub-account of -organisatie en `klant-x` de naam van de site.

## Het model

| | |
|---|---|
| **Template-repo** (deze) | de blauwdruk. Nooit per site aanpassen. → `Bureauvdo/payload-railway` |
| **Site-repo** | een kopie die je één keer maakt. **Hierin ontwikkel je.** → bv. `<org>/klant-x` |
| **Railway-project** | deployt de **site-repo** (niet de template) |
| **fleet** (optioneel) | register van alle sites + template-updates in bulk; alleen als je veel sites beheert |

Waarom? De template is de upstream voor ál je sites. Wijzig je 'm per site, dan
lopen bugfixes en updates door elkaar. Eén blauwdruk, veel losse kopieën.

---

## Stap 1 — Maak een kopie-repo van de template

Kies één:

- **GitHub UI:** open `github.com/Bureauvdo/payload-railway` → knop
  **Use this template → Create a new repository** → naam bv. `klant-x`.
- **CLI:**
  ```bash
  gh repo create <org>/klant-x --private --template Bureauvdo/payload-railway --clone
  ```

Je hebt nu een zelfstandige repo met alle template-code. De template blijft
ongemoeid.

## Stap 2 — Zet 'm op Railway

Snelste route (behoudt de automatische koppeling van Postgres + Bucket + vars):

1. **Deploy de template** één keer via
   [railway.com/deploy/payload](https://railway.com/deploy/payload) (of
   `railway deploy --template payload` in een gelinkt project). Railway zet
   Postgres + Bucket + app neer, al gekoppeld.
2. Ga in het project naar de app-service → **Settings → Source**:
   - Klik **Eject** (bij *Upstream Repo*) → maakt de service los van de template;
     je krijgt geen "template update"-meldingen meer en de service is van jou.
   - Bij **Source Repo**: **Disconnect** de template-repo en verbind **`klant-x`**.
3. Vanaf nu: elke push naar `klant-x` → Railway deployt. De template raak je
   nooit meer aan.

> Auto-deploy-op-push werkt pas als de Railway GitHub-app toegang heeft tot
> `klant-x`. Geef die toegang bij het verbinden; anders trigger je een deploy via
> **Settings → Check for updates → Update**.

4. **Start-commando en healthcheck** (start `npm run migrate && npm start`,
   healthcheck op `/`, timeout 600 s). Die zet de Railway-template niet; ze komen uit
   `.railway/railway.ts` in de klant-repo. Na het omzetten van de bron, in `klant-x`
   gekoppeld met `railway link`:

   ```bash
   node scripts/railway-iac.mjs && railway config plan && railway config apply
   ```

   Commit daarna `.railway/`. Zonder deze stap start de site zonder migraties. Zie
   [DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md#start-commando-en-healthcheck).

## Stap 3 — Ontwikkel lokaal in de klant-repo

```bash
git clone https://github.com/<org>/klant-x.git
cd klant-x
npm install
npm run setup      # maakt .env + PAYLOAD_SECRET
# DATABASE_URI = de public Postgres-URL van Railway (zie DEVELOPING.md)
npm run migrate
npm run seed
npm run dev        # → localhost:3000, admin op /admin
```

Volledige dagelijkse workflow (database kiezen, velden toevoegen, migraties,
naar productie): **[DEVELOPING.md](DEVELOPING.md)**.

## Stap 4 (optioneel) — Registreer de site in fleet

Alleen voor bureaus met veel sites uit deze template.
[Bureauvdo/fleet](https://github.com/Bureauvdo/fleet) is ons register van alle sites:
zonder dit blok krijgt een site geen template-updates (`fleet sync`) en staat hij
niet in de wekelijkse status. Eén losse site? Sla deze stap over en haal
template-fixes zelf binnen met `git cherry-pick` (zie [MAINTAINING.md](MAINTAINING.md)).
Voeg aan `sites.json` toe:

```json
{
  "name": "klant-x",
  "repo": "<org>/klant-x",
  "url": "https://<service>.up.railway.app",
  "railway": { "project": "<id>", "service": "<id>", "environment": "<id>" },
  "templateBase": "<sha>",
  "since": "2026-10-15"
}
```

- `railway`: de id's van project, app-service en environment (Railway-dashboard →
  Settings, of via de Railway-MCP).
- `templateBase`: de template-commit waarvan de site gemaakt is. Direct bij het
  aanmaken ophalen, vóór de template weer verandert:
  ```bash
  gh api repos/Bureauvdo/payload-railway/commits/main -q .sha
  ```

Commit + push in de fleet-repo. De eerste `./fleet sync` zet daarna `.template-sha`
in de site-repo.

---

## Template-updates later doorvoeren

Fix je iets in de **template** dat ook naar bestaande sites moet? Met fleet doet
`./fleet sync` in de fleet-repo: het cherry-pickt de nieuwe template-commits in
elke geregistreerde site en opent per site een PR die de CI zelf merget bij groen.
Zonder fleet haal je ze zelf binnen in je site-repo:

```bash
git remote add template https://github.com/Bureauvdo/payload-railway.git   # eenmalig
git fetch template && git cherry-pick <commit-sha>
```

Nooit andersom (sitewerk hoort niet in de template). Zie
[MAINTAINING.md](MAINTAINING.md).
