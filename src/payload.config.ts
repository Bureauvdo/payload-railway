import { postgresAdapter } from '@payloadcms/db-postgres'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'path'
import {
  buildConfig,
  type Access,
  type CollectionConfig,
  type Field,
  type GlobalConfig,
} from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { NotFoundUrls, redirects } from './collections/Redirects'
import { SeoPages } from './collections/SeoPages'
import { emailAdapter } from './email'
import { contentGlobals } from './content/globals'
import { editor } from './content/editor'
import { coreGlobals } from './globals'
import { mcpCollections } from './content/mcp'
import { clearFieldsTool, guardMcpEndpoint, MCP_INSTRUCTIONS, mcpGuard, mcpResponse } from './content/mcp-guard'
import { globalPath, livePreview, previewLinkEndpoint, previewLinkField } from './content/preview'
import { SITE_URL, seoFields } from './content/seo'
import { indexNowGlobal } from './content/indexnow'
import { pagePath } from './content/seo-pages'
import {
  hideDraft,
  publishUnlessDraft,
  stampUpdatedBy,
  updatedByField,
} from './content/versions'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// MCP (/api/mcp): colleagues edit copy through Claude Code. Every valid API key
// may read and update all content globals, the redirects and 404-meldingen (core, below),
// plus the collections listed in src/content/mcp.ts (a site may override those) — nothing
// else, never delete. Keys are per person and revocable in the admin under MCP → API Keys. See docs/MCP.md.
// ponytail: all-or-nothing per key. Per-entity checkboxes would add DB columns
// that differ per site (= a migration per site); add them only when a key must
// be limited to some pages.
const allGlobals = [...contentGlobals, ...coreGlobals]
const globalSlugs = allGlobals.map((g) => g.slug)
const contentAccess = { find: true, update: true }
// Core-collections standaard open voor MCP; src/content/mcp.ts mag dat per site overschrijven.
const mcpAccess: typeof mcpCollections = {
  'seo-pages': { find: true, create: true, update: true },
  redirects: { find: true, create: true, update: true },
  'not-found-urls': { find: true, update: true },
  ...mcpCollections,
}
const collectionEntries = Object.entries(mcpAccess)
// Same key name the plugin uses internally (its toCamelCase).
const camel = (s: string) => s.replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''))
// Each user sees and manages only their own keys. Plugin 3.90 does this itself;
// 3.85 (still on some sites) has no access rules at all, so it comes from here.
// ponytail: drop once every site runs Payload >= 3.90.
const ownKeys: Access = ({ req }) => (req.user ? { user: { equals: req.user.id } } : false)
const ownKeysAccess = {
  create: ({ req }) => Boolean(req.user),
  read: ownKeys,
  update: ownKeys,
  delete: ownKeys,
  unlock: ownKeys,
} satisfies Record<string, Access>

// History: every content page, and every collection open to MCP, keeps its last
// 50 versions — admin → Versions → Restore undoes an edit (also one by Claude).
// A page/collection can set its own `versions` to override. Each one gets a
// `_<slug>_v` table, so adding a page still needs `npm run migrate:create` as usual.
const HISTORY = 50
// Redirects en 404-meldingen niet: de export van plugin-import-export filtert bij versies op
// _status (werkt alleen mét drafts), en elke 404-hit zou een versie worden. SEO-pagina's
// hebben eigen versions (drafts).
// Plus: een MCP-update wijzigt alleen de meegestuurde velden en maakt niets leeg (mcp-guard.ts).
const withHistory = (c: CollectionConfig): CollectionConfig => {
  const hooks = {
    ...c.hooks,
    beforeOperation: [mcpGuard, ...(c.hooks?.beforeOperation ?? [])],
  }
  return c.slug in mcpCollections
    ? { versions: { maxPerDoc: HISTORY }, ...c, hooks }
    : { ...c, hooks }
}

// CSV/Excel-import en -export in de admin (SEO-eisen 6.2, 4.12). Synchroon: de marketeer ziet
// meteen wat er misging. SEO-pagina's alleen export: het overzicht van title/description/noindex.
const sync = { disableJobsQueue: true }
const IMPORT_EXPORT: Parameters<typeof importExportPlugin>[0]['collections'] = [
  { slug: 'redirects', import: sync, export: sync },
  { slug: 'seo-pages', import: false, export: sync },
]

// Globals (SEO-eisen 1.4–1.10): concept opslaan (autosave), publiceren of inplannen, live
// preview, deelbare voorbeeldlink en "laatst aangepast door". De site toont de gepubliceerde
// versie; concepten alleen in draft mode (src/content/preview.ts), en via de API alleen voor
// wie is ingelogd (hideDraft). Zie docs/CONTENT.md.
//
// Content-globals (pagina's) krijgen daarnaast vanzelf de SEO-tab (seoFields, eis 4.1) en een
// URL (globalPath: custom.path, anders /<slug>): een site kan ze niet meer vergeten.
// Gedeelde inhoud zonder eigen pagina (bovenbalk, footer): `custom: { page: false }`. Die
// houdt de seo-kolommen (zelfde schema op elke global, dus één generieke migratie), maar de
// tab is verborgen en de preview toont de homepage.
// Ook genest: een eigen seo-groep in een collapsible, row of naamloze tab telt mee.
const hasSeo = (fields: Field[]): boolean =>
  fields.some(
    (f) =>
      ('name' in f && f.name === 'seo') ||
      ((f.type === 'collapsible' || f.type === 'row') && hasSeo(f.fields)) ||
      (f.type === 'tabs' &&
        f.tabs.some((t) => ('name' in t && t.name ? t.name === 'seo' : hasSeo(t.fields)))),
  )
const withDrafts = (g: GlobalConfig): GlobalConfig => {
  const page = contentGlobals.includes(g)
  const shared = g.custom?.page === false
  const seo = shared
    ? ({ ...seoFields, admin: { ...seoFields.admin, hidden: true } } as Field)
    : seoFields
  return {
    versions: { max: HISTORY, drafts: { autosave: true, schedulePublish: true } },
    ...g,
    // URL van de pagina ook naar admin.custom: custom zelf komt niet in de admin; de preview,
    // het Google-voorbeeld en de zoekwoord-check lezen hem daar.
    admin: {
      ...g.admin,
      custom: { path: page && !shared ? globalPath(g) : g.custom?.path, ...g.admin?.custom },
    },
    fields: [
      ...g.fields,
      ...(page && !hasSeo(g.fields) ? [seo] : []),
      previewLinkField,
      updatedByField,
    ],
    hooks: {
      ...g.hooks,
      beforeOperation: [mcpGuard, publishUnlessDraft, ...(g.hooks?.beforeOperation ?? [])],
      beforeRead: [hideDraft, ...(g.hooks?.beforeRead ?? [])],
      beforeChange: [...(g.hooks?.beforeChange ?? []), stampUpdatedBy],
      afterChange: [...(g.hooks?.afterChange ?? []), indexNowGlobal],
    },
  }
}

export default buildConfig({
  // Live domein vertrouwen (SITE_URL, alleen op production). Payload neemt de origin dan
  // over van het request: de resetlink in de wachtwoord-mail wordt absoluut en de WARN
  // "not in the CORS/CSRF allowlist" verdwijnt. Bewust GEEN serverURL: die maakt
  // media-URL's absoluut, en dan weigert next/image ze (localPatterns).
  // Gevolg: cookie-login op production alleen via dat domein.
  csrf: SITE_URL ? [SITE_URL] : [],
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    livePreview: livePreview(globalSlugs, ['seo-pages']),
  },
  collections: [Media, Users, SeoPages, NotFoundUrls].map(withHistory),
  globals: allGlobals.map(withDrafts),
  endpoints: [previewLinkEndpoint],
  // Jobs-runner voor ingeplande publicaties (schedulePublish zet ze in de queue 'default'):
  // elke minuut kijken, op de langlopende Railway-server. Zie getContent() voor de start.
  jobs: { autoRun: [{ cron: '* * * * *', queue: 'default' }] },
  editor,
  // SMTP of Microsoft 365, gekozen via env-vars; zonder → mails alleen in de console. Zie docs/EMAIL.md.
  email: emailAdapter(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    // Locally DATABASE_URI points at your own LOCAL Postgres (never a Railway
    // database). On Railway the Postgres service injects DATABASE_URL; we read
    // that too. See docs/DEVELOPING.md and docs/DEPLOY-RAILWAY.md.
    pool: {
      connectionString: process.env.DATABASE_URI || process.env.DATABASE_URL,
    },
    // push: false → dev never auto-syncs the schema (drizzle push). Every schema
    // change must go through a migration, exactly like prod. This kills the
    // silent-drift trap: with push on, dev added the column itself, so
    // `migrate:create` diffed against an already-current DB and wrote an EMPTY
    // migration → prod never got the column → 500s. See docs/DEVELOPING.md.
    push: false,
    // prodMigrations → run pending migrations automatically on boot (also in
    // dev now that push is off), so a deploy can't serve on an un-migrated DB.
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [
    // SEO-pagina's onder een bovenliggende pagina: de URL volgt de hiërarchie (/diensten/seo).
    nestedDocsPlugin({
      collections: ['seo-pages'],
      generateURL: (docs) => pagePath(docs.map((d) => d.slug)),
    }),
    // Redirects in de admin (SEO-eisen 6.1–6.8), afgehandeld in src/proxy.ts. Vóór importExport.
    redirects,
    importExportPlugin({ collections: IMPORT_EXPORT }),
    mcpPlugin({
      collections: Object.fromEntries(
        collectionEntries.map(([slug, ops]) => [
          slug,
          { enabled: ops, overrideResponse: mcpResponse },
        ]),
      ),
      globals: Object.fromEntries(
        allGlobals.map((g) => [
          g.slug,
          {
            enabled: contentAccess,
            description: typeof g.label === 'string' ? `Inhoud: ${g.label}.` : undefined,
            overrideResponse: mcpResponse,
          },
        ]),
      ),
      mcp: {
        serverOptions: { instructions: MCP_INSTRUCTIONS },
        tools: [
          clearFieldsTool(
            globalSlugs,
            collectionEntries.filter(([, ops]) => ops?.update).map(([slug]) => slug),
          ),
        ],
      },
      // Drop the per-entity checkboxes so the schema is identical on every site.
      overrideApiKeyCollection: (collection) => ({
        ...collection,
        access: collection.access ?? ownKeysAccess,
        fields: collection.fields.filter((field) => field.type !== 'collapsible'),
      }),
      overrideAuth: async (_req, getDefaultAccess) => ({
        ...(await getDefaultAccess()),
        ...Object.fromEntries(globalSlugs.map((slug) => [camel(slug), contentAccess])),
        ...Object.fromEntries(collectionEntries.map(([slug, ops]) => [camel(slug), ops])),
        'payload-mcp-tool': { clearFields: true },
      }),
    }),
    guardMcpEndpoint,
    // Media on an S3-compatible bucket (Railway Bucket / Cloudflare R2), so
    // uploads made in the admin persist and are shared across dev/prod — no
    // volume, no repo/volume conflict. Auto-disabled locally when S3_BUCKET is
    // unset → falls back to ./media on disk. forcePathStyle is required for
    // R2/MinIO-style endpoints. See docs/DEPLOY-RAILWAY.md.
    s3Storage({
      enabled: Boolean(process.env.S3_BUCKET),
      // Ook zonder S3 de kolommen die de plugin aan media toevoegt (_objectKey, prefix) in het
      // schema, anders mist een lokaal gegenereerde migratie ze en faalt productie op media.
      alwaysInsertFields: true,
      collections: { media: true },
      bucket: process.env.S3_BUCKET || '',
      config: {
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION || 'auto',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
