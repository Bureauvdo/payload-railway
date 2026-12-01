// Kleine letters, zonder accenten en leestekens: "LED-Verlichting, café" → " led verlichting cafe ".
const norm = (s: string) =>
  ` ${s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

// In welke van title, H1 en URL ontbreekt het focus-zoekwoord? (eis 4.11)
// Hele woorden; "led verlichting" telt ook als led-verlichting in de URL.
export function missingKeyword(
  keyword: string,
  where: { title?: string; h1?: string; url?: string },
): string[] {
  const k = norm(keyword)
  if (!k.trim()) return []
  return (
    [
      ['title', where.title],
      ['H1', where.h1],
      ['URL', where.url],
    ] as const
  )
    .filter(([, text]) => !norm(text ?? '').includes(k))
    .map(([name]) => name)
}
