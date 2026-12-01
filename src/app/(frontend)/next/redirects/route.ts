import { getPayload } from 'payload'

import type { RedirectRule } from '@/content/redirects'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

type Doc = {
  from: string
  type?: string | null
  to?: { type?: string | null; url?: string | null; reference?: { value?: unknown } | null } | null
}

// /next/redirects — de redirect-tabel voor src/proxy.ts (die haalt hem ± elke minuut op).
// Doel "pagina" (reference) → het `path` van dat document.
export async function GET() {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({ collection: 'redirects', pagination: false, depth: 1 })
  const rules: RedirectRule[] = (docs as Doc[]).map((d) => ({
    from: d.from,
    status: Number(d.type) || 301,
    to:
      d.to?.type === 'reference'
        ? (d.to.reference?.value as { path?: string } | undefined)?.path
        : d.to?.url,
  }))
  return Response.json(rules, {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
