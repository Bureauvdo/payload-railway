import {
  EXPERIMENTAL_TableFeature,
  HeadingFeature,
  LinkFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { CollectionSlug, Field } from 'payload'

import { validateHeadings } from './toc'

// De WYSIWYG-editor (Lexical) voor richText-velden. CORE.
// Standaardfeatures (vet, lijsten, citaat, afbeelding uit Media, …) + tabellen,
// koppen H2–H4 (H1–H4 op SEO-pagina's), rel-keuze bij links en interne links.

// Collecties waarnaar je in de tekst intern linkt (pagina zoeken en kiezen; de link
// volgt de pagina als haar URL verandert). Leeg = alleen externe links.
// TODO integratie: 'seo-pages' hierin zetten.
const LINKABLE: CollectionSlug[] = []

const relField: Field = {
  name: 'rel',
  type: 'select',
  hasMany: true,
  label: 'Linkrelatie',
  options: [
    { label: 'nofollow (Google volgt de link niet)', value: 'nofollow' },
    { label: 'sponsored (betaalde of gesponsorde link)', value: 'sponsored' },
  ],
  admin: {
    description: 'Alleen voor externe links. Laat leeg voor een gewone link.',
    condition: (_data, sibling) => sibling?.linkType !== 'internal',
  },
}

function makeEditor(allowH1: boolean) {
  const provider = lexicalEditor({
    features: ({ defaultFeatures }) => [
      // Zonder 'relationship': die heeft geen weergave op de site (toonde "unknown node").
      ...defaultFeatures.filter((f) => !['heading', 'link', 'relationship'].includes(f.key)),
      HeadingFeature({
        enabledHeadingSizes: allowH1 ? ['h1', 'h2', 'h3', 'h4'] : ['h2', 'h3', 'h4'],
      }),
      LinkFeature({
        enabledCollections: LINKABLE,
        fields: ({ defaultFields }) => [...defaultFields, relField],
      }),
      EXPERIMENTAL_TableFeature(),
    ],
  })
  // Kopcontrole bovenop Lexicals eigen validatie, zo geldt hij voor élk richText-veld.
  // Concepten (drafts/autosave) slaat Payload zonder validatie op; publiceren controleert.
  const withHeadingCheck: typeof provider = async (args) => {
    const adapter = await provider(args)
    return {
      ...adapter,
      validate: async (value, options) => {
        const result = await adapter.validate(value, options)
        return result === true ? validateHeadings(value, { allowH1 }) : result
      },
    }
  }
  return withHeadingCheck
}

export const editor = makeEditor(false)
// Voor SEO-pagina's: de SEO-specialist zet daar zelf de H1 in de tekst.
export const seoPageEditor = makeEditor(true)
