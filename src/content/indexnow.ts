import { createHash } from 'node:crypto'
import type { CollectionAfterChangeHook, GlobalAfterChangeHook } from 'payload'

import { SITE_URL, siteUrl } from './seo'

// IndexNow (SEO-eis, optioneel): bij publiceren de URL melden aan Bing (en via Bing aan Copilot).
// Geen instelling nodig: de sleutel volgt uit PAYLOAD_SECRET en staat op /next/indexnow.
// Alleen op production (SITE_URL gezet), nooit vanaf test of lokaal.
export const indexNowKey = () =>
  createHash('sha256').update(`indexnow:${process.env.PAYLOAD_SECRET}`).digest('hex').slice(0, 32)

export function pingIndexNow(path?: unknown) {
  if (!SITE_URL || typeof path !== 'string' || !path.startsWith('/')) return
  const u = new URL('https://api.indexnow.org/indexnow')
  u.searchParams.set('url', new URL(path, siteUrl).href)
  u.searchParams.set('key', indexNowKey())
  u.searchParams.set('keyLocation', new URL('/next/indexnow', siteUrl).href)
  // Melden is een extraatje: fouten of een trage API mogen het opslaan niet raken.
  void fetch(u, { signal: AbortSignal.timeout(5000) }).catch(() => {})
}

const published = (doc: { _status?: unknown; seo?: { noindex?: unknown } | null }) =>
  doc?._status === 'published' && !doc.seo?.noindex

// Content-pagina (global): het pad staat in admin.custom.path (payload.config.ts, withDrafts).
export const indexNowGlobal: GlobalAfterChangeHook = ({ doc, global }) => {
  if (published(doc)) pingIndexNow(global.admin?.custom?.path)
}

// Collection met een `path`-veld (SEO-pagina's, projecten).
export const indexNowCollection: CollectionAfterChangeHook = ({ doc }) => {
  if (published(doc)) pingIndexNow(doc.path)
}
