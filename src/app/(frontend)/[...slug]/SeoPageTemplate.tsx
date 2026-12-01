// SITE-SPECIFIEK: de standaard template van de SEO-pagina's. Dit is het bestand dat je per site
// in de eigen huisstijl inricht (classes, volgorde, extra vaste blokken zoals een CTA). De
// route-logica (ophalen, 404, metadata, eigen HTML) staat in page.tsx ernaast en is core.
// Houd de SEO-eisen intact: één H1, kruimelpad, kort antwoord bovenaan, "laatst bijgewerkt",
// FAQ in de DOM + FAQPage-JSON-LD en <SeoExtras />. Zie docs/SEO-PAGES.md.
import React from 'react'

import { Img, Rich, Toc } from '@/content'
import { Breadcrumbs, type Crumb } from '@/content/Breadcrumbs'
import { jsonLdHtml, SeoExtras } from '@/content/SeoExtras'
import { getToc, headings } from '@/content/toc'
import type { SeoPage } from '@/payload-types'

export function SeoPageTemplate({ page, crumbs }: { page: SeoPage; crumbs: Crumb[] }) {
  // Zet de SEO-specialist zelf een H1 in de tekst, dan geen tweede.
  const bodyHasH1 = headings(page.body).some((h) => h.tag === 'h1')
  const images = (page.gallery ?? []).filter((m) => typeof m === 'object')
  const faq = page.faq ?? []
  const updated = new Date(page.updatedAt).toLocaleDateString('nl-NL', {
    dateStyle: 'long',
    timeZone: 'Europe/Amsterdam',
  })

  return (
    <article className="seo-page prose">
      <Breadcrumbs items={crumbs} />
      {!bodyHasH1 && <h1>{page.h1 || page.title}</h1>}
      {page.shortAnswer && <p className="short-answer">{page.shortAnswer}</p>}
      <p className="updated">
        Laatst bijgewerkt: <time dateTime={page.updatedAt}>{updated}</time>
      </p>
      {getToc(page.body).length >= 3 && <Toc field={page.body} />}
      <Rich field={page.body} />

      {images.length > 0 && (
        <div className="gallery">
          {images.map((m) => (
            <Img key={m.id} field={m} caption sizes="(max-width: 768px) 100vw, 50vw" />
          ))}
        </div>
      )}

      {faq.length > 0 && (
        <section className="faq">
          <h2>Veelgestelde vragen</h2>
          {faq.map((q) => (
            <details key={q.id}>
              <summary>{q.question}</summary>
              <p>{q.answer}</p>
            </details>
          ))}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLdHtml({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faq.map((q) => ({
                  '@type': 'Question',
                  name: q.question,
                  acceptedAnswer: { '@type': 'Answer', text: q.answer },
                })),
              }),
            }}
          />
        </section>
      )}
      <SeoExtras seo={page.seo} />
    </article>
  )
}
