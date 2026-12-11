import { createBreadcrumbsField, createParentField } from '@payloadcms/plugin-nested-docs'
import type { CollectionConfig, Condition, FieldHook, PayloadRequest } from 'payload'

import { seoPageEditor } from '../content/editor'
import { indexNowCollection } from '../content/indexnow'
import { previewLinkField } from '../content/preview'
import { seoTab } from '../content/seo'
import { countH1, online } from '../content/seo-pages'
import { slugify } from '../content/toc'
import { redirectOnPathChange } from '../content/redirects'
import { stampUpdatedBy, updatedByField } from '../content/versions'

// SEO-pagina's: de marketeer maakt zelf pagina's aan (concept, voorbeeldlink, inplannen,
// dupliceren), op een vaste template of met eigen HTML & CSS. CORE. De route staat in
// src/app/(frontend)/[...slug]/page.tsx, de opmaak per site in SeoPageTemplate.tsx ernaast.
// Zie docs/SEO-PAGES.md.

const isCustom: Condition = (_, sibling) => sibling?.layout === 'custom'
const isTemplate: Condition = (_, sibling) => sibling?.layout !== 'custom'

// Stond deze pagina ooit live? De hoofdrij bevat de gepubliceerde versie; concepten staan
// alleen in de versietabel.
const wasPublished = async (req: PayloadRequest, id?: number | string) =>
  Boolean(id) &&
  (
    await req.payload.findByID({
      collection: 'seo-pages',
      id: id!,
      depth: 0,
      select: { _status: true },
      disableErrors: true,
      req,
    })
  )?._status === 'published'

// Slug: leeg = uit de titel. Hij volgt de titel zolang niemand hem zelf aanpaste en de pagina
// nooit live stond (autosave slaat al op tijdens het typen). Daarna ligt de URL vast.
const slugHook: FieldHook = async ({ value, data, originalDoc, req }) => {
  const current = typeof value === 'string' ? value : originalDoc?.slug
  const follows =
    !current || (current === slugify(String(originalDoc?.title ?? '')) && !(await wasPublished(req, originalDoc?.id)))
  return (follows ? slugify(String(data?.title ?? originalDoc?.title ?? '')) : slugify(current)) || null
}

export const SeoPages: CollectionConfig = {
  slug: 'seo-pages',
  labels: { singular: 'SEO-pagina', plural: "SEO-pagina's" },
  typescript: { interface: 'SeoPage' },
  admin: {
    group: 'SEO & marketing',
    useAsTitle: 'title',
    // Overzicht met title, description en noindex (eis 4.12).
    defaultColumns: ['title', 'path', '_status', 'seo.title', 'seo.description', 'seo.noindex', 'updatedAt'],
    listSearchableFields: ['title', 'path'],
  },
  // Publiek: alleen gepubliceerd en niet offline. Ingelogd (admin, MCP-key): alles.
  access: {
    read: ({ req }) => (req.user ? true : { and: [{ _status: { equals: 'published' } }, online()] }),
  },
  versions: { maxPerDoc: 50, drafts: { autosave: true, schedulePublish: true } },
  hooks: {
    // Na de breadcrumbs van de nested-docs-plugin (die zet zijn hook vooraan): het pad = de URL
    // van de laatste breadcrumb.
    beforeChange: [
      ({ data }) => ({ ...data, path: data.breadcrumbs?.at(-1)?.url || null }),
      stampUpdatedBy,
    ],
    // Ander pad na publiceren → automatisch een 301 van oud naar nieuw (eis 4.4).
    // en de nieuwe URL melden aan Bing (IndexNow).
    afterChange: [redirectOnPathChange, indexNowCollection],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Inhoud',
          fields: [
            { name: 'title', type: 'text', label: 'Titel', required: true },
            {
              name: 'h1',
              type: 'text',
              label: 'H1',
              admin: {
                description: 'Leeg = de titel. Zet je zelf een H1 bovenaan de tekst, dan vervalt deze.',
              },
            },
            {
              name: 'layout',
              type: 'radio',
              label: 'Weergave',
              defaultValue: 'template',
              options: [
                { label: 'Standaard template', value: 'template' },
                { label: 'Eigen HTML & CSS', value: 'custom' },
              ],
              admin: { layout: 'horizontal' },
            },
            {
              name: 'shortAnswer',
              type: 'textarea',
              label: 'Kort antwoord',
              admin: {
                description:
                  'Bovenaan de pagina en de standaard meta description. 40–60 woorden: het antwoord op de zoekvraag in één alinea.',
                components: {
                  afterInput: [{ path: '@/components/admin/seo#WordCount', clientProps: { min: 40, max: 60 } }],
                },
              },
            },
            {
              name: 'body',
              type: 'richText',
              label: 'Tekst',
              editor: seoPageEditor,
              admin: { condition: isTemplate },
            },
            {
              name: 'faq',
              type: 'array',
              label: 'Veelgestelde vragen',
              labels: { singular: 'Vraag', plural: 'Vragen' },
              admin: { condition: isTemplate },
              fields: [
                { name: 'question', type: 'text', label: 'Vraag', required: true },
                { name: 'answer', type: 'textarea', label: 'Antwoord', required: true },
              ],
            },
            {
              name: 'customHtml',
              type: 'code',
              label: 'HTML',
              admin: {
                language: 'html',
                condition: isCustom,
                description:
                  'Komt tussen kruimelpad en footer. Precies één <h1>. Scripts, iframes, formulieren en on…-attributen worden weggefilterd; class, id, style en data-track blijven.',
              },
              // Validatie draait bij publiceren, niet bij concepten.
              validate: (value: string | null | undefined, { siblingData }: { siblingData: { layout?: string } }) =>
                siblingData?.layout !== 'custom' ||
                countH1(value) === 1 ||
                `De HTML moet precies één <h1> hebben (nu ${countH1(value)}).`,
            },
            {
              name: 'customCss',
              type: 'code',
              label: 'CSS',
              admin: {
                language: 'css',
                condition: isCustom,
                description:
                  'Begin elke selector met .seo-custom (bv. .seo-custom h1 { … }), anders raakt hij de hele site.',
              },
            },
          ],
        },
        {
          label: 'Afbeeldingen',
          fields: [
            {
              name: 'gallery',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
              label: 'Afbeeldingen',
              admin: {
                description:
                  'Optioneel: een galerij onder de tekst. Een afbeelding midden in de tekst voeg je in de editor toe.',
              },
            },
          ],
        },
        seoTab,
      ],
    },
    {
      name: 'slug',
      type: 'text',
      label: 'Slug',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Laatste deel van de URL. Leeg = uit de titel. Kleine letters en koppeltekens.',
      },
      // Dupliceren: andere slug, anders botst de URL met het origineel.
      hooks: { beforeValidate: [slugHook], beforeDuplicate: [({ value }) => (value ? `${value}-kopie` : value)] },
    },
    createParentField('seo-pages', {
      label: 'Bovenliggende pagina',
      admin: {
        position: 'sidebar',
        description: 'Bepaalt de URL: onder "Diensten" wordt het /diensten/<slug>.',
      },
    }),
    createBreadcrumbsField('seo-pages', { admin: { hidden: true } }),
    {
      name: 'path',
      type: 'text',
      label: 'URL',
      unique: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Volgt uit slug en bovenliggende pagina. Een vaste pagina van de site op dezelfde URL gaat voor.',
      },
    },
    {
      name: 'offlineAt',
      type: 'date',
      label: 'Automatisch offline op',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Daarna geeft de URL een 404 en verdwijnt de pagina uit de sitemap. Leeg = blijft online.',
      },
    },
    previewLinkField,
    updatedByField,
  ],
}
