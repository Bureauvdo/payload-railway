import { draftMode } from 'next/headers'

import { isInternalPath } from '@/content/preview'

// /next/exit-preview?path=/x — draft mode uit, terug naar de gepubliceerde versie.
export async function GET(req: Request) {
  const url = new URL(req.url)
  const path = url.searchParams.get('path')
  const target = new URL(isInternalPath(path) ? path : '/', url)
  ;(await draftMode()).disable()
  const location = target.origin === url.origin ? target.pathname + target.search : '/'
  return new Response(null, {
    status: 307,
    headers: { Location: location, 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
  })
}
