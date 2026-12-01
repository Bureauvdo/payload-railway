import { readdirSync } from 'node:fs'
import path from 'node:path'

import type { MetadataRoute } from 'next'
import { getPayload, type GlobalSlug } from 'payload'

import config from '@/payload.config'
import { SITE_URL, type Seo } from '@/content/seo'

// Leest de database (noindex/uitsluiten), dus per request renderen i.p.v. bij de build.
export const dynamic = 'force-dynamic'

// /sitemap.xml — alle vaste routes onder (frontend). Dynamische routes ([slug]) en
// privé-mappen (_components) tellen niet mee; voeg die per site toe aan `extra` hieronder.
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
  return [...new Set([...routes, ...extra])]
    .filter((r) => !hidden.has(r))
    .sort()
    .map((r) => ({ url: SITE_URL + r }))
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
