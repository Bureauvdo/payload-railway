import { cache } from 'react'

import { organizationJsonLd } from '@/globals/Company'

import { getContent } from './index'
import { siteUrl } from './seo'

// Bedrijfsgegevens (global `company`, admin → SEO & marketing → Bedrijfsgegevens). Lees ze
// overal hieruit: footer, contactpagina, sticky mobiele balk (SEO-eis 7.2). Eén query per request.
//   const c = await getCompany()
//   <a href={`tel:${c.phone}`} data-track="footer-telefoon">{c.phone}</a>
export const getCompany = cache(() => getContent('company'))

// Organization/LocalBusiness-JSON-LD, via <SiteHead /> op elke pagina. Leeg zolang er
// geen bedrijfsnaam is ingevuld.
export async function OrganizationJsonLd() {
  const data = organizationJsonLd(await getCompany(), siteUrl.origin)
  if (!data) return null
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
