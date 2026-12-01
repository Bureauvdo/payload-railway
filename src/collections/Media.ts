import type { CollectionConfig } from 'payload'

const ALT_MAX = 125 // zelfde getal in components/admin/media/MediaHints.tsx

// `LED Verlichting Winkel.JPG` → `led-verlichting-winkel.jpg`: kleine letters, koppeltekens,
// geen accenten of rare tekens. Payload plakt bij een dubbele naam zelf `-1` erachter.
export function normalizeFilename(name: string): string {
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''
  const slug =
    base
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'bestand'
  return ext ? `${slug}.${ext}` : slug
}

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: () => true, // images are public
  },
  admin: {
    // Lijst: zonder alt vind je via Filter → "Alt-tekst" bestaat niet + "Decoratief" is niet waar.
    defaultColumns: ['filename', 'alt', 'decorative', 'folder', 'updatedAt'],
    listSearchableFields: ['filename', 'alt'],
  },
  // Mappen in de mediabibliotheek (maakt de collectie `payload-folders` aan).
  folders: true,
  hooks: {
    // Vóór generateFileData: die leidt de opgeslagen bestandsnaam af van req.file.name.
    // Ook de S3-plugin gebruikt daarna die (genormaliseerde) naam.
    beforeOperation: [
      ({ req }) => {
        if (req.file) req.file.name = normalizeFilename(req.file.name)
      },
    ],
  },
  fields: [
    {
      // Waarschuwing bij een te zwaar of te breed bestand (blokkeert niet).
      name: 'uploadCheck',
      type: 'ui',
      admin: { components: { Field: '/components/admin/media/MediaHints#UploadWarning' } },
    },
    {
      name: 'alt',
      type: 'text',
      label: 'Alt-tekst',
      admin: {
        condition: (data) => !data?.decorative,
        description: `Beschrijf wat er te zien is, voor schermlezers en Google. Max. ${ALT_MAX} tekens.`,
        components: { afterInput: ['/components/admin/media/MediaHints#AltCounter'] },
      },
      // Verplicht, behalve als de afbeelding decoratief is.
      validate: (value: string | null | undefined, { siblingData }: { siblingData: { decorative?: boolean | null } }) => {
        if (siblingData?.decorative) return true
        if (!value?.trim()) return 'Vul een alt-tekst in, of vink "Decoratief" aan.'
        if (value.length > ALT_MAX) return `De alt-tekst is ${value.length} tekens; houd hem op max. ${ALT_MAX}.`
        return true
      },
    },
    {
      name: 'decorative',
      type: 'checkbox',
      label: 'Decoratief',
      defaultValue: false,
      admin: {
        description: 'Puur sfeerbeeld zonder betekenis: de site toont dan een lege alt (alt="").',
      },
    },
    {
      name: 'caption',
      type: 'textarea',
      label: 'Bijschrift',
      admin: { description: 'Optioneel. Verschijnt onder de afbeelding waar de pagina dat toont.' },
    },
  ],
  // In production, uploads go to the S3-compatible bucket (see the s3Storage
  // plugin in payload.config.ts) — shared across dev/prod, persistent.
  // Locally, when S3_BUCKET is unset, files fall back to ./media on disk.
  upload: {
    staticDir: process.env.MEDIA_DIR || 'media',
    // Origineel begrenzen op 2500 px breed (sharp, ook opnieuw gecomprimeerd). Kleinere
    // varianten/webp voor de site maakt next/image; daarom geen extra maten.
    resizeOptions: { width: 2500, withoutEnlargement: true },
    // Deelafbeelding (Open Graph) 1200×630, uitgesneden rond het focuspunt.
    focalPoint: true,
    imageSizes: [{ name: 'og', width: 1200, height: 630 }],
  },
}
