import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import { Breadcrumbs, type Crumb } from '@/content/Breadcrumbs'
import { logNotFound } from '@/content/not-found-log'
import { seoMetadata } from '@/content/seo'
import { clip, firstParagraph, online, safeCss, sanitizeCustomHtml } from '@/content/seo-pages'
import { SeoExtras } from '@/content/SeoExtras'
import config from '@/payload.config'
import type { SeoPage } from '@/payload-types'
import { SeoPageTemplate } from './SeoPageTemplate'

// SEO-pagina's (collection seo-pages) op hun eigen URL. CORE: de opmaak staat in
// SeoPageTemplate.tsx. Vaste routes onder (frontend) gaan altijd voor; alles wat geen route
// en geen SEO-pagina is, geeft hier de 404-pagina (en komt in het 404-overzicht).

type Props = { params: Promise<{ slug: string[] }> }

const pathOf = async (params: Props['params']) => '/' + (await params).slug.join('/')

// Gepubliceerd en online; in draft mode (voorbeeldlink/live preview) de laatst opgeslagen versie.
const getPage = cache(async (path: string): Promise<SeoPage | null> => {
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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = await pathOf(params)
  const page = await getPage(path)
  if (!page) return {}
  const text = page.shortAnswer || (page.layout !== 'custom' && firstParagraph(page.body)) || page.title
  return seoMetadata(page.seo, { title: page.title, description: clip(text), path: page.path || path })
}

export default async function SeoPageRoute({ params }: Props) {
  const path = await pathOf(params)
  const page = await getPage(path)
  if (!page) {
    await logNotFound(path)
    notFound()
  }

  if (page.layout !== 'custom') return <SeoPageTemplate page={page} crumbs={crumbsOf(page)} />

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
