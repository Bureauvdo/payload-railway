// Redirects uit de admin (src/content/redirects.ts): normaliseren, matchen, validatie, 404-ruis.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const {
  compileRedirects,
  isNoise,
  normalizePath,
  redirectOnPathChange,
  validateFrom,
  validateTarget,
} =
  await import('../src/content/redirects.ts')

test('normalizePath: met /, zonder domein, query en slash aan het eind', () => {
  assert.equal(normalizePath('oude-pagina/'), '/oude-pagina')
  assert.equal(normalizePath(' https://www.oud.nl/a/b/?x=1#y '), '/a/b')
  assert.equal(normalizePath('//dubbel//'), '/dubbel')
  assert.equal(normalizePath('/'), '/')
  assert.equal(normalizePath('/oud/*'), '/oud/*')
  assert.equal(normalizePath('/caf%C3%A9'), '/café')
})

test('matchen: exact, map, langste map, 410, query, geen lus', () => {
  const match = compileRedirects([
    { from: '/a', to: '/b', status: 301 },
    { from: '/tijdelijk', to: 'https://andere-site.nl/x?ref=1', status: 302 },
    { from: '/oud/*', to: '/nieuw/*', status: 301 },
    { from: '/oud/speciaal', to: '/apart', status: 301 },
    { from: '/oud/diep/*', to: '/diep', status: 301 },
    { from: '/weg', status: 410 },
    { from: '/zelf', to: '/zelf', status: 301 },
    { from: '/leeg', to: '', status: 301 },
  ])
  assert.deepEqual(match('/a'), { status: 301, location: '/b' })
  assert.deepEqual(match('/a/', '?utm_source=x'), { status: 301, location: '/b?utm_source=x' })
  assert.deepEqual(match('/tijdelijk', '?q=2'), {
    status: 302,
    location: 'https://andere-site.nl/x?ref=1&q=2',
  })
  assert.deepEqual(match('/oud'), { status: 301, location: '/nieuw' })
  assert.deepEqual(match('/oud/x/y'), { status: 301, location: '/nieuw/x/y' })
  assert.deepEqual(match('/oud/speciaal'), { status: 301, location: '/apart' }) // exact gaat voor map
  assert.deepEqual(match('/oud/diep/z'), { status: 301, location: '/diep' }) // langste map, doel zonder *
  assert.deepEqual(match('/weg'), { status: 410 })
  assert.equal(match('/ouderwets'), null) // geen map-match op een half woord
  assert.equal(match('/zelf'), null)
  assert.equal(match('/leeg'), null)
  assert.equal(match('/b'), null)
})

test('validatie van van- en naar-URL', () => {
  assert.equal(validateFrom('/oud'), true)
  for (const v of ['', '/*', '/admin', '/api/users', '/next/redirects'])
    assert.equal(typeof validateFrom(v), 'string', v)
  for (const v of ['/nieuw', '/nieuw/*', 'https://x.nl']) assert.equal(validateTarget(v), true, v)
  for (const v of ['', 'nieuw', 'javascript:alert(1)'])
    assert.equal(typeof validateTarget(v), 'string', v)
})

test("404-ruis wordt niet gelogd, oude pagina-URL's wel", () => {
  for (const p of [
    '/wp-login.php',
    '/.well-known/x',
    '/.env',
    '/logo.png',
    '/xmlrpc.php',
    '/x'.repeat(200),
  ])
    assert.equal(isNoise(p), true, p)
  for (const p of ['/oude-pagina', '/nieuws/item.html', '/page.php', '/default.aspx'])
    assert.equal(isNoise(p), false, p)
})

test('redirectOnPathChange: 301 oud → nieuw, ketens bijgewerkt, niets bij concept of gelijk pad', async () => {
  const calls = []
  const fake = (versions) => ({
    payload: {
      findVersions: async () => ({ docs: versions.map((path) => ({ version: { path } })) }),
      find: async () => ({ docs: [] }),
      delete: async (a) => calls.push(['delete', a.where]),
      update: async (a) => calls.push(['update', a.where, a.data]),
      create: async (a) => calls.push(['create', a.data]),
    },
  })
  const run = (doc, versions) =>
    redirectOnPathChange({ collection: { slug: 'seo-pages' }, doc, req: fake(versions) })

  await run({ id: 1, _status: 'published', path: '/nieuw/' }, ['/nieuw', '/oud'])
  assert.deepEqual(calls, [
    ['delete', { from: { equals: '/nieuw' } }],
    ['update', { 'to.url': { equals: '/oud' } }, { to: { type: 'custom', url: '/nieuw' } }],
    ['create', { from: '/oud', type: '301', to: { type: 'custom', url: '/nieuw' } }],
  ])
  calls.length = 0
  await run({ id: 1, _status: 'draft', path: '/x' }, ['/x', '/oud'])
  await run({ id: 1, _status: 'published', path: '/x' }, ['/x']) // eerste publicatie
  await run({ id: 1, _status: 'published', path: '/x' }, ['/x', '/x/'])
  assert.deepEqual(calls, [])
})
