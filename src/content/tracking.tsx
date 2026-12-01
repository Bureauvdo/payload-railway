'use client'

import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

// Campagnegegevens uit de URL die formulieren meesturen (SEO-eis 9.13).
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid']
const STORE = 'attribution'

// Push een event naar de dataLayer van Google Tag Manager, bv.
//   dataLayerPush({ event: 'form_submit', form_name: 'contact' })
export function dataLayerPush(data: Record<string, unknown>) {
  const w = window as unknown as { dataLayer?: unknown[] }
  ;(w.dataLayer ??= []).push(data)
}

// De bewaarde UTM's en klik-ID's ({} als er geen zijn). Stuur ze mee met elk formulier:
//   body: JSON.stringify({ ...velden, ...getAttribution() })
export function getAttribution(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) || '{}')
  } catch {
    return {}
  }
}

// `page_view` bij elke paginawissel, ook client-side (eis 9.9), en de campagnegegevens uit
// de URL bewaren. Rendert niets; staat via <SiteHead /> alleen op het live domein.
// Bewust geen useSearchParams (dat eist een Suspense-grens): de query lezen we uit location.
// ponytail: sessionStorage = alleen binnen dit bezoek. Komt een klant pas bij een later
// bezoek terug en moet de gclid dan nog mee, ga naar localStorage (na cookietoestemming).
export function Tracking() {
  const pathname = usePathname()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const found = KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)!])
    if (found.length) {
      try {
        sessionStorage.setItem(STORE, JSON.stringify({ ...Object.fromEntries(found), landing_page: location.pathname }))
      } catch {}
    }
    dataLayerPush({ event: 'page_view', page_path: pathname, page_location: location.href })
  }, [pathname])

  return null
}

// Knop "Cookie-instellingen" voor in de footer (eis 9.7): opent de keuzes van Usercentrics.
// Zonder Usercentrics (test, preview, geen ID) doet hij niets.
export function CookieSettingsLink({ className, children = 'Cookie-instellingen' }: { className?: string; children?: ReactNode }) {
  return (
    <button type="button" className={className} data-track="footer-cookie-instellingen" onClick={() => window.UC_UI?.showSecondLayer()}>
      {children}
    </button>
  )
}
