'use client'

import { Button, CopyToClipboard, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

// Sidebar-knop: haalt een getekende voorbeeldlink op (7 dagen geldig, geen login nodig) om met
// de klant te delen. De link toont de laatst opgeslagen versie, ook als die nog concept is.
export function ShareLink() {
  const { globalSlug } = useDocumentInfo()
  const path = useFormFields(([fields]) => fields.path?.value)
  const { config } = useConfig()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  const fetchLink = async () => {
    const q = globalSlug ? `global=${globalSlug}` : `path=${encodeURIComponent(String(path || '/'))}`
    const res = await fetch(`${config.serverURL}${config.routes.api}/preview-link?${q}`, {
      credentials: 'include',
    })
    const body = await res.json().catch(() => ({}))
    if (res.ok) setUrl(body.url)
    else setError(body.error || 'Link maken mislukt')
  }

  return (
    <div className="field-type" style={{ marginBottom: 24 }}>
      <label className="field-label">Deelbare voorbeeldlink</label>
      {url ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input readOnly value={url} onFocus={(e) => e.target.select()} style={{ flex: 1, minWidth: 0 }} />
          <CopyToClipboard value={url} />
        </div>
      ) : (
        <Button buttonStyle="secondary" size="small" margin={false} onClick={fetchLink}>
          Maak voorbeeldlink
        </Button>
      )}
      <p className="field-description">
        {error || 'Toont de laatst opgeslagen versie (ook een concept). 7 dagen geldig, niet in Google.'}
      </p>
    </div>
  )
}
