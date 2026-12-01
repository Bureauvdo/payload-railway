import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import type { Access, CollectionConfig, CollectionSlug, Field } from 'payload'

import { normalizePath, upsertRedirect, validateFrom, validateTarget } from '../content/redirects'

// Redirects en 404-meldingen (SEO-eisen 6.1–6.8): de marketeer beheert ze zelf in de admin.
// De afhandeling zit in src/proxy.ts. Zie docs/SEO.md.

// Collections waarvan je een document als doel kunt kiezen (veld `path` = de URL).
// Leeg = alleen een eigen URL. Na de merge: ['seo-pages'] (+ migratie).
export const REDIRECT_TARGETS: CollectionSlug[] = []

const loggedIn: Access = ({ req }) => Boolean(req.user)
const group = 'SEO & marketing'

const typeOptions = [
  { label: '301 – permanent verhuisd', value: '301' },
  { label: '302 – tijdelijk', value: '302' },
  { label: '410 – bewust verwijderd', value: '410' },
]

export const redirects = redirectsPlugin({
  collections: REDIRECT_TARGETS,
  redirectTypes: ['301', '302'],
  redirectTypeFieldOverride: { label: 'Soort', options: typeOptions, defaultValue: '301' },
  overrides: {
    labels: { singular: 'Redirect', plural: 'Redirects' },
    access: { read: loggedIn },
    admin: {
      group,
      useAsTitle: 'from',
      defaultColumns: ['from', 'type', 'to.url', 'updatedAt'],
      description:
        'Oude URL → nieuwe URL, binnen een minuut live. Map in één keer: /oud/* → /nieuw/* (de rest van het pad gaat mee). ' +
        'Importeren uit Excel: sla op als CSV met de kolommen from, to_url en type (301, 302 of 410), ' +
        'bv. "/oude-pagina,/nieuwe-pagina,301", en kies Import in het menu rechtsboven.',
    },
    fields: ({ defaultFields }) => {
      const [from, to, type] = defaultFields as [
        Field & { name: 'from' },
        Field & { type: 'group' },
        Field,
      ]
      return [
        {
          ...from,
          label: 'Van (oude URL)',
          admin: {
            description: 'Pad zonder domein, bv. /oude-pagina of /oud/* voor een hele map.',
          },
          hooks: {
            beforeValidate: [
              ({ value }) => (typeof value === 'string' ? normalizePath(value) : value),
            ],
          },
          validate: validateFrom,
        } as Field,
        type,
        {
          ...to,
          // String(): een CSV-import levert 410 als getal.
          admin: { condition: (data) => String(data?.type) !== '410' },
          fields: to.fields.flatMap((f): Field[] => {
            if (!('name' in f)) return [f]
            // Zonder doel-collections geen keuze en geen documentveld: alleen een eigen URL.
            if (f.name === 'type')
              return [
                {
                  ...f,
                  label: 'Doel',
                  defaultValue: 'custom',
                  admin: { ...f.admin, hidden: !REDIRECT_TARGETS.length },
                } as Field,
              ]
            if (f.name === 'reference')
              return REDIRECT_TARGETS.length ? [{ ...f, label: 'Pagina' } as Field] : []
            if (f.name === 'url')
              return [
                {
                  ...f,
                  label: 'Naar (nieuwe URL)',
                  required: false, // verplicht via validate; bij 410 is er geen doel
                  admin: {
                    ...f.admin,
                    description: '/nieuwe-pagina, /nieuw/* of https://andere-site.nl/…',
                  },
                  hooks: {
                    beforeValidate: [
                      ({ value }) => (typeof value === 'string' ? value.trim() : value),
                    ],
                  },
                  validate: (
                    value: string | null | undefined,
                    { data }: { data: { from?: string } },
                  ) =>
                    validateTarget(value) === true &&
                    value?.startsWith('/') &&
                    normalizePath(value) === data?.from
                      ? 'Een redirect naar zichzelf kan niet.'
                      : validateTarget(value),
                } as Field,
              ]
            return [f]
          }),
        } as Field,
      ]
    },
  },
})

// 404-overzicht (eis 6.7): logNotFound() (src/content/not-found-log.ts) vult het. "Doorsturen
// naar" invullen en opslaan maakt de 301 in Redirects en ruimt de melding op.
export const NotFoundUrls: CollectionConfig = {
  slug: 'not-found-urls',
  labels: { singular: '404-melding', plural: '404-meldingen' },
  access: { read: loggedIn, update: loggedIn, delete: loggedIn, create: () => false },
  defaultSort: '-hits',
  admin: {
    group,
    useAsTitle: 'path',
    defaultColumns: ['path', 'hits', 'lastSeen'],
    description:
      'URL\'s waarop bezoekers een 404 kregen, vaakst bekeken bovenaan. Open er een, vul "Doorsturen naar" in en sla op: ' +
      'de 301 staat dan in Redirects en de melding verdwijnt.',
  },
  fields: [
    {
      name: 'path',
      type: 'text',
      label: 'URL',
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true },
    },
    {
      name: 'hits',
      type: 'number',
      label: 'Aantal keer',
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      name: 'lastSeen',
      type: 'date',
      label: 'Laatst gezien',
      admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'redirectTo',
      type: 'text',
      label: 'Doorsturen naar',
      admin: { description: '/nieuwe-pagina of https://… — na opslaan staat de 301 in Redirects.' },
      validate: (value: string | null | undefined) => (value ? validateTarget(value) : true),
    },
  ],
  hooks: {
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'update' || !doc.redirectTo) return doc
        await upsertRedirect(req, doc.path, doc.redirectTo.trim())
        await req.payload.delete({ collection: 'not-found-urls', id: doc.id, req })
        return doc
      },
    ],
  },
}
