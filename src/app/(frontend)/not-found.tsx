import Link from 'next/link'
import React from 'react'

import { getContent } from '@/content'

// 404-pagina (SEO-eis 6.4): kop, tekst en populaire links uit admin → Instellingen →
// 404-pagina. Next geeft een echte 404-status en zet er noindex op. Toont bij notFound()
// in een (frontend)-route. Geen zoekveld: de site heeft geen zoekfunctie.
// Eigen title: kapotte URL's zijn zo in Analytics te herkennen. De layout zet de merknaam erachter.
export const metadata = { title: 'Pagina niet gevonden' }

export default async function NotFound() {
  const { notFound: nf } = await getContent('settings')

  return (
    <section className="not-found">
      <h1>{nf?.title}</h1>
      {nf?.text && <p>{nf.text}</p>}
      {!!nf?.links?.length && (
        <ul>
          {nf.links.map((l) => (
            <li key={l.id}>
              <Link href={l.url} data-track="404-link">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
