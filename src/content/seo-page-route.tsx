import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import config from '@/payload.config'
import type { SeoPage } from '@/payload-types'

import { Breadcrumbs, type Crumb } from './Breadcrumbs'
import { seoMetadata } from './seo'
import { clip, firstParagraph, online, safeCss, sanitizeCustomHtml } from './seo-pages'
import { SeoExtras } from './SeoExtras'

// SEO-pagina's ophalen en tonen. CORE: de route `(frontend)/[...slug]/page.tsx` gebruikt dit, en
// een site met een eigen catch-all (bv. `[...pad]`) roept het daar aan nadat de eigen lookup
// niets vond. De opmaak (de standaard template) komt van de site.

export type SeoPageTemplateProps = { page: SeoPage; crumbs: Crumb[] }

// Gepubliceerd en online; in draft mode (voorbeeldlink/live preview) de laatst opgeslagen versie.
export const getSeoPage = cache(async (path: string): Promise<SeoPage | null> => {
  const payload = await getPayload({ config: await config, cron: true })
  const { isEnabled: draft } = await draftMode()
  const { docs } = await payload.find({
    collection: 'seo-pages',
    where: { and: [{ path: { equals: path } }, online(), ...(draft ? [] : [{ _status: { equals: 'published' } }])] },
    draft,
    depth: 2,
    limit: 1,
    pagination: false,
  })
  return docs[0] ?? null
})

const crumbsOf = (page: SeoPage): Crumb[] =>
  (page.breadcrumbs ?? []).flatMap((b) => (b.url && b.label ? [{ label: b.label, url: b.url }] : []))

export async function seoPageMetadata(path: string): Promise<Metadata | null> {
  const page = await getSeoPage(path)
  if (!page) return null
  const text = page.shortAnswer || (page.layout !== 'custom' && firstParagraph(page.body)) || page.title
  return seoMetadata(page.seo, { title: page.title, description: clip(text), path: page.path || path })
}

export function SeoPageView({
  page,
  Template,
}: {
  page: SeoPage
  Template: (props: SeoPageTemplateProps) => React.ReactNode | Promise<React.ReactNode>
}) {
  if (page.layout !== 'custom') return <Template page={page} crumbs={crumbsOf(page)} />

  // Eigen HTML & CSS: gesaneerd (geen scripts), CSS hoort onder .seo-custom.
  return (
    <>
      <Breadcrumbs items={crumbsOf(page)} />
      {page.customCss && <style dangerouslySetInnerHTML={{ __html: safeCss(page.customCss) }} />}
      <div className="seo-custom" dangerouslySetInnerHTML={{ __html: sanitizeCustomHtml(page.customHtml) }} />
      <SeoExtras seo={page.seo} />
    </>
  )
}
