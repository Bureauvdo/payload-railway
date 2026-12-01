import { ImageResponse } from 'next/og'

import { getCompany } from '@/content/company'
import { siteUrl } from '@/content/seo'

// Standaard deelafbeelding (SEO-eis 12.10) voor elke pagina zonder eigen SEO-afbeelding:
// logo, naam en omschrijving uit Bedrijfsgegevens. Een eigen afbeelding (seoMetadata,
// veld seo.image) gaat voor. Per request: de gegevens staan in de database, niet in de build.
// ponytail: geen paginatitel; daarvoor een /og?title=…-route die seoMetadata als default gebruikt.
export const dynamic = 'force-dynamic'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'Logo en naam van de organisatie'

// Logo als data-URL; satori kan alleen PNG, JPEG en SVG aan. Lukt het niet: alleen tekst.
async function logoSrc(logo: Awaited<ReturnType<typeof getCompany>>['logo']) {
  if (!logo || typeof logo !== 'object' || !logo.url) return null
  if (!/^image\/(png|jpeg|svg\+xml)$/.test(logo.mimeType ?? '')) return null
  try {
    const res = await fetch(new URL(logo.url, siteUrl))
    if (!res.ok) return null
    return `data:${logo.mimeType};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

export default async function OpengraphImage() {
  const c = await getCompany()
  const logo = await logoSrc(c.logo)

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 40,
          padding: 80,
          background: '#fff',
          color: '#111',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo && <img src={logo} alt="" height={120} style={{ objectFit: 'contain', objectPosition: 'left' }} />}
        <div style={{ fontSize: 72, fontWeight: 700 }}>{c.name || siteUrl.host}</div>
        {c.description && <div style={{ fontSize: 36, color: '#555' }}>{c.description}</div>}
      </div>
    ),
    size,
  )
}
