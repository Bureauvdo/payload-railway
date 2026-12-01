// Hulpfuncties van de SEO-pagina's (src/content/seo-pages.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  clip,
  countH1,
  firstParagraph,
  online,
  pagePath,
  safeCss,
  sanitizeCustomHtml,
} from '../src/content/seo-pages.ts'

test('pagePath: hiërarchie, geen pad zolang een slug ontbreekt', () => {
  assert.equal(pagePath(['diensten', 'seo']), '/diensten/seo')
  assert.equal(pagePath(['seo']), '/seo')
  assert.equal(pagePath(['diensten', null]), '')
  assert.equal(pagePath(['']), '')
  assert.equal(pagePath([]), '')
})

test('online: geen datum of datum in de toekomst', () => {
  const now = new Date('2026-01-01T00:00:00Z')
  assert.deepEqual(online(now), {
    or: [{ offlineAt: { exists: false } }, { offlineAt: { greater_than: '2026-01-01T00:00:00.000Z' } }],
  })
})

test('sanitizeCustomHtml: scripts, events, javascript:, iframes weg; opmaak blijft', () => {
  const html = sanitizeCustomHtml(`
    <h1 class="kop" style="color:red" aria-label="x" data-track="hero-cta">Titel</h1>
    <script>alert(1)</script><style>body{}</style>
    <img src="/media/a.jpg" alt="A" onerror="alert(1)">
    <a href="javascript:alert(1)">x</a><a href="https://example.com" target="_blank">ok</a>
    <iframe src="https://evil.example"></iframe><object data="x"></object><form><input></form>
    <table><tr><th scope="col">K</th></tr><tr><td colspan="2">W</td></tr></table>
    <blockquote>citaat</blockquote>`)
  assert.match(html, /<h1 class="kop" style="color:red" aria-label="x" data-track="hero-cta">Titel<\/h1>/)
  assert.doesNotMatch(html, /script|alert|onerror|<style|iframe|object|<form|<input|javascript:/i)
  assert.match(html, /<img src="\/media\/a.jpg" alt="A" \/>/)
  assert.match(html, /<a>x<\/a>/)
  assert.match(html, /<a href="https:\/\/example.com" target="_blank">ok<\/a>/)
  assert.match(html, /<th scope="col">K<\/th>/)
  assert.match(html, /<td colspan="2">W<\/td>/)
  assert.match(html, /<blockquote>citaat<\/blockquote>/)
  assert.equal(sanitizeCustomHtml(null), '')
})

test('countH1: na saneren, commentaar telt niet', () => {
  assert.equal(countH1('<h1>a</h1><h2>b</h2>'), 1)
  assert.equal(countH1('<!-- <h1>oud</h1> --><H1 class="x">a</H1><h1>b</h1>'), 2)
  assert.equal(countH1('<p>geen</p><header>x</header>'), 0)
  assert.equal(countH1(undefined), 0)
})

test('safeCss: </style kan de tag niet sluiten', () => {
  assert.equal(safeCss('a{}</style><script>x</script>'), 'a{}<\\/style><script>x</script>')
  assert.equal(safeCss('a{} </STYLE >'), 'a{} <\\/style >')
  assert.equal(safeCss(null), '')
})

test('firstParagraph en clip', () => {
  const v = {
    root: {
      children: [
        { type: 'heading', children: [{ text: 'Kop' }] },
        { type: 'paragraph', children: [] },
        { type: 'paragraph', children: [{ text: 'Eerste ' }, { type: 'link', children: [{ text: 'alinea' }] }] },
      ],
    },
  }
  assert.equal(firstParagraph(v), 'Eerste alinea')
  assert.equal(firstParagraph(null), '')
  assert.equal(clip('  kort\n stuk '), 'kort stuk')
  assert.equal(clip('een twee drie vier', 12), 'een twee…')
  assert.equal(clip('a'.repeat(20), 10), 'a'.repeat(9) + '…')
})
