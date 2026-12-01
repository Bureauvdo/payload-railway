import React from 'react'

import { getContent, Img, Rich } from '@/content'
import { seoMetadata } from '@/content/seo'
import { SeoExtras } from '@/content/SeoExtras'

export async function generateMetadata() {
  const c = await getContent('home')
  return seoMetadata(c.seo, {
    title: 'Welkom',
    description: 'Bewerk deze tekst in /admin. Titel en omschrijving pas je aan onder SEO op de homepage, zonder developer.',
    path: '/',
  })
}

// Default page. You build the layout; Payload supplies the text/images.
// Fields live in src/content/home.ts and are edited at /admin.
export default async function HomePage() {
  const c = await getContent('home')

  return (
    <>
      <section className="hero">
        <h1>{c.heroTitle}</h1>
        {c.heroSubtitle && <p>{c.heroSubtitle}</p>}
        <Img field={c.heroImage} className="hero-img" />
      </section>

      <section className="prose">
        <Rich field={c.intro} />
      </section>
      <SeoExtras seo={c.seo} />
    </>
  )
}
