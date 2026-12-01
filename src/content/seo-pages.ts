import type { Where } from 'payload'
import sanitizeHtml from 'sanitize-html'

// Pure hulpfuncties voor de SEO-pagina's (src/collections/SeoPages.ts). CORE. Geen lokale
// imports, zodat tests/seo-pages.test.mjs dit bestand direct kan laden.

// URL uit de slugs van de ouders + de pagina zelf: ['diensten', 'seo'] → '/diensten/seo'.
// Mist er een (concept zonder titel), dan '' = nog geen URL.
export const pagePath = (slugs: unknown[]) =>
  slugs.length && slugs.every((s) => typeof s === 'string' && s) ? '/' + slugs.join('/') : ''

// Niet (meer) offline: geen datum, of de datum ligt in de toekomst (eis 1.13).
export const online = (now = new Date()): Where => ({
  or: [{ offlineAt: { exists: false } }, { offlineAt: { greater_than: now.toISOString() } }],
})

// Eigen HTML (weergave "Eigen HTML & CSS"). Elke admin-gebruiker en elke MCP-key kan dit veld
// vullen en de site draait op hetzelfde domein als /admin, dus server-side saneren: geen
// <script>, <style>, iframes/objects/formulieren, on*-attributen of javascript:-URL's.
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'picture', 'source', 'details', 'summary'],
  allowedAttributes: {
    '*': ['class', 'id', 'style', 'title', 'lang', 'role', 'aria-*', 'data-*'],
    a: ['href', 'target', 'rel', 'hreflang'],
    img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding'],
    source: ['srcset', 'sizes', 'media', 'type'],
    td: ['colspan', 'rowspan', 'headers'],
    th: ['colspan', 'rowspan', 'headers', 'scope'],
    ol: ['start', 'reversed', 'type'],
    time: ['datetime'],
    details: ['open'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
}
export const sanitizeCustomHtml = (html?: string | null) => sanitizeHtml(html ?? '', OPTIONS)

// Aantal <h1>'s zoals de bezoeker ze krijgt (na saneren; commentaar telt niet mee).
export const countH1 = (html?: string | null) => sanitizeCustomHtml(html).match(/<h1[\s>]/gi)?.length ?? 0

// CSS in een <style>: alleen `</style` kan die tag sluiten, dus dat onschadelijk maken.
export const safeCss = (css?: string | null) => (css ?? '').replace(/<\/style/gi, '<\\/style')

type Node = { type?: string; text?: string; children?: Node[] }
const textOf = (n: Node): string => n.text ?? (n.children ?? []).map(textOf).join('')

// Tekst van de eerste alinea van een richText-waarde (terugval voor de meta description).
export function firstParagraph(value: unknown): string {
  const root = (value as { root?: Node } | null | undefined)?.root
  for (const n of root?.children ?? []) {
    const t = n.type === 'paragraph' ? textOf(n).trim() : ''
    if (t) return t
  }
  return ''
}

// Inkorten op een woordgrens, met … (description: max. ± 155 tekens).
export function clip(text: string, max = 155) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return (space > 0 ? cut.slice(0, space) : cut) + '…'
}
