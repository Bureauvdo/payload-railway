// Een gedeeltelijke MCP-update (bv. updateHome met één veld) mag alleen de meegestuurde velden
// wijzigen. Payload legt een update over de laatste versie; loopt die achter, dan sprongen
// foto's, arrays en teksten terug naar oud of de code-default. mcpPatchOnLive vult de
// niet-gestuurde velden aan uit de live inhoud. Zie docs/MCP.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { mcpPatchOnLive } = await import('../src/content/versions.ts')

const fields = [
  { name: 'heroTitle', type: 'text', defaultValue: 'Welkom' },
  { name: 'heroSubtitle', type: 'textarea' },
  { name: 'heroImage', type: 'upload', relationTo: 'media' },
  { name: 'intro', type: 'richText' },
  { name: 'producten', type: 'array', fields: [{ name: 'titel', type: 'text' }] },
  { type: 'row', fields: [{ name: 'reviewScore', type: 'text', defaultValue: '[9,4]' }] },
  {
    name: 'seo',
    type: 'group',
    fields: [
      { name: 'title', type: 'text' },
      { name: 'description', type: 'text' },
    ],
  },
  { name: 'previewLink', type: 'text', virtual: true },
  { name: 'updatedBy', type: 'relationship', relationTo: 'users' },
  { name: '_status', type: 'select', options: ['draft', 'published'] },
]
const live = {
  id: 1,
  heroTitle: 'Lekker wonen',
  heroSubtitle: 'Oud',
  heroImage: 7,
  intro: { root: { children: [{ type: 'paragraph', version: 1 }] } },
  producten: [{ id: 'a', titel: 'Bank' }],
  reviewScore: '9,6',
  seo: { title: 'Oude title', description: 'Description' },
  previewLink: '/?preview',
  updatedBy: 3,
  _status: 'published',
  updatedAt: '2026-12-08T00:00:00.000Z',
}
const req = (strategy) => ({
  user: { id: 3, _strategy: strategy },
  payload: { findGlobal: async () => live },
})
const patch = (data, strategy = 'mcp-api-key') =>
  mcpPatchOnLive({
    args: { data },
    global: { slug: 'home', fields },
    operation: 'update',
    req: req(strategy),
  })

test('MCP-update met één veld laat al het andere zoals het live staat', async () => {
  const { data } = await patch({ heroSubtitle: 'Nieuw', seo: { title: 'Nieuwe title' } })
  assert.deepEqual(data, {
    heroTitle: 'Lekker wonen',
    heroSubtitle: 'Nieuw',
    heroImage: 7,
    intro: live.intro,
    producten: live.producten,
    reviewScore: '9,6',
    seo: { title: 'Nieuwe title', description: 'Description' },
  })
})

test('meegestuurde arrays en _status gaan ongewijzigd door; andere routes blijven onaangeroerd', async () => {
  const { data } = await patch({ producten: [], _status: 'draft' })
  assert.deepEqual(data.producten, [])
  assert.equal(data._status, 'draft')
  assert.deepEqual((await patch({ heroSubtitle: 'x' }, 'local-jwt')).data, { heroSubtitle: 'x' })
})
