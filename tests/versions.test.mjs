// Concepten blijven binnen (src/content/versions.ts). De hele keten met database: tests/smoke.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hideDraft } from '../src/content/versions.ts'

const live = { heroTitle: 'Live', _status: 'published' }
const concept = { heroTitle: 'Concept', _status: 'draft' }
const run = (doc, { row = live, user = null, overrideAccess = false } = {}) =>
  hideDraft({
    doc,
    overrideAccess,
    global: { slug: 'home' },
    req: { user, locale: 'nl', payload: { db: { findGlobal: async () => row } } },
  })

test('anoniem: een concept wordt de live versie, ook als select _status weglaat', async () => {
  assert.deepEqual(await run(concept), live)
  assert.deepEqual(await run({ heroTitle: 'Concept' }), live)
})

test('anoniem: nog nooit gepubliceerd → leeg, dan vult Payload de standaardinhoud in', async () => {
  assert.deepEqual(await run(concept, { row: {} }), {})
  assert.deepEqual(await run(concept, { row: null }), {})
})

test('ingelogd en de site zelf (overrideAccess, voorbeeldlink) zien het concept', async () => {
  assert.equal(await run(concept, { user: { id: 1 } }), concept)
  assert.equal(await run(concept, { overrideAccess: true }), concept)
})
