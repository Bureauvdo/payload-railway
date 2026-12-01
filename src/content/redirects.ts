// Redirects uit de admin (SEO-eisen 6.1–6.8, 4.4). Alleen type-imports: dit bestand wordt ook in
// src/proxy.ts en in tests/redirects.test.mjs geladen, zonder Payload.
import type { CollectionAfterChangeHook, PayloadRequest } from 'payload'

export type RedirectRule = { from: string; to?: string | null; status: number }

// Eén schrijfwijze voor elk pad: begint met /, zonder domein, query, # en slash aan het eind.
// /oud/* (mapredirect) blijft staan.
export function normalizePath(input: string): string {
  let p = input.trim()
  if (/^https?:\/\//i.test(p)) {
    try {
      p = new URL(p).pathname
    } catch {}
  }
  p = p.split(/[?#]/)[0]
  try {
    p = decodeURI(p)
  } catch {}
  return ('/' + p.replace(/^\/+/, '')).replace(/\/+$/, '') || '/'
}

// Paden die de proxy nooit ziet (admin, API, Next-intern): een redirect daar doet niets.
const RESERVED = /^\/(admin|api|_next|next)(\/|$)/

export function validateFrom(value?: string | null): true | string {
  if (!value) return 'Vul de oude URL in.'
  if (value === '/*') return 'Een hele site doorsturen kan niet; kies een map, bv. /oud/*.'
  if (RESERVED.test(value)) return 'Deze URL is van het systeem en kan niet doorgestuurd worden.'
  return true
}

export function validateTarget(value?: string | null): true | string {
  if (!value?.trim()) return 'Vul de nieuwe URL in.'
  return /^(\/|https?:\/\/)/i.test(value.trim())
    ? true
    : 'Begin met / (eigen site) of https:// (andere site).'
}

// 404-ruis van bots en scanners: niet in het 404-overzicht. Bestanden met een extensie tellen
// niet mee, behalve oude pagina-URL's (.html, .php, .asp) — die wil je juist doorsturen.
export function isNoise(path: string): boolean {
  if (path.length > 300 || /^\/(wp-|xmlrpc|cgi-bin)|\/\./i.test(path)) return true
  return /\.[^/]*$/.test(path) && !/\.(html?|php|aspx?)$/i.test(path)
}

// Tabel → functie (pad, query) → { status, location } of null. Exacte match gaat voor een map;
// bij mappen wint de langste. Doel met /* neemt de rest van het pad mee; de query blijft staan.
export function compileRedirects(rules: RedirectRule[]) {
  const exact = new Map<string, RedirectRule>()
  const folders: [string, RedirectRule][] = []
  for (const r of rules) {
    if (r.status !== 410 && !r.to) continue
    if (r.from.endsWith('/*')) folders.push([r.from.slice(0, -2), r])
    else exact.set(r.from, r)
  }
  folders.sort((a, b) => b[0].length - a[0].length)

  return (pathname: string, search = ''): { status: number; location?: string } | null => {
    const path = normalizePath(pathname)
    let rule = exact.get(path)
    let rest = ''
    if (!rule) {
      const hit = folders.find(([prefix]) => path === prefix || path.startsWith(prefix + '/'))
      if (hit) [rule, rest] = [hit[1], path.slice(hit[0].length)]
    }
    if (!rule) return null
    if (rule.status === 410) return { status: 410 }
    let to = rule.to!.trim()
    if (to.endsWith('/*')) to = to.slice(0, -2) + rest || '/'
    if (to === path) return null // nooit naar zichzelf
    const query = search.replace(/^\?/, '')
    if (query) to += (to.includes('?') ? '&' : '?') + query
    return { status: rule.status, location: to }
  }
}

// 301 van `from` naar `url`; bestaat er al een redirect vanaf `from`, dan wordt die aangepast.
export async function upsertRedirect(req: PayloadRequest, from: string, url: string) {
  const data = { from, type: '301' as const, to: { type: 'custom' as const, url } }
  const { docs } = await req.payload.find({
    collection: 'redirects',
    where: { from: { equals: from } },
    limit: 1,
    depth: 0,
    req,
  })
  if (docs[0]) await req.payload.update({ collection: 'redirects', id: docs[0].id, data, req })
  else await req.payload.create({ collection: 'redirects', data, req })
}

// Eis 4.4: krijgt een gepubliceerd doc een ander `path` dan de vorige gepubliceerde versie, dan
// komt er een 301 oud → nieuw. Hang hem als afterChange-hook aan een collection met drafts en
// een veld `path`. previousDoc is bij drafts de laatste (concept)versie, daarom de versies.
export const redirectOnPathChange: CollectionAfterChangeHook = async ({ collection, doc, req }) => {
  if (doc._status !== 'published' || !doc.path) return doc
  const { docs } = await req.payload.findVersions({
    collection: collection.slug,
    where: { parent: { equals: doc.id }, 'version._status': { equals: 'published' } },
    sort: '-updatedAt',
    limit: 2, // [0] = deze publicatie, [1] = de vorige
    depth: 0,
    req,
  })
  const oldPath = (docs[1]?.version as { path?: string } | undefined)?.path
  if (!oldPath) return doc
  const from = normalizePath(oldPath)
  const to = normalizePath(doc.path)
  if (from === to) return doc

  // Een redirect vanaf het nieuwe pad zou de pagina verbergen.
  await req.payload.delete({ collection: 'redirects', where: { from: { equals: to } }, req })
  // Geen ketens: wat naar het oude pad wees, gaat nu direct naar het nieuwe.
  await req.payload.update({
    collection: 'redirects',
    where: { 'to.url': { equals: from } },
    data: { to: { type: 'custom', url: to } },
    req,
  })
  await upsertRedirect(req, from, to)
  return doc
}
