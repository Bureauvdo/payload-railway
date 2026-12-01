// ponytail: server-only module (uses getPayload). Only import from server
// components. Add the `server-only` package if you want a hard compile guard.
import { RichText } from '@payloadcms/richtext-lexical/react'
import NextImage from 'next/image'
import { getPayload, type GlobalSlug } from 'payload'
import React from 'react'

import config from '@/payload.config'
import type { Media } from '@/payload-types'
import { richConverters } from './rich-converters'

export { contentGlobals } from './globals'

// Fetch a content group's filled-in values, fully typed (c.heroTitle, c.heroImage …).
// depth: 2 resolves upload fields into full Media objects.
export async function getContent<T extends GlobalSlug>(slug: T) {
  const payload = await getPayload({ config: await config })
  return payload.findGlobal({ slug, depth: 2 })
}

// Render an upload field. Pass through width/height/className/priority etc.
// `fallback` = a static image shipped in the repo (design default). It shows when
// no image has been uploaded yet, so design imagery ships with `git push` and is
// live immediately — the client can still upload/override it in the admin later.
// Use a static import (auto-sized) or a path under public/images/ (pass w/h). See
// docs/CONTENT.md.
// Alt: `altOverride` (bv. een alt-veld naast het upload-veld op deze pagina) wint altijd;
// anders lege alt als de afbeelding "Decoratief" is, anders de alt uit de media, en `alt`
// alleen als terugval. `caption` → <figure> met het bijschrift uit de media (als dat er is).
type ImgProps = {
  field?: number | Media | null
  fallback?: React.ComponentProps<typeof NextImage>['src']
  altOverride?: string | null
  caption?: boolean
} & Omit<React.ComponentProps<typeof NextImage>, 'src' | 'alt' | 'width' | 'height'> & {
    alt?: string
    width?: number
    height?: number
  }

export function Img({ field, fallback, alt, altOverride, caption, width, height, ...rest }: ImgProps) {
  const m = field && typeof field === 'object' ? field : null
  let img: React.ReactElement | null = null
  if (m?.url) {
    img = (
      <NextImage
        src={m.url}
        alt={altOverride || (m.decorative ? '' : m.alt || alt || '')}
        width={width ?? m.width ?? 1200}
        height={height ?? m.height ?? 800}
        {...rest}
      />
    )
  } else if (fallback) {
    img = <NextImage src={fallback} alt={altOverride || (alt ?? '')} width={width} height={height} {...rest} />
  }
  if (!img || !caption || !m?.caption) return img
  return (
    <figure>
      {img}
      <figcaption>{m.caption}</figcaption>
    </figure>
  )
}

// Render a richText field: koppen met ankers, links met rel, afbeeldingen via next/image
// (zie rich-converters.tsx). <Toc field={…} /> = inhoudsopgave uit de H2's.
export function Rich({ field }: { field?: React.ComponentProps<typeof RichText>['data'] | null }) {
  if (!field) return null
  return <RichText data={field} converters={richConverters(field)} />
}
export { Toc } from './rich-converters'
