// Koppen in richText: id's/inhoudsopgave en de kopcontrole (src/content/toc.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getToc, validateHeadings } from '../src/content/toc.ts'

const doc = (...tags) => ({
  root: {
    type: 'root',
    children: tags.map(([tag, text]) => ({ type: 'heading', tag, children: [{ type: 'text', text }] })),
  },
})

test('getToc: H2-slugs, accenten weg, dubbele koppen uniek', () => {
  const v = doc(['h2', 'Wat kost het?'], ['h3', 'Café'], ['h2', 'Wat kost het?'], ['h2', 'Wat kost het 2'])
  assert.deepEqual(getToc(v), [
    { id: 'wat-kost-het', text: 'Wat kost het?' },
    { id: 'wat-kost-het-2', text: 'Wat kost het?' },
    { id: 'wat-kost-het-2-2', text: 'Wat kost het 2' },
  ])
  assert.deepEqual(getToc(null), [])
})

test('validateHeadings', () => {
  assert.equal(validateHeadings(undefined), true)
  assert.equal(validateHeadings(doc(['h2', 'a'], ['h3', 'b'], ['h2', 'c'], ['h3', 'd'], ['h4', 'e'])), true)
  assert.match(validateHeadings(doc(['h2', 'a'], ['h4', 'b'])), /na een H2 volgt een H4/)
  // Onder een vaste kop in de route mag een tekst met een lager niveau beginnen.
  assert.equal(validateHeadings(doc(['h4', 'a'], ['h4', 'b'])), true)
  assert.match(validateHeadings(doc(['h3', 'a'], ['h5', 'b'])), /na een H3 volgt een H5/)
  assert.match(validateHeadings(doc(['h1', 'a'], ['h2', 'b'])), /geen H1/)
  assert.equal(validateHeadings(doc(['h1', 'a'], ['h2', 'b']), { allowH1: true }), true)
  assert.equal(validateHeadings(doc(['h2', 'b']), { allowH1: true }), true)
  assert.match(validateHeadings(doc(['h1', 'a'], ['h1', 'b']), { allowH1: true }), /maximaal één H1/)
  assert.match(validateHeadings(doc(['h2', 'a'], ['h1', 'b']), { allowH1: true }), /eerste kop/)
})
