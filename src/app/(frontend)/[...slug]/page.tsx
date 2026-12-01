import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { logNotFound } from '@/content/not-found-log'
import { getSeoPage, SeoPageView, seoPageMetadata } from '@/content/seo-page-route'
import { SeoPageTemplate } from './SeoPageTemplate'

// SEO-pagina's (collection seo-pages) op hun eigen URL. De logica staat in
// src/content/seo-page-route.tsx (core), de opmaak in SeoPageTemplate.tsx (per site). Vaste
// routes onder (frontend) gaan altijd voor; alles wat geen route en geen SEO-pagina is, geeft
// hier de 404-pagina (en komt in het 404-overzicht).

type Props = { params: Promise<{ slug: string[] }> }

const pathOf = async (params: Props['params']) => '/' + (await params).slug.join('/')

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return (await seoPageMetadata(await pathOf(params))) ?? {}
}

export default async function SeoPageRoute({ params }: Props) {
  const path = await pathOf(params)
  const page = await getSeoPage(path)
  if (!page) {
    await logNotFound(path)
    notFound()
  }
  return <SeoPageView page={page} Template={SeoPageTemplate} />
}
