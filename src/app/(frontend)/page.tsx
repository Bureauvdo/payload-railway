import React from 'react'

import { getContent, Img, Rich } from '@/content'
import { seoMetadata } from '@/content/seo'

export async function generateMetadata() {
  return seoMetadata(null, {
    title: 'Welkom',
    description: 'Bewerk deze tekst in /admin. Zet seoFields in de content-groep om titel en omschrijving in de admin te beheren.',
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
    </>
  )
}
