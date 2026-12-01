'use client'

import { useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { missingKeyword } from './keyword'

// Admin-hulp bij de SEO-velden (src/content/seo.ts). Alleen meldingen, nooit blokkerend.

const note = (warn: boolean): React.CSSProperties => ({
  marginTop: 4,
  fontSize: 13,
  color: warn ? 'var(--theme-warning-650)' : 'var(--theme-elevation-500)',
})

// Wat de pagina in Google laat zien, uit het formulier gelezen. Conventie voor velden
// buiten de SEO-groep (zo heten ze in content-globals en collections):
//   title = seo.title, anders `title`
//   H1    = `h1`, anders `title`, anders `heroTitle`
//   URL   = `path`, anders `slug`, anders custom.path van de global
// Staat de H1 vast in de route-JSX, dan ziet de admin hem niet.
function usePage(path: string) {
  const group = path.split('.').slice(0, -1).join('.')
  const fields = useFormFields(([f]) => f)
  const v = (p: string) => {
    const x = fields[group ? `${group}.${p}` : p]?.value
    return typeof x === 'string' ? x.trim() : ''
  }
  const root = (p: string) => {
    const x = fields[p]?.value
    return typeof x === 'string' ? x.trim() : ''
  }
  const { globalSlug } = useDocumentInfo()
  const { getEntityConfig } = useConfig()
  // payload.config.ts zet custom.path van elke global ook in admin.custom (custom is server-only).
  const globalPath = globalSlug ? getEntityConfig({ globalSlug })?.admin?.custom?.path : undefined
  const url = root('path') || root('slug') || (typeof globalPath === 'string' ? globalPath : '')
  return {
    title: v('title') || root('title'),
    description: v('description'),
    keyword: v('focusKeyword'),
    h1: root('h1') || root('title') || root('heroTitle'),
    url: url && !url.startsWith('/') ? `/${url}` : url,
  }
}

// Tekenteller onder title/description (eisen 4.1, 4.2). clientProps: { min?, max }.
export function CharCount({ path, min, max }: { path: string; min?: number; max: number }) {
  const value = useFormFields(([f]) => f[path]?.value)
  const n = typeof value === 'string' ? value.trim().length : 0
  if (!n) return <div style={note(false)}>Leeg: de standaardtekst uit de code wordt gebruikt.</div>
  const range = min ? `${min}–${max}` : `max. ${max}`
  if (n > max) return <div style={note(true)}>{n} tekens: te lang, Google kapt af na ± {max}.</div>
  if (min && n < min) return <div style={note(true)}>{n} tekens: te kort, mik op {range}.</div>
  return <div style={note(false)}>{n} tekens (mik op {range}).</div>
}

// Woordenteller, bv. onder "Kort antwoord" (eis 2.12). clientProps: { min, max }.
export function WordCount({ path, min, max }: { path: string; min: number; max: number }) {
  const value = useFormFields(([f]) => f[path]?.value)
  const n = typeof value === 'string' ? value.split(/\s+/).filter(Boolean).length : 0
  if (!n) return null
  const warn = n < min || n > max
  return <div style={note(warn)}>{n} woorden{warn ? `: mik op ${min}–${max}.` : '.'}</div>
}

// Melding onder het focus-zoekwoord (eis 4.11).
export function FocusKeywordCheck({ path }: { path: string }) {
  const p = usePage(path)
  if (!p.keyword) return null
  const missing = missingKeyword(p.keyword, p)
  if (!missing.length) return <div style={note(false)}>Staat in de title, H1 en URL.</div>
  return <div style={note(true)}>Staat niet in: {missing.join(', ')}.</div>
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

// Voorbeeld van het zoekresultaat in Google (eis 4.10). Het domein is dat van de admin;
// de merknaam die de layout achter de title plakt, staat er niet bij.
export function GooglePreview({ path }: { path: string }) {
  const p = usePage(path)
  const [host, setHost] = useState('')
  useEffect(() => setHost(window.location.host), [])
  const crumbs = [host, ...p.url.split('/').filter(Boolean)].join(' › ')
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <div style={{ ...note(false), marginBottom: 6 }}>Voorbeeld in Google</div>
      <div
        style={{
          maxWidth: 600,
          padding: 16,
          borderRadius: 8,
          border: '1px solid var(--theme-elevation-150)',
          background: '#fff',
          fontFamily: 'arial, sans-serif',
        }}
      >
        <div style={{ fontSize: 14, color: '#202124' }}>{crumbs}</div>
        <div style={{ fontSize: 20, lineHeight: 1.3, color: '#1a0dab', margin: '4px 0' }}>
          {cut(p.title || p.h1, 60) || 'Standaardtitel uit de code'}
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.58, color: '#4d5156' }}>
          {cut(p.description, 155) || 'Leeg: Google toont de standaardomschrijving uit de code.'}
        </div>
      </div>
    </div>
  )
}
