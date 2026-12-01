import { readdirSync } from 'node:fs'
import path from 'node:path'

import type { MetadataRoute } from 'next'
import { getPayload, type GlobalSlug } from 'payload'

import config from '@/payload.config'
import { SITE_URL, type Seo } from '@/content/seo'
import { online } from '@/content/seo-pages'

// Leest de database (noindex/uitsluiten), dus per request renderen i.p.v. bij de build.
export const dynamic = 'force-dynamic'

// /sitemap.xml — alle vaste routes onder (frontend) plus de gepubliceerde SEO-pagina's.
// Andere dynamische routes ([slug]) en privé-mappen (_components) tellen niet mee; voeg die
// per site toe aan `extra` hieronder.
// Zonder SITE_URL: lege sitemap.
const extra: string[] = []

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!SITE_URL) return []
  const dir = path.join(process.cwd(), 'src/app/(frontend)')
  const routes = (readdirSync(dir, { recursive: true }) as string[])
    .map((f) => f.split(path.sep))
    .filter((s) => s.at(-1) === 'page.tsx' && !s.some((p) => /^[_[@]/.test(p)))
    .map((s) => '/' + s.slice(0, -1).filter((p) => !p.startsWith('(')).join('/'))
  const hidden = await hiddenPaths()
  const fixed = [...new Set([...routes, ...extra])]
  // Een vaste route gaat voor op een SEO-pagina met dezelfde URL.
  const pages = (await seoPages()).filter((p) => !fixed.includes(p.path))
  return [
    ...fixed.filter((r) => !hidden.has(r)).map((r) => ({ url: SITE_URL + r })),
    ...pages.map((p) => ({ url: SITE_URL + p.path, lastModified: p.updatedAt })),
  ].sort((a, b) => a.url.localeCompare(b.url))
}

// Gepubliceerde, online SEO-pagina's zonder noindex/"niet in de sitemap" (eisen 1.13, 4.6, 4.8).
// Geen database (of de tabel bestaat nog niet)? Dan zonder SEO-pagina's, niet crashen.
async function seoPages() {
  try {
    const payload = await getPayload({ config: await config })
    const { docs } = await payload.find({
      collection: 'seo-pages',
      where: { and: [{ _status: { equals: 'published' } }, online()] },
      depth: 0,
      pagination: false,
      select: { path: true, updatedAt: true, seo: { noindex: true, excludeFromSitemap: true } },
    })
    return docs.flatMap((d) =>
      d.path && !d.seo?.noindex && !d.seo?.excludeFromSitemap ? [{ path: d.path, updatedAt: d.updatedAt }] : [],
    )
  } catch (err) {
    console.error('sitemap: SEO-pagina\'s ophalen mislukt', err)
    return []
  }
}

// Paden van content-globals met `custom: { path }` die in de admin op noindex of
// "niet in de sitemap" staan (eisen 4.6, 4.8).
async function hiddenPaths() {
  const payload = await getPayload({ config: await config })
  const globals = payload.config.globals.filter((g) => typeof g.custom?.path === 'string')
  const docs = await Promise.all(
    globals.map((g) => payload.findGlobal({ slug: g.slug as GlobalSlug, depth: 0 })),
  )
  return new Set(
    globals
      .filter((_, i) => {
        const seo = (docs[i] as { seo?: Seo }).seo
        return seo?.noindex || seo?.excludeFromSitemap
      })
      .map((g) => g.custom!.path as string),
  )
}
