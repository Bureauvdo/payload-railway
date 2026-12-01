'use client'
import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

const ALT_MAX = 125 // zelfde getal in collections/Media.ts
const MAX_KB = 500
const MAX_PX = 2500

const hint = { fontSize: 13, margin: '6px 0 0' }
const warn = { ...hint, color: 'var(--theme-warning-650)' }

// Teller onder het alt-veld.
export function AltCounter() {
  const n = useFormFields(([fields]) => String(fields.alt?.value ?? '').length)
  return (
    <p style={n > ALT_MAX ? warn : hint}>
      {n}/{ALT_MAX} tekens{n > ALT_MAX && ' — te lang, maak hem korter'}
    </p>
  )
}

// Melding bij het kiezen van een zwaar of breed bestand. Blokkeert niet.
export function UploadWarning() {
  const file = useFormFields(([fields]) => fields.file?.value)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    setWidth(0)
    if (!(file instanceof File) || !file.type.startsWith('image/')) return
    createImageBitmap(file)
      .then((bitmap) => setWidth(bitmap.width))
      .catch(() => {}) // bv. SVG: geen breedte, geen melding
  }, [file])

  if (!(file instanceof File)) return null
  const kb = Math.round(file.size / 1024)
  const messages = [
    kb > MAX_KB &&
      `Dit bestand is ${kb} kB (advies: max. ${MAX_KB} kB). Comprimeer het liever vooraf, bv. met squoosh.app.`,
    width > MAX_PX && `Dit beeld is ${width} px breed; het wordt bij opslaan verkleind naar ${MAX_PX} px.`,
  ].filter(Boolean)
  if (!messages.length) return null
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      {messages.map((m) => (
        <p key={String(m)} style={warn}>
          {m}
        </p>
      ))}
    </div>
  )
}
