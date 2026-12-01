// Hoe richText naar HTML gaat (server-side, alle tekst staat in de HTML). CORE.
// Aanvullingen op de standaard-converters (tabellen worden daar al echte <table>'s):
// koppen met id (ankers), links met rel/interne paden, afbeeldingen via next/image.
import type { JSXConverters, JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import NextImage from 'next/image'
import React from 'react'

import { getToc, headings } from './toc'

type Link = JSXConverters['link']

const link: Link = ({ node, nodesToJSX }) => {
  const f = node.fields
  const internal = f.linkType === 'internal'
  const doc = f.doc?.value
  const path = typeof doc === 'object' && typeof doc?.path === 'string' ? doc.path : '#'
  const rel = [
    ...(!internal && Array.isArray(f.rel) ? f.rel : []),
    ...(f.newTab ? ['noopener', 'noreferrer'] : []),
  ].join(' ')
  return (
    <a href={internal ? path : (f.url ?? '#')} rel={rel || undefined} target={f.newTab ? '_blank' : undefined}>
      {nodesToJSX({ nodes: node.children })}
    </a>
  )
}

// Media-record zoals Payload het met depth meelevert. `decorative` komt van de
// Media-collectie (los getypeerd: bestaat misschien nog niet).
type MediaDoc = {
  url?: string | null
  alt?: string | null
  decorative?: boolean | null
  filename?: string | null
  mimeType?: string | null
  width?: number | null
  height?: number | null
}

export function richConverters(data: unknown): JSXConvertersFunction {
  const ids = new Map(headings(data).map((h) => [h.node as unknown, h.id]))
  return ({ defaultConverters }) => ({
    ...defaultConverters,
    heading: ({ node, nodesToJSX }) => {
      const Tag = node.tag
      return <Tag id={ids.get(node)}>{nodesToJSX({ nodes: node.children })}</Tag>
    },
    link,
    autolink: link as JSXConverters['autolink'],
    upload: ({ node }) => {
      const m = node.value as MediaDoc | number | string
      if (typeof m !== 'object' || !m?.url) return null
      if (!m.mimeType?.startsWith('image')) return <a href={m.url}>{m.filename}</a>
      return (
        <figure>
          <NextImage
            src={m.url}
            alt={m.decorative ? '' : (m.alt ?? '')}
            width={m.width ?? 1200}
            height={m.height ?? 800}
            sizes="(max-width: 768px) 100vw, 768px"
          />
        </figure>
      )
    },
  })
}

// Inhoudsopgave uit de H2's van een richText-veld (2.13). De pagina beslist wanneer,
// bv. {getToc(c.body).length >= 3 && <Toc field={c.body} />}.
export function Toc({ field }: { field?: unknown }) {
  const items = getToc(field)
  if (!items.length) return null
  return (
    <nav aria-label="Inhoudsopgave">
      <ol>
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`}>{i.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
