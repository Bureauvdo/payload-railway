import Link from 'next/link'
import React from 'react'

import { siteUrl } from './seo'
import { jsonLdHtml } from './SeoExtras'

export type Crumb = { label: string; url: string }

// Zichtbaar kruimelpad + BreadcrumbList-JSON-LD, voor elke pagina behalve home. CORE.
// Home komt er zelf voor; het laatste item is de huidige pagina.
//   <Breadcrumbs items={[{ label: 'Diensten', url: '/diensten' }, { label: 'SEO', url: '/diensten/seo' }]} />
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const all = [{ label: 'Home', url: '/' }, ...items]
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      item: new URL(c.url, siteUrl).href,
    })),
  }
  return (
    <nav aria-label="Kruimelpad" className="breadcrumbs">
      <ol>
        {all.map((c, i) => (
          <li key={c.url}>
            {i < all.length - 1 ? <Link href={c.url}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(ld) }} />
    </nav>
  )
}
