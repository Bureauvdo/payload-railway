// seoMetadata (src/content/seo.ts) en de focus-zoekwoord-check. Draai met `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { missingKeyword } from '../src/components/admin/seo/keyword.ts'
import { seoMetadata } from '../src/content/seo.ts'

const d = { title: 'Contact', description: 'Neem contact op.', path: '/contact' }

test('seoMetadata: code-defaults, geen robots/openGraph als niets ingevuld', () => {
  assert.deepEqual(seoMetadata(null, d), {
    title: 'Contact',
    description: 'Neem contact op.',
    alternates: { canonical: '/contact' },
  })
})

test('seoMetadata: admin-waarden, canonical, robots en openGraph', () => {
  const m = seoMetadata(
    { title: 'T', canonical: '/elders', noindex: true, image: { url: '/og.jpg' } },
    d,
  )
  assert.equal(m.title, 'T')
  assert.equal(m.description, 'Neem contact op.')
  assert.deepEqual(m.alternates, { canonical: '/elders' })
  assert.deepEqual(m.robots, { index: false, follow: true })
  assert.deepEqual(m.openGraph, { title: 'T', description: 'Neem contact op.', images: ['/og.jpg'] })

  const n = seoMetadata({ nofollow: true, ogDescription: 'Deel mij' }, d)
  assert.deepEqual(n.robots, { index: true, follow: false })
  assert.deepEqual(n.openGraph, { title: 'Contact', description: 'Deel mij' })
})

test('missingKeyword: title, H1 en URL, zonder hoofdletters/accenten', () => {
  assert.deepEqual(missingKeyword('', {}), [])
  assert.deepEqual(
    missingKeyword('LED verlichting', {
      title: 'Ledverlichting voor je winkel',
      h1: 'LED-verlichting',
      url: '/diensten/led-verlichting',
    }),
    ['title'],
  )
  assert.deepEqual(missingKeyword('café', { title: 'Cafe Hedel', h1: 'Café', url: '/' }), ['URL'])
})
