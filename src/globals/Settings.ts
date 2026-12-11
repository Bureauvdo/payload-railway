import type { FieldHook, GlobalConfig } from 'payload'

// Instellingen voor tracking, verificatie, extra code, robots.txt, llms.txt en de 404-pagina
// (SEO-eisen 6.4, 6.5, 8.1, 8.5, 9.1–9.6). Geen publieke read: de site leest dit server-side
// via de local API. Zet hier niets geheims in; alles belandt in de HTML of in /robots.txt.
// Gelezen door src/content/head.tsx, src/app/robots.txt, src/app/llms.txt en (frontend)/not-found.tsx.

const matches = (re: RegExp, msg: string) => (v: unknown) => !v || re.test(String(v)) || msg

// Plakt iemand de hele <meta>-tag, bewaar dan alleen de code uit content="…".
const metaContent: FieldHook = ({ value }) =>
  typeof value === 'string' ? (value.match(/content=["']([^"']+)["']/)?.[1] ?? value).trim() : value

// AI-bots (eis 8.1). Zoekbots tonen de site als bron in AI-antwoorden; trainingsbots
// gebruiken de teksten om modellen te trainen. Niets geblokkeerd = alles mag.
export const AI_BOTS = {
  'OAI-SearchBot': 'OAI-SearchBot (ChatGPT zoeken)',
  'ChatGPT-User': 'ChatGPT-User (ChatGPT opent een link)',
  PerplexityBot: 'PerplexityBot (Perplexity zoeken)',
  'Perplexity-User': 'Perplexity-User (Perplexity opent een link)',
  'Claude-SearchBot': 'Claude-SearchBot (Claude zoeken)',
  'Claude-User': 'Claude-User (Claude opent een link)',
  Bingbot: 'Bingbot (Bing en Copilot, let op: ook gewone Bing-resultaten)',
  GPTBot: 'GPTBot (training OpenAI)',
  ClaudeBot: 'ClaudeBot (training Anthropic)',
  'Google-Extended': 'Google-Extended (training Gemini)',
  CCBot: 'CCBot (Common Crawl, training)',
  'Applebot-Extended': 'Applebot-Extended (training Apple)',
}

// Inhoud van /robots.txt. Indexeren blokkeren op niet-live domeinen gebeurt via de
// X-Robots-Tag-header (next.config.ts), niet hier: Google moet die pagina's kunnen
// crawlen om de noindex te zien.
export function robotsTxt(
  s: { blockedBots?: string[] | null; robotsExtra?: string | null },
  siteUrl?: string,
) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    '',
    ...(s.blockedBots ?? []).flatMap((bot) => [`User-agent: ${bot}`, 'Disallow: /', '']),
    ...(s.robotsExtra?.trim() ? [s.robotsExtra.trim(), ''] : []),
    ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`, ''] : []),
  ].join('\n')
}

const liveOnly = 'Alleen actief op het live domein (SITE_URL), nooit op test of preview.'

// Een leeg veld valt terug op een env-var. Staat die op de server, toon dan de actieve waarde
// (grijs in het veld en in de uitleg), anders lijkt het alsof er niets is ingesteld en vult
// iemand hem dubbel of anders in. De waarden zijn openbaar (HTML). De uitleg is een functie:
// zo leest hij de env-var pas bij het tonen en komt hij niet in payload-types.ts (dat moet
// overal gelijk zijn, ook in CI zonder die env-vars).
const fromEnv = (name: string, fallback: string) => {
  const v = () => process.env[name]?.trim()
  return {
    placeholder: v() || fallback,
    note: (extra: string) => () =>
      (v()
        ? `Nu actief via de server (env-var ${name}): ${v()}. Iets invullen hier gaat daarvoor.`
        : `Leeg = de env-var ${name} (nu niet ingesteld).`) + ` ${extra}`,
  }
}
const gtmEnv = fromEnv('GTM_ID', 'GTM-XXXXXXX')
const ucEnv = fromEnv('USERCENTRICS_ID', '')

export const Settings: GlobalConfig = {
  slug: 'settings',
  label: 'Instellingen',
  admin: { group: 'SEO & marketing' },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Tracking',
          description: liveOnly,
          fields: [
            {
              name: 'gtmId',
              type: 'text',
              label: 'Google Tag Manager-ID',
              validate: matches(/^GTM-[A-Z0-9]+$/, 'Vul een ID in als GTM-XXXXXXX.'),
              admin: {
                placeholder: gtmEnv.placeholder,
                description: gtmEnv.note('GA4, Meta Pixel enz. zet je in GTM zelf.'),
              },
            },
            {
              name: 'usercentricsId',
              type: 'text',
              label: 'Usercentrics settings-ID (cookiebanner)',
              validate: matches(/^[A-Za-z0-9_-]+$/, 'Alleen letters, cijfers, - en _.'),
              admin: {
                placeholder: ucEnv.placeholder,
                description: ucEnv.note('Werkt met Google Consent Mode v2 (standaard alles geweigerd tot de bezoeker kiest).'),
              },
            },
          ],
        },
        {
          label: 'Verificatie',
          description: 'Plak de code, of de hele <meta>-tag; de code wordt eruit gehaald.',
          fields: [
            {
              name: 'googleVerification',
              type: 'text',
              label: 'Google Search Console',
              hooks: { beforeChange: [metaContent] },
            },
            {
              name: 'metaVerification',
              type: 'text',
              label: 'Meta (Facebook) domeinverificatie',
              hooks: { beforeChange: [metaContent] },
            },
          ],
        },
        {
          label: 'Extra code',
          description: `Voor tools die niet via Google Tag Manager kunnen. ${liveOnly} Laadt zonder cookietoestemming: alleen gebruiken als dat mag.`,
          fields: [
            {
              name: 'headCode',
              type: 'code',
              label: 'Code in <head>',
              admin: { language: 'html', description: 'Komt na de cookiebanner en GTM.' },
            },
            {
              name: 'bodyCode',
              type: 'code',
              label: 'Code onderaan <body>',
              admin: { language: 'html' },
            },
          ],
        },
        {
          label: 'Robots & AI',
          fields: [
            {
              name: 'blockedBots',
              type: 'select',
              hasMany: true,
              label: 'Geblokkeerde AI-bots',
              options: Object.entries(AI_BOTS).map(([value, label]) => ({ value, label })),
              admin: {
                description:
                  'Standaard mag elke bot de site lezen. Zoekbots blokkeren = de site verdwijnt als bron uit ChatGPT, Perplexity, Claude of Copilot. Trainingsbots blokkeren is een keuze per klant.',
              },
            },
            {
              name: 'robotsExtra',
              type: 'code',
              label: 'Extra regels in robots.txt',
              admin: {
                language: 'plaintext',
                description: 'Wordt letterlijk toegevoegd, bv. "User-agent: *" + "Disallow: /bedankt". /admin is altijd geblokkeerd.',
              },
            },
          ],
        },
        {
          label: 'llms.txt',
          fields: [
            {
              name: 'llmsTxt',
              type: 'code',
              label: 'Extra tekst in /llms.txt',
              admin: {
                language: 'markdown',
                description:
                  'Markdown voor AI-assistenten: wat doet het bedrijf, voor wie, belangrijkste diensten. De naam en omschrijving (Bedrijfsgegevens) en de lijst met pagina\'s komen er vanzelf bij.',
              },
            },
          ],
        },
        {
          label: '404-pagina',
          fields: [
            {
              name: 'notFound',
              type: 'group',
              label: false,
              fields: [
                { name: 'title', type: 'text', label: 'Kop', required: true, defaultValue: 'Pagina niet gevonden' },
                {
                  name: 'text',
                  type: 'textarea',
                  label: 'Tekst',
                  defaultValue: 'Deze pagina bestaat niet (meer). Misschien vind je het via een van deze links.',
                },
                {
                  name: 'links',
                  type: 'array',
                  label: 'Populaire links',
                  defaultValue: [{ label: 'Naar de homepage', url: '/' }],
                  fields: [
                    { name: 'label', type: 'text', required: true },
                    {
                      name: 'url',
                      type: 'text',
                      required: true,
                      validate: matches(/^(\/|https:\/\/)/, 'Begin met / (eigen site) of https://.'),
                      admin: { placeholder: '/contact' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
