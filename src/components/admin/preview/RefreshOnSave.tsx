'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

// Live preview: de admin stuurt na elke (auto)save een 'payload-document-event'; dan halen we de
// pagina opnieuw op (server components lezen de nieuwe concept-versie). Zelfde protocol als
// RefreshRouteOnSave uit @payloadcms/live-preview-react, zonder extra dependency.
// Alleen renderen als draftMode() aan staat.
export function RefreshOnSave() {
  const router = useRouter()

  useEffect(() => {
    const origin = window.location.origin
    const onMessage = (e: MessageEvent) => {
      if (e.origin === origin && e.data?.type === 'payload-document-event') router.refresh()
    }
    window.addEventListener('message', onMessage)
    // Laat de admin weten dat het iframe/popup klaar is om berichten te ontvangen.
    const admin = window.opener || (window.parent !== window ? window.parent : null)
    admin?.postMessage({ type: 'payload-live-preview', ready: true }, origin)
    return () => window.removeEventListener('message', onMessage)
  }, [router])

  return null
}
