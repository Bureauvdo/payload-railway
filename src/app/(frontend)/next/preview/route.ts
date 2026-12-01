import { draftMode } from 'next/headers'
import { getPayload } from 'payload'

import { isInternalPath, verifyPreview } from '@/content/preview'
import config from '@/payload.config'

const noindex = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' }

// /next/preview?path=/x&exp=…&token=… — zet draft mode aan en stuurt door naar het pad.
// Toegang met een geldige getekende link (src/content/preview.ts) of als ingelogde admin.
export async function GET(req: Request) {
  const url = new URL(req.url)
  const path = url.searchParams.get('path')
  // Pad moet intern zijn én na het parsen op hetzelfde domein blijven (geen open redirect).
  const target = isInternalPath(path) ? new URL(path, url) : null
  if (!path || !target || target.origin !== url.origin) {
    return new Response('Ongeldig pad', { status: 400, headers: noindex })
  }

  let allowed = verifyPreview(path, url.searchParams.get('exp'), url.searchParams.get('token'))
  if (!allowed) {
    const payload = await getPayload({ config: await config })
    const { user } = await payload.auth({ headers: req.headers })
    allowed = user?.collection === 'users'
  }
  if (!allowed) return new Response('Link ongeldig of verlopen', { status: 401, headers: noindex })

  ;(await draftMode()).enable()
  // Relatieve Location: achter de Railway-proxy kent req.url niet altijd het echte domein.
  const location = target.pathname + target.search + target.hash
  return new Response(null, { status: 307, headers: { ...noindex, Location: location } })
}
