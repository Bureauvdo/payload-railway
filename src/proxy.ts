import { NextResponse, type NextRequest } from 'next/server'

import { compileRedirects, type RedirectRule } from '@/content/redirects'

// Redirects uit de admin (SEO-eisen 6.1–6.8). De tabel komt van /next/redirects en blijft ± 60 s
// in het geheugen: wijzigingen staan binnen een minuut live, zonder databasequery per request.
// Laden mislukt → de vorige tabel (of geen) blijft gelden; de site werkt gewoon door.
// redirects.json (next.config.ts) gaat hieraan vooraf en blijft voor redirects in code.
// Bewust geen Payload hier: de proxy is een aparte bundel, een tweede Payload-instantie zou een
// eigen databasepool en jobs-runner starten.
const TTL = 60_000
let match = compileRedirects([])
let loadedAt = 0
let loading: Promise<void> | undefined

function load() {
  loading ??= fetch(`http://localhost:${process.env.PORT || 3000}/next/redirects`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((rules: RedirectRule[]) => {
      match = compileRedirects(rules)
      loadedAt = Date.now()
    })
    .catch(() => {
      loadedAt = Date.now() - TTL + 5_000 // over 5 s opnieuw proberen
    })
    .finally(() => (loading = undefined))
  return loading
}

const RESERVED = /^\/(admin|api|next)(\/|$)/

// Site met trailingSlash: true in next.config.ts (URL's eindigen op /)? Dan laat de proxy de
// slash aan het eind staan; /pad en /pad/ werken dan allebei, zonder redirect.
// ponytail: leunt op Next' interne define __NEXT_TRAILING_SLASH (build/define-env); hernoemt
// Next die, dan valt dit terug op slash weghalen. Dan een eigen env-var in next.config.ts zetten.
const TRAILING = String(process.env.__NEXT_TRAILING_SLASH) === 'true'

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  // Slash aan het eind: Next stuurt die niet meer zelf door (skipTrailingSlashRedirect), zodat
  // een oude URL als /oud/pagina/ in één stap naar zijn doel gaat i.p.v. eerst naar /oud/pagina.
  const slash = !TRAILING && pathname.length > 1 && pathname.endsWith('/')
  const strip = () => NextResponse.redirect(new URL(pathname.replace(/\/+$/, '') + search, req.url), 308)
  if (RESERVED.test(pathname)) return slash ? strip() : NextResponse.next()
  // Het pad voor og:url (<SiteHead />): de pagina zelf kent zijn URL niet.
  const headers = new Headers(req.headers)
  headers.set('x-path', pathname)
  const pass = () => NextResponse.next({ request: { headers } })

  if (!loadedAt) await load()
  else if (Date.now() - loadedAt > TTL) void load()

  const hit = match(pathname, search)
  if (!hit) return slash ? strip() : pass()
  if (hit.status === 410) {
    return new NextResponse(
      '<!doctype html><html lang="nl"><meta charset="utf-8"><title>Pagina verwijderd</title>' +
        '<h1>Deze pagina bestaat niet meer</h1><p><a href="/">Naar de homepage</a></p></html>',
      { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    )
  }
  return NextResponse.redirect(new URL(hit.location!, req.url), hit.status)
}

// Alles behalve Next-intern (/_next). Ook bestanden met een extensie: oude bestands-URL's
// (/files/brochure.pdf, /wp-content/…jpg) moeten door te sturen zijn. Zonder regel kost dat
// alleen een opzoeking in het geheugen.
export const config = {
  matcher: ['/((?!_next/).*)'],
}
