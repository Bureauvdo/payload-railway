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

export async function proxy(req: NextRequest) {
  if (!loadedAt) await load()
  else if (Date.now() - loadedAt > TTL) void load()

  const hit = match(req.nextUrl.pathname, req.nextUrl.search)
  if (!hit) return NextResponse.next()
  if (hit.status === 410) {
    return new NextResponse(
      '<!doctype html><html lang="nl"><meta charset="utf-8"><title>Pagina verwijderd</title>' +
        '<h1>Deze pagina bestaat niet meer</h1><p><a href="/">Naar de homepage</a></p></html>',
      { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    )
  }
  return NextResponse.redirect(new URL(hit.location!, req.url), hit.status)
}

// Alleen frontend-pagina's: niet /admin, /api, /_next, /next/… en geen bestanden met een extensie,
// behalve oude pagina-URL's (.html, .htm, .php, .asp, .aspx) die je wilt kunnen doorsturen.
export const config = {
  matcher: ['/((?!(?:admin|api|_next|next)(?:/|$))(?!.*\\.(?!(?:html?|php|aspx?)$)[^/]+$).*)'],
}
