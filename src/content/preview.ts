import { createHmac, timingSafeEqual } from 'node:crypto'

import type { Endpoint, Field, PayloadRequest, RootLivePreviewConfig } from 'payload'

// Voorbeeld bekijken vóór publicatie (SEO-eisen 1.7 en 1.8).
//
//   /next/preview?path=/contact&exp=…&token=…  → zet Next draft mode aan en stuurt door naar
//   /contact. In draft mode leest getContent() de laatst opgeslagen versie (ook concepten).
//   /next/exit-preview                         → terug naar de gepubliceerde versie.
//
// Toegang: een ingelogde admin-gebruiker, óf een getekende link (HMAC met PAYLOAD_SECRET over
// pad + vervaldatum). Die link deel je met de klant; hij werkt zonder login tot hij verloopt.
//
// Welk pad hoort bij een global? `custom: { path: '/contact' }` op de global, anders /<slug>
// (globalPath). Bij een collection: het veld `path` van het document.

const DAYS = 7

// Alleen eigen paden (geen //evil.com of /\evil.com): voorkomt een open redirect.
export const isInternalPath = (p: unknown): p is string =>
  typeof p === 'string' && /^\/(?![/\\])/.test(p) && !/[\u0000-\u001f]/.test(p)

const sign = (path: string, exp: number) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET || '')
    .update(`${path}|${exp}`)
    .digest('base64url')

// Query voor de preview-route: ?path=…&exp=…&token=… (exp in seconden sinds epoch).
export function signPreview(path: string, days = DAYS, now = Date.now()) {
  const exp = Math.floor(now / 1000) + days * 86400
  return new URLSearchParams({ path, exp: String(exp), token: sign(path, exp) }).toString()
}

export function verifyPreview(path: string, exp: string | null, token: string | null, now = Date.now()) {
  const e = Number(exp)
  if (!token || !Number.isInteger(e) || e * 1000 < now || !process.env.PAYLOAD_SECRET) return false
  const a = Buffer.from(token)
  const b = Buffer.from(sign(path, e))
  return a.length === b.length && timingSafeEqual(a, b)
}

// Volledige voorbeeldlink op het domein van het request (achter de Railway-proxy via x-forwarded-*).
export function previewUrl(path: string, req?: Pick<PayloadRequest, 'headers'>) {
  const h = req?.headers
  const host = h?.get('x-forwarded-host') || h?.get('host')
  const proto = h?.get('x-forwarded-proto')?.split(',')[0] || (host?.startsWith('localhost') ? 'http' : 'https')
  return `${host ? `${proto}://${host}` : ''}/next/preview?${signPreview(path)}`
}

// URL van een content-global: custom.path, anders /<slug> (home → /). Zo wijst de preview
// van een pagina zonder custom.path niet stilletjes naar de homepage. payload.config.ts zet
// dit in admin.custom.path; de sitemap gebruikt alleen een expliciete custom.path.
export const globalPath = (g: { slug: string; custom?: Record<string, unknown> }) => {
  const p = g.custom?.path
  return isInternalPath(p) ? p : g.slug === 'home' ? '/' : `/${g.slug}`
}

type Entity = { custom?: Record<string, unknown>; admin?: { custom?: Record<string, unknown> } } | undefined
// Het frontend-pad van een global (admin.custom.path, zie globalPath) of collection-document (veld path).
export const pathOf = (entity: Entity, data?: Record<string, unknown> | null) => {
  const p = data?.path ?? entity?.admin?.custom?.path ?? entity?.custom?.path
  return isInternalPath(p) ? p : '/'
}

// Live preview in de admin (naast het formulier), met mobiel/tablet/desktop. De frontend
// ververst bij elke (auto)save via <RefreshOnSave /> (src/components/admin/preview).
export const livePreview = (globals: string[], collections: string[] = []): RootLivePreviewConfig => ({
  globals,
  collections,
  breakpoints: [
    { name: 'mobiel', label: 'Mobiel', width: 375, height: 667 },
    { name: 'tablet', label: 'Tablet', width: 768, height: 1024 },
    { name: 'desktop', label: 'Desktop', width: 1440, height: 900 },
  ],
  url: ({ collectionConfig, data, globalConfig, req }) =>
    previewUrl(pathOf(collectionConfig ?? globalConfig, collectionConfig ? data : null), req),
})

// GET /api/preview-link?global=<slug>  of  ?path=/x  → { url } (alleen ingelogde gebruikers).
export const previewLinkEndpoint: Endpoint = {
  path: '/preview-link',
  method: 'get',
  handler: async (req) => {
    if (req.user?.collection !== 'users') return Response.json({ error: 'Niet ingelogd' }, { status: 401 })
    const slug = req.searchParams.get('global')
    const path = slug
      ? pathOf(req.payload.config.globals.find((g) => g.slug === slug))
      : req.searchParams.get('path')
    if (!isInternalPath(path)) return Response.json({ error: 'Ongeldig pad' }, { status: 400 })
    return Response.json({ url: previewUrl(path, req) }, { headers: { 'Cache-Control': 'no-store' } })
  },
}

// Knop "Deelbare voorbeeldlink" in de sidebar. Zet hem in `fields` van een global of collection
// (bij een collection moet er een veld `path` zijn). Geen databasekolom.
export const previewLinkField: Field = {
  name: 'previewLink',
  type: 'ui',
  admin: {
    position: 'sidebar',
    components: { Field: '/components/admin/preview/ShareLink#ShareLink' },
  },
}
