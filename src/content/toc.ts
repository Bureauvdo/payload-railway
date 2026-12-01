// Koppen uit een Lexical richText-waarde: ankers (id's), de inhoudsopgave en de
// kopcontrole. Puur (geen React/Payload), zodat editor, rendering en tests hem delen.

type Node = { type?: string; tag?: string; text?: string; children?: Node[] }

export type Heading = { node: Node; tag: string; id: string; text: string }

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accenten weg: "café" → "cafe"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const textOf = (n: Node): string => n.text ?? (n.children ?? []).map(textOf).join('')

// Alle koppen in documentvolgorde, elk met een uniek id (dubbele tekst → "-2", "-3").
export function headings(value: unknown): Heading[] {
  const out: Heading[] = []
  const used = new Set<string>()
  const walk = (n: Node) => {
    if (n.type === 'heading' && n.tag) {
      const text = textOf(n).trim()
      const base = slugify(text) || 'kop'
      let id = base
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`
      used.add(id)
      out.push({ node: n, tag: n.tag, id, text })
    }
    n.children?.forEach(walk)
  }
  const root = (value as { root?: Node } | null | undefined)?.root
  if (root) walk(root)
  return out
}

// Inhoudsopgave (2.13): de H2's, met dezelfde id's als de koppen in <Rich>.
export function getToc(value: unknown): { id: string; text: string }[] {
  return headings(value)
    .filter((h) => h.tag === 'h2')
    .map(({ id, text }) => ({ id, text }))
}

// Kopcontrole (2.3/2.4). De H1 staat in de route, dus de tekst begint met een H2 —
// behalve waar allowH1 (SEO-pagina's): daar mag de tekst zelf één H1 hebben, als eerste kop.
export function validateHeadings(
  value: unknown,
  { allowH1 = false }: { allowH1?: boolean } = {},
): true | string {
  const levels = headings(value).map((h) => Number(h.tag.slice(1)))
  const h1s = levels.filter((l) => l === 1).length
  if (h1s && !allowH1)
    return 'Gebruik in deze tekst geen H1: de paginatitel (H1) staat al op de pagina. Begin met een H2.'
  if (h1s > 1) return 'Gebruik maximaal één H1 per pagina.'
  if (h1s && levels[0] !== 1) return 'De H1 moet de eerste kop van de tekst zijn.'
  // De eerste kop mag elk niveau zijn: een tekst kan onder een vaste kop in de route staan
  // (bv. onder een H3-titel beginnen met een H4). Daarna geen niveaus overslaan.
  let prev = levels[0] ?? 1
  for (const l of levels) {
    if (l > prev + 1) return `Kopniveau overgeslagen: na een H${prev} volgt een H${l}. Gebruik eerst een H${prev + 1}.`
    prev = l
  }
  return true
}
