import type { Metadata } from 'next'
import type { Field, Tab } from 'payload'
import { json } from 'payload/shared'

import type { Media } from '@/payload-types'

// Het echte domein van de site, bv. https://www.klant.nl. Zet SITE_URL alléén op de
// production-omgeving, bij livegang. Zonder SITE_URL (of op een ander domein, zoals
// *.up.railway.app) krijgt elke pagina `X-Robots-Tag: noindex` (next.config.ts) en
// is de sitemap leeg. Zie docs/SEO.md.
export const SITE_URL = process.env.SITE_URL?.replace(/\/$/, '')

// Basis voor absolute URL's (canonical, og:image) → metadataBase in de layout.
export const siteUrl = new URL(
  SITE_URL ||
    (process.env.RAILWAY_PUBLIC_DOMAIN
      ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
      : 'http://localhost:3000'),
)

// Admin-componenten (tekenteller, Google-voorbeeld, zoekwoord-check): src/components/admin/seo.
const ui = (name: string) => `@/components/admin/seo#${name}`

// De SEO-velden (eisen 4.1–4.13, 9.5). Leeg = de standaardtekst uit de code (seoMetadata).
// Teksten zijn per taal (localized); op een site zonder localization in payload.config.ts
// verandert dat niets.
const fields: Field[] = [
  { name: 'googlePreview', type: 'ui', admin: { components: { Field: ui('GooglePreview') } } },
  {
    name: 'title',
    type: 'text',
    localized: true,
    label: 'Meta title',
    admin: {
      description:
        'Titel in Google. 50–60 tekens, belangrijkste zoekwoord vooraan; de merknaam plakt de site er zelf achter.',
      components: { afterInput: [{ path: ui('CharCount'), clientProps: { max: 60 } }] },
    },
  },
  {
    name: 'description',
    type: 'textarea',
    localized: true,
    label: 'Meta description',
    admin: {
      description: 'Tekst onder de titel in Google. 120–155 tekens, met een duidelijke reden om te klikken.',
      components: { afterInput: [{ path: ui('CharCount'), clientProps: { min: 120, max: 155 } }] },
    },
  },
  {
    name: 'focusKeyword',
    type: 'text',
    localized: true,
    label: 'Focus-zoekwoord',
    admin: {
      description: 'Het zoekwoord waarop deze pagina moet scoren. Zet het in de title, de H1 en de URL.',
      components: { afterInput: [ui('FocusKeywordCheck')] },
    },
  },
  {
    name: 'canonical',
    type: 'text',
    label: 'Canonical URL',
    admin: {
      description:
        'Alleen invullen als een andere pagina het origineel is (bv. /diensten/seo of https://…). Leeg = deze pagina zelf.',
    },
    validate: (v: string | null | undefined) =>
      !v || /^(\/|https?:\/\/)/.test(v) || 'Begin met / (pad op deze site) of met https://.',
  },
  {
    type: 'row',
    fields: [
      {
        name: 'noindex',
        type: 'checkbox',
        label: 'Niet in Google (noindex)',
        admin: { description: 'De pagina verdwijnt ook uit de sitemap.' },
      },
      {
        name: 'nofollow',
        type: 'checkbox',
        label: 'Links niet volgen (nofollow)',
      },
      {
        name: 'excludeFromSitemap',
        type: 'checkbox',
        label: 'Niet in de sitemap',
      },
    ],
  },
  {
    name: 'ogTitle',
    type: 'text',
    localized: true,
    label: 'Titel bij delen',
    admin: { description: 'Op LinkedIn, Facebook, WhatsApp. Leeg = de meta title.' },
  },
  {
    name: 'ogDescription',
    type: 'textarea',
    localized: true,
    label: 'Omschrijving bij delen',
    admin: { description: 'Leeg = de meta description.' },
  },
  {
    name: 'image',
    type: 'upload',
    relationTo: 'media',
    label: 'Afbeelding bij delen',
    admin: { description: '1200 × 630 pixels. Leeg = de standaardafbeelding van de site.' },
  },
  {
    name: 'jsonLd',
    type: 'json',
    label: 'Extra structured data (JSON-LD)',
    admin: {
      description:
        'Eén object of een lijst objecten met "@context": "https://schema.org". Test het resultaat in de Rich Results Test.',
    },
    // Payload typt json-waarden als string; in werkelijkheid is het geparste JSON.
    validate: ((v, args) =>
      v == null || typeof v === 'object'
        ? json(v, args)
        : 'Vul een JSON-object of een lijst objecten in.') satisfies typeof json,
  },
  {
    name: 'pageCode',
    type: 'code',
    label: 'Extra code op deze pagina',
    admin: {
      language: 'html',
      description:
        'Alleen voor deze pagina, bv. een conversiecode op de bedankpagina. Komt alleen op het live domein. Kan het via Google Tag Manager, doe het dan daar.',
    },
  },
]

// Elke content-groep (global) krijgt `seoFields` vanzelf (payload.config.ts). Lees ze in de
// route uit met seoMetadata(c.seo, …) en <SeoExtras seo={c.seo} />.
export const seoFields: Field = {
  name: 'seo',
  type: 'group',
  label: 'SEO',
  admin: { description: 'Leeg laten = de standaardtekst uit de code.' },
  fields,
}

// Zelfde velden en data-vorm (`seo`) als tabblad, voor collections met tabs:
//   { type: 'tabs', tabs: [{ label: 'Inhoud', fields: [...] }, seoTab] }
export const seoTab: Tab = { name: 'seo', label: 'SEO', fields }

export type Seo = {
  title?: string | null
  description?: string | null
  canonical?: string | null
  noindex?: boolean | null
  nofollow?: boolean | null
  excludeFromSitemap?: boolean | null
  ogTitle?: string | null
  ogDescription?: string | null
  image?: number | Media | null
  jsonLd?: unknown
  pageCode?: string | null
} | null

// Metadata voor één pagina: admin-waarden (seo) winnen van de defaults uit de code.
//   export async function generateMetadata() {
//     const c = await getContent('contact')
//     return seoMetadata(c.seo, { title: 'Contact', description: '…', path: '/contact' })
//   }
// Geen seo-velden op de pagina? Geef null mee. Elke route geeft unieke defaults mee, dan
// is een title/description nooit leeg of dubbel (eis 4.3).
export function seoMetadata(
  seo: Seo | undefined,
  d: { title: string; description: string; path: string },
): Metadata {
  const title = seo?.title || d.title
  const description = seo?.description || d.description
  // Uitsnede 1200×630 op het focuspunt (media-maat `og`); oudere uploads hebben die nog niet.
  const image = seo?.image && typeof seo.image === 'object' ? seo.image.sizes?.og?.url || seo.image.url : null
  return {
    title,
    description,
    alternates: { canonical: seo?.canonical || d.path },
    ...((seo?.noindex || seo?.nofollow) && {
      robots: { index: !seo.noindex, follow: !seo.nofollow },
    }),
    // Alleen een eigen openGraph als er iets voor delen is ingevuld: Next vervangt de
    // openGraph van de layout (siteName, locale, standaardafbeelding) per pagina in zijn
    // geheel. Zonder vallen social media terug op <title> en de description.
    ...((seo?.ogTitle || seo?.ogDescription || image) && {
      openGraph: {
        title: seo?.ogTitle || title,
        description: seo?.ogDescription || description,
        ...(image && { images: [image] }),
      },
    }),
  }
}
